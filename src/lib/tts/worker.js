// Dedicated Web Worker for Sakina local neural TTS & Arabic diacritic restoration.
// Dynamically loads ONNX Runtime Web from pinned jsDelivr CDN so `onnxruntime-web` (144 MB)
// stays out of the app build while keeping full SIMD + multi-threaded WASM (JSEP) + WebGPU support.
// Dispatches to:
//   - supertonic-3-int8 (4-graph flow matching, 44.1 kHz, AR & EN, M1-M5)
//   - piper-ar-clartts  (VITS Classical Arabic male, 22.05 kHz, via eSpeak-NG WASM)
//   - piper-en-joe      (VITS US English male, 22.05 kHz, via eSpeak-NG WASM)
//   - tiny-voca-ar-v2.1 (rule-based MSA frontend + 1 graph, 24 kHz, am6/sm3/nm2/pm2)
//   - nabra-7m-ar       (optional female Kokoro-distilled Arabic FP16, 24 kHz, af_msa)
//   - libtashkeel-v1    (4.79 MB Arabic auto-tashkeel ONNX preprocessor, AR only)
import { chunkSpeechText } from "./normalize.js";
import {
  buildSessionCacheKey,
  normalizeSupertonicSteps,
  resolveBackendPlan,
  resolveEffectiveThreads,
  shouldEnableCpuArena,
} from "./computePolicy.js";
import { parseSupertonicStyle, synthesizeSupertonicChunk } from "./providers/supertonic.js";
import { synthesizeTinyVocaArabicChunk } from "./providers/tiny-voca-ar.js";
import { synthesizePiperChunk } from "./providers/piper.js";
import { synthesizeNabraChunk } from "./providers/nabra.js";
import { diacritizeArabicText } from "./diacritizers/index.js";

const ORT_VERSION = "1.31.1";
const ORT_CDN_BASE = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/`;
const ORT_ESM_CDN = `${ORT_CDN_BASE}ort.all.min.mjs`;
const MODEL_DB_NAME = "sakina.tts.models";
const MODEL_DB_VERSION = 1;
const FILE_CHUNK_STORE = "file_chunks";
const OPFS_ROOT_DIR = "sakina-tts-models";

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
let cachedLibtashkeel = null;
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
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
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
  const pauseSamples = Math.round(sampleRate * 0.12);
  let total = 0;
  for (let i = 0; i < chunks.length; i += 1) {
    total += chunks[i].length;
    if (i < chunks.length - 1) total += pauseSamples;
  }
  const out = new Float32Array(total);
  let offset = 0;
  const edgeFade = Math.min(160, Math.floor(sampleRate * 0.004));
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
  const raw = await readModelBytes(modelId, fileName);
  const bytes = new Uint8Array(raw);
  return createOrtSession(ort, bytes, preferredProviders, { useCpuArena, fileName });
}

async function releaseCachedModel() {
  if (!cachedModel) return;
  const m = cachedModel;
  cachedModel = null;
  await Promise.allSettled([
    m.session?.release?.(),
    m.durationPredictor?.release?.(),
    m.textEncoder?.release?.(),
    m.vectorEstimator?.release?.(),
    m.vocoder?.release?.(),
  ]);
}

async function releaseCachedLibtashkeel() {
  if (!cachedLibtashkeel) return;
  const lt = cachedLibtashkeel;
  cachedLibtashkeel = null;
  await Promise.allSettled([lt.session?.release?.()]);
}

async function ensureLibtashkeelLoaded(ort) {
  if (cachedLibtashkeel?.session) return cachedLibtashkeel;
  try {
    const raw = await readModelBytes("libtashkeel-v1", "model.onnx");
    const init = await createOrtSession(ort, new Uint8Array(raw), [["wasm"]], {
      useCpuArena: true,
      fileName: "libtashkeel/model.onnx",
    });
    cachedLibtashkeel = { ort, session: init.session };
    return cachedLibtashkeel;
  } catch {
    return null;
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

  const cacheKey = buildSessionCacheKey({
    modelId,
    desiredBackend: backendPlan.desired,
    activeThreads: threadPlan.activeThreads,
    useCpuArena,
  });

  if (cachedModel && cachedModel.cacheKey === cacheKey) {
    return cachedModel;
  }

  await releaseCachedModel();
  ort.env.wasm.numThreads = threadPlan.activeThreads;

  const decoder = new TextDecoder();

  if (modelSpec.engine === "supertonic") {
    postEvent({ type: "progress", requestId, phase: "loading-model", step: 0, totalSteps: 5 });

    const [cfgBuf, idxBuf] = await Promise.all([
      readModelBytes(modelId, "tts.json"),
      readModelBytes(modelId, "unicode_indexer.json"),
    ]);
    const config = JSON.parse(decoder.decode(cfgBuf));
    const indexer = JSON.parse(decoder.decode(idxBuf));

    const styleFiles = (modelSpec.files || []).filter((f) => f.role === "style");
    const styles = {};
    for (const sf of styleFiles) {
      const sBuf = await readModelBytes(modelId, sf.name);
      styles[sf.voiceId || sf.name.replace(/\.json$/i, "")] = parseSupertonicStyle(
        JSON.parse(decoder.decode(sBuf))
      );
    }

    postEvent({ type: "progress", requestId, phase: "loading-model", step: 1, totalSteps: 5, fileName: "duration_predictor.onnx" });
    const dpInit = await loadSessionFromStorage(ort, modelId, "duration_predictor.onnx", backendPlan.ioProviders, useCpuArena);

    postEvent({ type: "progress", requestId, phase: "loading-model", step: 2, totalSteps: 5, fileName: "text_encoder.onnx" });
    const encInit = await loadSessionFromStorage(ort, modelId, "text_encoder.onnx", backendPlan.transformerProviders, useCpuArena);

    postEvent({ type: "progress", requestId, phase: "loading-model", step: 3, totalSteps: 5, fileName: "vector_estimator.onnx" });
    const vecInit = await loadSessionFromStorage(ort, modelId, "vector_estimator.onnx", backendPlan.transformerProviders, useCpuArena);

    postEvent({ type: "progress", requestId, phase: "loading-model", step: 4, totalSteps: 5, fileName: "vocoder.onnx" });
    const vocInit = await loadSessionFromStorage(ort, modelId, "vocoder.onnx", backendPlan.transformerProviders, useCpuArena);

    cachedModel = {
      cacheKey,
      modelId,
      engine: "supertonic",
      ort,
      requestedBackend: backendPlan.override,
      activeBackend: vecInit.provider,
      activeThreads: threadPlan.activeThreads,
      requestedThreads: threadPlan.requestedThreads,
      cpuArenaEnabled: useCpuArena,
      crossOriginIsolated,
      sampleRate: Number(config?.ae?.sample_rate || 44100),
      config,
      indexer,
      styles,
      durationPredictor: dpInit.session,
      textEncoder: encInit.session,
      vectorEstimator: vecInit.session,
      vocoder: vocInit.session,
    };
    return cachedModel;
  }

  if (modelSpec.engine === "piper") {
    postEvent({ type: "progress", requestId, phase: "loading-model", step: 0, totalSteps: 2, fileName: "model.onnx.json" });
    const cfgBuf = await readModelBytes(modelId, "model.onnx.json");
    const config = JSON.parse(decoder.decode(cfgBuf));

    postEvent({ type: "progress", requestId, phase: "loading-model", step: 1, totalSteps: 2, fileName: "model.onnx" });
    const init = await loadSessionFromStorage(ort, modelId, "model.onnx", backendPlan.transformerProviders, useCpuArena);

    cachedModel = {
      cacheKey,
      modelId,
      engine: "piper",
      ort,
      requestedBackend: backendPlan.override,
      activeBackend: init.provider,
      activeThreads: threadPlan.activeThreads,
      requestedThreads: threadPlan.requestedThreads,
      cpuArenaEnabled: useCpuArena,
      crossOriginIsolated,
      sampleRate: Number(config?.audio?.sample_rate || 22050),
      config,
      session: init.session,
    };
    return cachedModel;
  }

  if (modelSpec.engine === "nabra") {
    postEvent({ type: "progress", requestId, phase: "loading-model", step: 0, totalSteps: 3, fileName: "config.json" });
    const cfgBuf = await readModelBytes(modelId, "config.json");
    const config = JSON.parse(decoder.decode(cfgBuf));

    postEvent({ type: "progress", requestId, phase: "loading-model", step: 1, totalSteps: 3, fileName: "af_msa.bin" });
    const voiceBuf = await readModelBytes(modelId, "af_msa.bin");
    const voicePack = new Float32Array(voiceBuf);

    postEvent({ type: "progress", requestId, phase: "loading-model", step: 2, totalSteps: 3, fileName: "model_fp16.onnx" });
    const init = await loadSessionFromStorage(ort, modelId, "model_fp16.onnx", backendPlan.transformerProviders, useCpuArena);

    cachedModel = {
      cacheKey,
      modelId,
      engine: "nabra",
      ort,
      requestedBackend: backendPlan.override,
      activeBackend: init.provider,
      activeThreads: threadPlan.activeThreads,
      requestedThreads: threadPlan.requestedThreads,
      cpuArenaEnabled: useCpuArena,
      crossOriginIsolated,
      sampleRate: 24000,
      config,
      voicePack,
      session: init.session,
    };
    return cachedModel;
  }

  // Tiny-Voca Arabic v2.1 (single 21.4 MB ONNX graph, 24 kHz)
  postEvent({ type: "progress", requestId, phase: "loading-model", step: 0, totalSteps: 2, fileName: "model.json" });
  const cfgBuf = await readModelBytes(modelId, "model.json");
  const config = JSON.parse(decoder.decode(cfgBuf));

  postEvent({ type: "progress", requestId, phase: "loading-model", step: 1, totalSteps: 2, fileName: "model.onnx" });
  const init = await loadSessionFromStorage(ort, modelId, "model.onnx", backendPlan.transformerProviders, useCpuArena);

  cachedModel = {
    cacheKey,
    modelId,
    engine: modelSpec.engine,
    ort,
    requestedBackend: backendPlan.override,
    activeBackend: init.provider,
    activeThreads: threadPlan.activeThreads,
    requestedThreads: threadPlan.requestedThreads,
    cpuArenaEnabled: useCpuArena,
    crossOriginIsolated,
    sampleRate: Number(config?.sample_rate || 24000),
    config,
    session: init.session,
  };
  return cachedModel;
}

async function handleSynthesize(msg) {
  const {
    requestId,
    modelId,
    voiceId,
    modelSpec,
    text,
    lang = "ar",
    speed = 1.0,
    steps = null,
    pitchShiftSemitones = null,
    pitchRange = null,
    useLibtashkeel = false,
    tashkeelOptions = null,
    preferredBackend,
    requestedThreads,
  } = msg;
  cancelledRequests.delete(requestId);

  const loadStartedAt = performance.now();
  const model = await ensureModelLoaded({
    modelId,
    modelSpec,
    preferredBackend,
    requestedThreads,
    requestId,
  });

  // Optional in-memory Arabic diacritic restoration (non-Quranic text only, skips if already diacritized)
  let effectiveText = String(text ?? "");
  let tashkeelApplied = false;
  const activeDiacritizer = msg.diacritizerEngine || "libtashkeel";
  if (useLibtashkeel && lang === "ar" && activeDiacritizer !== "none") {
    let ltSession = null;
    let ltOrt = null;
    if (activeDiacritizer === "libtashkeel") {
      const lt = await ensureLibtashkeelLoaded(model.ort);
      ltSession = lt?.session;
      ltOrt = lt?.ort;
    }
    postEvent({ type: "progress", requestId, phase: "tashkeel" });
    const res = await diacritizeArabicText({
      text: effectiveText,
      engine: activeDiacritizer,
      options: msg.diacritizerOptions || tashkeelOptions || {},
      ort: ltOrt,
      session: ltSession,
    });
    if (res.applied && res.text) {
      effectiveText = res.text;
      tashkeelApplied = true;
    }
  }

  const modelLoadTimeMs = Math.max(0, Math.round(performance.now() - loadStartedAt));
  if (cancelledRequests.has(requestId)) {
    throw new DOMException("Synthesis cancelled", "AbortError");
  }

  const startedAt = performance.now();
  const maxChars =
    model.engine === "supertonic"
      ? 220
      : model.engine === "piper" || model.engine === "nabra"
        ? 300
        : 180;
  const chunks = chunkSpeechText(effectiveText, maxChars);
  if (!chunks.length) {
    throw new Error("No speakable non-Quran text remained after normalization.");
  }

  const isCancelled = () => cancelledRequests.has(requestId);
  const effectiveSteps = model.engine === "supertonic" ? normalizeSupertonicSteps(steps) : null;
  const pcmParts = [];

  for (let i = 0; i < chunks.length; i += 1) {
    if (isCancelled()) throw new DOMException("Synthesis cancelled", "AbortError");
    let part = new Float32Array(0);

    if (model.engine === "supertonic") {
      part = await synthesizeSupertonicChunk({
        ort: model.ort,
        model,
        voiceId: voiceId || modelSpec.defaultVoiceId || "M1",
        text: chunks[i],
        lang,
        speed,
        steps: effectiveSteps,
        requestId,
        chunkIndex: i + 1,
        totalChunks: chunks.length,
        isCancelled,
        onProgress: (p) => postEvent(p),
      });
    } else if (model.engine === "piper") {
      part = await synthesizePiperChunk({
        ort: model.ort,
        model,
        text: chunks[i],
        speed,
        requestId,
        chunkIndex: i + 1,
        totalChunks: chunks.length,
        onProgress: (p) => postEvent(p),
      });
    } else if (model.engine === "nabra") {
      part = await synthesizeNabraChunk({
        ort: model.ort,
        model,
        text: chunks[i],
        speed,
        requestId,
        chunkIndex: i + 1,
        totalChunks: chunks.length,
        onProgress: (p) => postEvent(p),
      });
    } else if (model.engine === "tiny-voca-ar") {
      part = await synthesizeTinyVocaArabicChunk({
        ort: model.ort,
        model,
        voiceId: voiceId || modelSpec.defaultVoiceId || "am6",
        text: chunks[i],
        speed,
        pitchShiftSemitones,
        pitchRange,
        requestId,
        chunkIndex: i + 1,
        totalChunks: chunks.length,
        onProgress: (p) => postEvent(p),
      });
    } else {
      throw new Error(`Unsupported neural TTS engine: ${model.engine}`);
    }

    if (part.length) pcmParts.push(part);
  }

  const combined = concatWaveformsWithFade(pcmParts, model.sampleRate);
  if (!combined.length) {
    throw new Error("Model generated empty audio for this text.");
  }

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
      steps: effectiveSteps,
      tashkeelApplied,
      diacritizedText: tashkeelApplied ? effectiveText : null,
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
      await Promise.all([releaseCachedModel(), releaseCachedLibtashkeel()]);
      postEvent({ type: "disposed", requestId: msg.requestId });
    });
    return;
  }

  if (msg.type === "diacritize") {
    workerQueue = workerQueue
      .then(async () => {
        const engine = msg.engine || "libtashkeel";
        let ltSession = null;
        let ltOrt = null;
        if (engine === "libtashkeel") {
          const ort = await getOrt();
          const lt = await ensureLibtashkeelLoaded(ort);
          if (!lt?.session) {
            throw new Error("libtashkeel model is not downloaded or failed to initialize.");
          }
          ltSession = lt.session;
          ltOrt = lt.ort;
        }
        const res = await diacritizeArabicText({
          text: msg.text,
          engine,
          options: msg.options || {},
          ort: ltOrt,
          session: ltSession,
        });
        postEvent({
          type: "result",
          requestId: msg.requestId,
          text: res.text,
          applied: res.applied,
          options: res.options,
          engine: res.engine || engine,
        });
      })
      .catch((err) => {
        postEvent({
          type: "error",
          requestId: msg.requestId,
          aborted: err?.name === "AbortError",
          error: err?.message || String(err),
        });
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
