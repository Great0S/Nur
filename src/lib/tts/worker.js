// Dedicated Web Worker for on-device ONNX Runtime Web neural TTS synthesis.
// Supports WebGPU (preferred for FP16/FP32) with automatic WASM fallback.
// Reads model weights directly from OPFS (or IndexedDB chunk store) inside the worker
// so 300MB+ ONNX weights are never duplicated across postMessage channels.
// Use `ort.all.min.mjs` (loads `ort-wasm-simd-threaded.jsep.{mjs,wasm}`),
// NOT `webgpu` (which in v1.31.1 hardcodes `asyncify.wasm`, a reduced
// build missing `int16` Cast(13) kernels needed by F5_Preprocess_int8 / F5_Decode_int8).
// Loaded dynamically from pinned jsDelivr CDN so `onnxruntime-web` (144 MB) stays out of the app build.
import { chunkSpeechText } from "./normalize.js";
import {
  buildSessionCacheKey,
  resolveBackendPlan,
  resolveEffectiveThreads,
  shouldEnableCpuArena,
} from "./computePolicy.js";

const ORT_VERSION = "1.31.1";
const ORT_CDN_BASE = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/`;
const ORT_ESM_CDN = `${ORT_CDN_BASE}ort.all.min.mjs`;
const MODEL_DB_NAME = "sakina.tts.models";
const MODEL_DB_VERSION = 1;
const FILE_CHUNK_STORE = "file_chunks";
const OPFS_ROOT_DIR = "sakina-tts-models";
const HOP_LENGTH = 256;

let ortInstance = null;
let ortLoadPromise = null;

async function getOrt() {
  if (ortInstance) return ortInstance;
  if (!ortLoadPromise) {
    ortLoadPromise = import(/* @vite-ignore */ ORT_ESM_CDN)
      .then((mod) => {
        const ort = mod?.InferenceSession ? mod : mod?.default?.InferenceSession ? mod.default : mod;
        if (!ort?.InferenceSession || !ort?.Tensor) {
          throw new Error("Loaded ONNX Runtime Web CDN module is missing InferenceSession or Tensor exports.");
        }
        ort.env.wasm.wasmPaths = {
          mjs: `${ORT_CDN_BASE}ort-wasm-simd-threaded.jsep.mjs`,
          wasm: `${ORT_CDN_BASE}ort-wasm-simd-threaded.jsep.wasm`,
        };
        ort.env.wasm.proxy = false;
        ortInstance = ort;
        return ort;
      })
      .catch((err) => {
        ortLoadPromise = null;
        throw new Error(`Failed to load ONNX Runtime Web v${ORT_VERSION} from CDN: ${err?.message || err}`);
      });
  }
  return ortLoadPromise;
}

const cancelledRequests = new Set();
let cachedModel = null;
let workerQueue = Promise.resolve();

function postEvent(payload, transfer = []) {
  self.postMessage(payload, transfer);
}

async function readModelBytesFromOpfs(modelId, fileName) {
  const root = await navigator.storage.getDirectory();
  const base = await root.getDirectoryHandle(OPFS_ROOT_DIR, { create: false });
  const dir = await base.getDirectoryHandle(modelId, { create: false });
  const fh = await dir.getFileHandle(fileName, { create: false });
  const file = await fh.getFile();
  return file.arrayBuffer();
}

async function readModelBytesFromIdb(modelId, fileName) {
  if (typeof indexedDB === "undefined") {
    throw new Error(`Model file unavailable in worker storage: ${modelId}/${fileName}`);
  }
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open(MODEL_DB_NAME, MODEL_DB_VERSION);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Could not open model IndexedDB in worker."));
  });
  try {
    const fileKey = `${modelId}/${fileName}`;
    const rows = await new Promise((resolve, reject) => {
      const tx = db.transaction(FILE_CHUNK_STORE, "readonly");
      const req = tx.objectStore(FILE_CHUNK_STORE).index("by_file").getAll(fileKey);
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
    if (!rows.length) throw new Error(`Missing model file in storage: ${fileKey}`);
    rows.sort((a, b) => a.index - b.index);
    const total = rows.reduce((sum, r) => sum + (r.data?.byteLength || 0), 0);
    const out = new Uint8Array(total);
    let offset = 0;
    for (const row of rows) {
      const view = new Uint8Array(row.data);
      out.set(view, offset);
      offset += view.byteLength;
    }
    return out.buffer;
  } finally {
    db.close();
  }
}

async function readModelBytes(modelId, fileName) {
  try {
    return await readModelBytesFromOpfs(modelId, fileName);
  } catch {
    return readModelBytesFromIdb(modelId, fileName);
  }
}

function parseWavMono(buffer, targetSampleRate = 24000) {
  const view = new DataView(buffer);
  if (view.byteLength < 44) throw new Error("Reference WAV file is truncated.");
  const riff = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
  const wave = String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11));
  if (riff !== "RIFF" || wave !== "WAVE") {
    throw new Error("Reference audio is not a valid RIFF/WAVE file.");
  }

  let offset = 12;
  let audioFormat = 1;
  let numChannels = 1;
  let sampleRate = 24000;
  let bitsPerSample = 16;
  let dataOffset = -1;
  let dataSize = 0;

  while (offset + 8 <= view.byteLength) {
    const id = String.fromCharCode(
      view.getUint8(offset),
      view.getUint8(offset + 1),
      view.getUint8(offset + 2),
      view.getUint8(offset + 3)
    );
    const chunkSize = view.getUint32(offset + 4, true);
    const chunkStart = offset + 8;
    if (id === "fmt " && chunkSize >= 16) {
      audioFormat = view.getUint16(chunkStart, true);
      numChannels = view.getUint16(chunkStart + 2, true);
      sampleRate = view.getUint32(chunkStart + 4, true);
      bitsPerSample = view.getUint16(chunkStart + 14, true);
    } else if (id === "data") {
      dataOffset = chunkStart;
      dataSize = Math.min(chunkSize, view.byteLength - chunkStart);
      break;
    }
    offset = chunkStart + chunkSize + (chunkSize & 1);
  }

  if (dataOffset < 0 || dataSize <= 0) {
    throw new Error("Reference WAV contains no audio data chunk.");
  }

  const bytesPerSample = bitsPerSample / 8;
  const frameSize = bytesPerSample * numChannels;
  const frameCount = Math.floor(dataSize / frameSize);
  const mono = new Float32Array(frameCount);

  for (let i = 0; i < frameCount; i += 1) {
    let sum = 0;
    for (let ch = 0; ch < numChannels; ch += 1) {
      const pos = dataOffset + i * frameSize + ch * bytesPerSample;
      let sample = 0;
      if (audioFormat === 3 && bitsPerSample === 32) {
        sample = view.getFloat32(pos, true);
      } else if (bitsPerSample === 16) {
        sample = view.getInt16(pos, true) / 32768;
      } else if (bitsPerSample === 24) {
        const b0 = view.getUint8(pos);
        const b1 = view.getUint8(pos + 1);
        const b2 = view.getInt8(pos + 2);
        sample = ((b2 << 16) | (b1 << 8) | b0) / 8388608;
      } else if (bitsPerSample === 32) {
        sample = view.getInt32(pos, true) / 2147483648;
      } else {
        throw new Error(`Unsupported WAV PCM format (${audioFormat}, ${bitsPerSample}-bit).`);
      }
      sum += sample;
    }
    mono[i] = sum / numChannels;
  }

  if (sampleRate === targetSampleRate) {
    return mono;
  }

  const outLen = Math.max(1, Math.round((frameCount * targetSampleRate) / sampleRate));
  const resampled = new Float32Array(outLen);
  const ratio = (frameCount - 1) / Math.max(outLen - 1, 1);
  for (let i = 0; i < outLen; i += 1) {
    const srcIdx = i * ratio;
    const lo = Math.floor(srcIdx);
    const hi = Math.min(frameCount - 1, lo + 1);
    const frac = srcIdx - lo;
    resampled[i] = mono[lo] * (1 - frac) + mono[hi] * frac;
  }
  return resampled;
}

function normalizeRms(samples, targetRms = 0.15) {
  if (!targetRms || !samples.length) return samples;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i += 1) {
    sumSq += samples[i] * samples[i];
  }
  const rms = Math.sqrt(sumSq / samples.length);
  if (rms <= 1e-6 || rms >= targetRms) return samples;
  const gain = targetRms / rms;
  const scaled = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i += 1) {
    scaled[i] = Math.max(-1, Math.min(1, samples[i] * gain));
  }
  return scaled;
}

function encodeWavPcm16(samples, sampleRate = 24000) {
  let peak = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const abs = Math.abs(samples[i]);
    if (abs > peak) peak = abs;
  }
  const scale = peak > 0.99 ? 0.99 / peak : 1;

  const dataBytes = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeStr = (off, str) => {
    for (let i = 0; i < str.length; i += 1) view.setUint8(off + i, str.charCodeAt(i));
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataBytes, true);

  let off = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i] * scale));
    view.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    off += 2;
  }
  return buffer;
}

function concatWaveformsWithFade(chunks, sampleRate = 24000) {
  if (!chunks.length) return new Float32Array(0);
  if (chunks.length === 1) return chunks[0];
  const pauseSamples = Math.round(sampleRate * 0.14);
  let total = 0;
  for (let i = 0; i < chunks.length; i += 1) {
    total += chunks[i].length;
    if (i < chunks.length - 1) total += pauseSamples;
  }
  const out = new Float32Array(total);
  let offset = 0;
  const edgeFade = Math.min(120, Math.floor(sampleRate * 0.005));
  for (let i = 0; i < chunks.length; i += 1) {
    const c = chunks[i];
    out.set(c, offset);
    for (let f = 0; f < edgeFade && f < c.length; f += 1) {
      const k = f / edgeFade;
      out[offset + f] *= k;
      out[offset + c.length - 1 - f] *= k;
    }
    offset += c.length + (i < chunks.length - 1 ? pauseSamples : 0);
  }
  return out;
}

function tokenizeText(phonemeIdMap, text) {
  const ids = [];
  for (const ch of String(text || "")) {
    const entry = phonemeIdMap[ch];
    if (Array.isArray(entry) && entry.length) {
      ids.push(Number(entry[0]));
    } else if (typeof entry === "number") {
      ids.push(entry);
    } else if (/\s/.test(ch) && phonemeIdMap[" "] !== undefined) {
      const sp = phonemeIdMap[" "];
      ids.push(Array.isArray(sp) ? Number(sp[0]) : Number(sp));
    }
  }
  return ids;
}

function buildF5InputIds(phonemeIdMap, refTranscript, genText) {
  const trimmedRef = String(refTranscript || "").trimEnd();
  const refTokens = tokenizeText(phonemeIdMap, trimmedRef);
  const endSuffix = trimmedRef.endsWith("。") ? " " : trimmedRef.endsWith(".") ? "  " : ".  ";
  const suffixTokens = tokenizeText(phonemeIdMap, endSuffix);

  let cleanGen = String(genText || "").trim();
  if (cleanGen && !/[.!?؟؛\s]$/.test(cleanGen)) {
    cleanGen = `${cleanGen}.`;
  }
  const genTokens = tokenizeText(phonemeIdMap, cleanGen);
  return {
    refIds: [...refTokens, ...suffixTokens],
    genIds: genTokens,
    allIds: Int32Array.from([...refTokens, ...suffixTokens, ...genTokens]),
  };
}

function getMetadataType(session, inputName) {
  const meta = session?.inputMetadata;
  if (!meta) return "";
  if (Array.isArray(meta)) {
    const found = meta.find((m) => m?.name === inputName);
    return String(found?.type || "").toLowerCase();
  }
  return String(meta[inputName]?.type || "").toLowerCase();
}

async function createOrtSession(ort, bytes, preferredProviders, { useCpuArena = false, fileName = "model.onnx" } = {}) {
  let lastErr = null;
  for (const providerList of preferredProviders) {
    try {
      const isCpuWasm = providerList.length === 1 && providerList[0] === "wasm";
      const session = await ort.InferenceSession.create(bytes, {
        executionProviders: providerList,
        graphOptimizationLevel: "all",
        ...(isCpuWasm
          ? { enableCpuMemArena: Boolean(useCpuArena), enableMemPattern: Boolean(useCpuArena) }
          : {}),
      });
      return { session, provider: providerList[0] };
    } catch (err) {
      lastErr = err;
    }
  }
  const detail = lastErr?.message || String(lastErr || "Failed to initialize ONNX Runtime session.");
  throw new Error(`${fileName}: ${detail}`);
}

async function loadSessionFromStorage(ort, modelId, fileName, preferredProviders, useCpuArena) {
  const bytes = new Uint8Array(await readModelBytes(modelId, fileName));
  return createOrtSession(ort, bytes, preferredProviders, { useCpuArena, fileName });
}

function disposeTensor(tensor) {
  try {
    tensor?.dispose?.();
  } catch {
    /* ignore dispose error on already-freed tensor */
  }
}

async function ensureModelLoaded({ modelId, modelSpec, preferredBackend, requestedThreads, requestId }) {
  const ort = await getOrt();
  const cores = globalThis.navigator?.hardwareConcurrency || 1;
  const deviceMemoryGb =
    typeof globalThis.navigator?.deviceMemory === "number" ? globalThis.navigator.deviceMemory : null;
  const crossOriginIsolated = Boolean(globalThis.crossOriginIsolated);
  const threadPlan = resolveEffectiveThreads({
    requestedThreads,
    hardwareConcurrency: cores,
    crossOriginIsolated,
  });
  const useCpuArena = shouldEnableCpuArena(deviceMemoryGb);
  const hasWebGpu = typeof globalThis.navigator !== "undefined" && Boolean(globalThis.navigator?.gpu);
  const backendPlan = resolveBackendPlan({
    modelSpec,
    globalBackend: preferredBackend || "auto",
    hasWebGpu,
  });

  const sessionCacheKey = buildSessionCacheKey({
    modelId,
    desiredBackend: backendPlan.desired,
    activeThreads: threadPlan.activeThreads,
    useCpuArena,
  });

  if (cachedModel && cachedModel.cacheKey === sessionCacheKey) {
    return cachedModel;
  }

  if (cachedModel) {
    await Promise.allSettled([
      cachedModel.preprocess?.release?.(),
      cachedModel.transformer?.release?.(),
      cachedModel.decode?.release?.(),
    ]);
    cachedModel = null;
  }

  ort.env.wasm.numThreads = threadPlan.activeThreads;

  postEvent({ type: "progress", requestId, phase: "loading-model", step: 0, totalSteps: 4 });

  const configBuf = await readModelBytes(modelId, "config.json");
  const config = JSON.parse(new TextDecoder().decode(configBuf));

  const refSpec = modelSpec.files.find((f) => f.role === "reference");
  const preSpec = modelSpec.files.find((f) => f.role === "preprocess");
  const trSpec = modelSpec.files.find((f) => f.role === "transformer");
  const decSpec = modelSpec.files.find((f) => f.role === "decode");

  if (!refSpec || !preSpec || !trSpec || !decSpec) {
    throw new Error(`Incomplete ONNX file specification for ${modelId}.`);
  }

  const targetSampleRate = config?.audio?.sample_rate || modelSpec.reference?.sampleRate || 24000;
  const targetRms = config?.inference?.target_rms ?? 0.15;
  const refWavBuf = await readModelBytes(modelId, refSpec.name);
  const rawRefSamples = parseWavMono(refWavBuf, targetSampleRate);
  const refSamples = normalizeRms(rawRefSamples, targetRms);

  const transformerProviders = backendPlan.transformerProviders;
  const ioProviders = backendPlan.ioProviders; // tiny pre/post graphs run cleanly on WASM

  postEvent({
    type: "progress",
    requestId,
    phase: "loading-model",
    step: 1,
    totalSteps: 4,
    fileName: preSpec.name,
  });
  const preInit = await loadSessionFromStorage(ort, modelId, preSpec.name, ioProviders, useCpuArena);

  postEvent({
    type: "progress",
    requestId,
    phase: "loading-model",
    step: 2,
    totalSteps: 4,
    fileName: trSpec.name,
  });
  const trInit = await loadSessionFromStorage(ort, modelId, trSpec.name, transformerProviders, useCpuArena);

  postEvent({
    type: "progress",
    requestId,
    phase: "loading-model",
    step: 3,
    totalSteps: 4,
    fileName: decSpec.name,
  });
  const decInit = await loadSessionFromStorage(ort, modelId, decSpec.name, ioProviders, useCpuArena);

  cachedModel = {
    cacheKey: sessionCacheKey,
    modelId,
    ort,
    requestedBackend: backendPlan.override,
    activeBackend: trInit.provider,
    activeThreads: threadPlan.activeThreads,
    requestedThreads: threadPlan.requestedThreads,
    cpuArenaEnabled: useCpuArena,
    crossOriginIsolated,
    config,
    sampleRate: targetSampleRate,
    nfe: Number(config?.inference?.nfe || 32),
    refSamples,
    refTranscript: modelSpec.reference?.transcript || "",
    preprocess: preInit.session,
    transformer: trInit.session,
    decode: decInit.session,
  };
  return cachedModel;
}

function makeAudioTensor(ort, refSamples, dtype) {
  if (dtype === "int16") {
    const pcm = new Int16Array(refSamples.length);
    for (let i = 0; i < refSamples.length; i += 1) {
      pcm[i] = Math.max(-32768, Math.min(32767, Math.round(refSamples[i] * 32767)));
    }
    return new ort.Tensor("int16", pcm, [1, 1, pcm.length]);
  }
  return new ort.Tensor("float32", refSamples, [1, 1, refSamples.length]);
}

async function runF5Chunk({ model, genText, speed, requestId, chunkIndex, totalChunks }) {
  const { ort, config, preprocess, transformer, decode, refSamples, refTranscript, nfe } = model;
  const phonemeMap = config?.phoneme_id_map || {};
  const { refIds, genIds, allIds } = buildF5InputIds(phonemeMap, refTranscript, genText);
  if (!genIds.length) {
    return new Float32Array(0);
  }

  const safeSpeed = Math.max(0.5, Math.min(2.0, Number(speed) || 1.0));
  const refAudioFrames = Math.floor(refSamples.length / HOP_LENGTH) + 1;
  const genDurationFrames = Math.floor((refAudioFrames / Math.max(refIds.length, 1)) * genIds.length / safeSpeed);
  const maxDurationVal = BigInt(Math.max(refAudioFrames + 8, refAudioFrames + genDurationFrames));

  const preInputNames = preprocess.inputNames || ["audio", "text_ids", "max_duration"];
  const audioName = preInputNames[0] || "audio";
  const textIdsName = preInputNames[1] || "text_ids";
  const maxDurName = preInputNames[2] || "max_duration";

  const audioMetaType = getMetadataType(preprocess, audioName);
  const textMetaType = getMetadataType(preprocess, textIdsName);
  const durMetaType = getMetadataType(preprocess, maxDurName);

  const primaryAudioType = audioMetaType.includes("float") ? "float32" : "int16";
  const textTensor = textMetaType.includes("int64")
    ? new ort.Tensor("int64", BigInt64Array.from(allIds, (x) => BigInt(x)), [1, allIds.length])
    : new ort.Tensor("int32", allIds, [1, allIds.length]);
  const durTensor = durMetaType.includes("int32")
    ? new ort.Tensor("int32", Int32Array.from([Number(maxDurationVal)]), [1])
    : new ort.Tensor("int64", BigInt64Array.from([maxDurationVal]), [1]);

  let preOutputs;
  try {
    preOutputs = await preprocess.run({
      [audioName]: makeAudioTensor(ort, refSamples, primaryAudioType),
      [textIdsName]: textTensor,
      [maxDurName]: durTensor,
    });
  } catch (err) {
    // Retry once if export expects float32 vs int16 audio when inputMetadata is empty
    const altAudioType = primaryAudioType === "int16" ? "float32" : "int16";
    if (/type|int16|float/i.test(String(err?.message || ""))) {
      preOutputs = await preprocess.run({
        [audioName]: makeAudioTensor(ort, refSamples, altAudioType),
        [textIdsName]: textTensor,
        [maxDurName]: durTensor,
      });
    } else {
      throw err;
    }
  }

  const preOutNames = preprocess.outputNames;
  const trInputNames = transformer.inputNames;
  const trOutNames = transformer.outputNames;

  // Determine which F5 ONNX contract this export uses (6-input name-bound vs 8-input positional)
  const isNameBound = trInputNames.length === 6 && !trInputNames.includes("rope_cos_q");
  let denoisedTensor = null;
  let ownedDenoised = false;
  let decOut = null;

  try {
    if (isNameBound) {
      const stepInputName = trInputNames.find((name) => !(name in preOutputs)) || "time_step";
      const stepMetaType = getMetadataType(transformer, stepInputName);
      const useInt64Step = stepMetaType.includes("int64");
      const stateInputName = trInputNames[0];
      const feed = {};
      for (const name of trInputNames) {
        if (name !== stepInputName && preOutputs[name]) {
          feed[name] = preOutputs[name];
        }
      }
      const metaNfe = Number(transformer?.modelMetadata?.customMetadataMap?.nfe_step || nfe);
      const steps = Number.isFinite(metaNfe) && metaNfe > 0 ? metaNfe : nfe;

      for (let step = 0; step < steps; step += 1) {
        if (cancelledRequests.has(requestId)) {
          throw new DOMException("Synthesis cancelled", "AbortError");
        }
        const stepTensor = useInt64Step
          ? new ort.Tensor("int64", BigInt64Array.from([BigInt(step)]), [1])
          : new ort.Tensor("int32", Int32Array.from([step]), [1]);
        feed[stepInputName] = stepTensor;
        const prevState = feed[stateInputName];
        const stepOut = await transformer.run(feed);
        disposeTensor(stepTensor);
        if (ownedDenoised && prevState !== preOutputs[stateInputName]) {
          disposeTensor(prevState);
        }
        feed[stateInputName] = stepOut[trOutNames[0]];
        ownedDenoised = true;
        postEvent({
          type: "progress",
          requestId,
          phase: "ode",
          step: step + 1,
          totalSteps: steps,
          chunkIndex,
          totalChunks,
        });
      }
      denoisedTensor = feed[stateInputName];
    } else {
      // 8-input positional contract (OpenVoiceOS / DakeQQ default export)
      let noise = preOutputs[preOutNames[0]];
      const ropeCosQ = preOutputs[preOutNames[1]];
      const ropeSinQ = preOutputs[preOutNames[2]];
      const ropeCosK = preOutputs[preOutNames[3]];
      const ropeSinK = preOutputs[preOutNames[4]];
      const catMelText = preOutputs[preOutNames[5]];
      const catMelTextDrop = preOutputs[preOutNames[6]];
      const stepType = getMetadataType(transformer, trInputNames[7]);
      let timeStep = stepType.includes("int64")
        ? new ort.Tensor("int64", BigInt64Array.from([0n]), [1])
        : new ort.Tensor("int32", Int32Array.from([0]), [1]);
      let ownedStep = true;

      const steps = Math.max(nfe - 1, 1);
      for (let step = 0; step < steps; step += 1) {
        if (cancelledRequests.has(requestId)) {
          if (ownedStep) disposeTensor(timeStep);
          throw new DOMException("Synthesis cancelled", "AbortError");
        }
        const feed = {
          [trInputNames[0]]: noise,
          [trInputNames[1]]: ropeCosQ,
          [trInputNames[2]]: ropeSinQ,
          [trInputNames[3]]: ropeCosK,
          [trInputNames[4]]: ropeSinK,
          [trInputNames[5]]: catMelText,
          [trInputNames[6]]: catMelTextDrop,
          [trInputNames[7]]: timeStep,
        };
        const prevNoise = noise;
        const prevStep = timeStep;
        const stepOut = await transformer.run(feed);
        noise = stepOut[trOutNames[0]];
        timeStep = stepOut[trOutNames[1]];
        if (ownedDenoised) disposeTensor(prevNoise);
        if (ownedStep) disposeTensor(prevStep);
        ownedDenoised = true;
        ownedStep = true;
        postEvent({
          type: "progress",
          requestId,
          phase: "ode",
          step: step + 1,
          totalSteps: steps,
          chunkIndex,
          totalChunks,
        });
      }
      if (ownedStep) disposeTensor(timeStep);
      denoisedTensor = noise;
    }

    // Decode
    const decInputNames = decode.inputNames || ["denoised", "ref_signal_len"];
    const decFeed = {};
    for (const name of decInputNames) {
      if (preOutputs[name]) decFeed[name] = preOutputs[name];
      else decFeed[name] = denoisedTensor;
    }
    decOut = await decode.run(decFeed);
    const rawAudio = decOut[decode.outputNames[0]];

    if (rawAudio.data instanceof Int16Array) {
      const out = new Float32Array(rawAudio.data.length);
      for (let i = 0; i < rawAudio.data.length; i += 1) {
        out[i] = rawAudio.data[i] / 32768.0;
      }
      return out;
    }
    return new Float32Array(rawAudio.data);
  } finally {
    if (ownedDenoised) disposeTensor(denoisedTensor);
    for (const t of Object.values(preOutputs || {})) disposeTensor(t);
    for (const t of Object.values(decOut || {})) disposeTensor(t);
  }
}

async function handleSynthesize(msg) {
  const { requestId, modelId, modelSpec, text, speed, preferredBackend, requestedThreads } = msg;
  cancelledRequests.delete(requestId);

  const loadStartedAt = performance.now();
  const model = await ensureModelLoaded({
    modelId,
    modelSpec,
    preferredBackend,
    requestedThreads,
    requestId,
  });
  const modelLoadTimeMs = Math.max(0, Math.round(performance.now() - loadStartedAt));
  if (cancelledRequests.has(requestId)) {
    throw new DOMException("Synthesis cancelled", "AbortError");
  }

  const startedAt = performance.now();
  const chunks = chunkSpeechText(text, 145);
  if (!chunks.length) {
    throw new Error("No speakable non-Quran text remained after normalization.");
  }

  const pcmParts = [];
  for (let i = 0; i < chunks.length; i += 1) {
    if (cancelledRequests.has(requestId)) {
      throw new DOMException("Synthesis cancelled", "AbortError");
    }
    const part = await runF5Chunk({
      model,
      genText: chunks[i],
      speed,
      requestId,
      chunkIndex: i + 1,
      totalChunks: chunks.length,
    });
    if (part.length) pcmParts.push(part);
  }

  const combined = concatWaveformsWithFade(pcmParts, model.sampleRate);
  const wavBuffer = encodeWavPcm16(combined, model.sampleRate);
  const synthTimeMs = Math.max(1, Math.round(performance.now() - startedAt));
  const audioDurationMs = Math.max(1, Math.round((combined.length / model.sampleRate) * 1000));

  postEvent(
    {
      type: "result",
      requestId,
      wavBuffer,
      sampleRate: model.sampleRate,
      synthTimeMs,
      modelLoadTimeMs,
      audioDurationMs,
      backend: model.activeBackend,
      activeThreads: model.activeThreads,
      requestedThreads: model.requestedThreads,
      cpuArenaEnabled: model.cpuArenaEnabled,
      crossOriginIsolated: model.crossOriginIsolated,
      chunks: chunks.length,
    },
    [wavBuffer]
  );
}

self.onmessage = (event) => {
  const msg = event.data;
  if (!msg) return;

  if (msg.type === "cancel") {
    cancelledRequests.add(msg.requestId);
    return;
  }

  if (msg.type === "dispose") {
    workerQueue = workerQueue.then(async () => {
      if (cachedModel) {
        await Promise.allSettled([
          cachedModel.preprocess?.release?.(),
          cachedModel.transformer?.release?.(),
          cachedModel.decode?.release?.(),
        ]);
        cachedModel = null;
      }
      postEvent({ type: "disposed", requestId: msg.requestId });
    });
    return;
  }

  if (msg.type === "synthesize") {
    workerQueue = workerQueue
      .then(() => handleSynthesize(msg))
      .catch((err) => {
        postEvent({
          type: "error",
          requestId: msg.requestId,
          aborted: err?.name === "AbortError",
          error: err?.message || String(err),
        });
      });
  }
};
