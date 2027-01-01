// Main-thread Web Worker client for Sakina neural TTS synthesis and device RTF benchmarking.
import { BENCHMARK_PASSAGES, getTtsModel } from "./models.js";
import { parseVoiceKey } from "./voiceRegistry.js";
import { normalizeForSpeechCopy } from "./normalize.js";
import {
  clearBenchmarkSentinel,
  markBenchmarkStarted,
  saveBenchmarkOutcome,
  updateBenchmarkSentinel,
} from "./gating.js";
import {
  normalizeBackendPreference,
  normalizeRtfLimit,
  normalizeSupertonicSteps,
} from "./computePolicy.js";

function readComputePrefs() {
  if (typeof window === "undefined") {
    return { ttsBackend: "auto", ttsCpuThreads: null, ttsSupertonicSteps: 8, ttsRtfLimit: 20 };
  }
  try {
    const raw = JSON.parse(window.localStorage.getItem("sakina.prefs") || "{}");
    return {
      ttsBackend: normalizeBackendPreference(raw.ttsBackend),
      ttsCpuThreads: raw.ttsCpuThreads ?? null,
      ttsSupertonicSteps: normalizeSupertonicSteps(raw.ttsSupertonicSteps),
      ttsRtfLimit: normalizeRtfLimit(raw.ttsRtfLimit),
    };
  } catch {
    return { ttsBackend: "auto", ttsCpuThreads: null, ttsSupertonicSteps: 8, ttsRtfLimit: 20 };
  }
}

let workerInstance = null;
let requestSeq = 1;
const pending = new Map();

function ensureWorker() {
  if (typeof window === "undefined" || typeof Worker === "undefined") {
    throw new Error("Web Workers are not supported in this environment.");
  }
  if (!workerInstance) {
    workerInstance = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
    workerInstance.onmessage = (event) => {
      const msg = event.data;
      if (!msg) return;
      const entry = pending.get(msg.requestId);
      if (!entry) return;

      if (msg.type === "progress") {
        entry.onProgress?.(msg);
        return;
      }
      pending.delete(msg.requestId);
      if (msg.type === "result" || msg.type === "disposed") {
        entry.resolve(msg);
      } else if (msg.type === "error") {
        const err = new DOMException(msg.error || "Worker synthesis error", msg.aborted ? "AbortError" : "Error");
        entry.reject(err);
      }
    };
    workerInstance.onerror = (event) => {
      const err = new Error(event?.message || "TTS Web Worker crashed unexpectedly.");
      for (const [, entry] of pending) {
        entry.reject(err);
      }
      pending.clear();
      workerInstance = null;
    };
  }
  return workerInstance;
}

export function synthesizeWithWorker({
  modelId,
  voiceId = null,
  lang = "ar",
  text,
  speed = 1,
  steps = null,
  pitchShiftSemitones = null,
  pitchRange = null,
  useLibtashkeel = false,
  tashkeelOptions = null,
  useDiacritizer = false,
  diacritizerEngine = "libtashkeel",
  diacritizerOptions = null,
  preferredBackend = null,
  requestedThreads = null,
  onProgress,
  signal,
}) {
  const parsed = parseVoiceKey(voiceId ? `${modelId}:${voiceId}` : modelId);
  const modelSpec = getTtsModel(parsed.modelId);
  if (!modelSpec || modelSpec.engine === "system" || modelSpec.isUtility) {
    return Promise.reject(new Error(`Model ${modelId} is not an ONNX neural voice.`));
  }
  const prefs = readComputePrefs();
  const resolvedBackend = normalizeBackendPreference(preferredBackend ?? prefs.ttsBackend);
  const resolvedThreads = requestedThreads ?? prefs.ttsCpuThreads;
  const resolvedSteps =
    modelSpec.engine === "supertonic"
      ? normalizeSupertonicSteps(steps ?? prefs.ttsSupertonicSteps)
      : null;

  const worker = ensureWorker();
  const requestId = `req-${Date.now()}-${requestSeq++}`;

  return new Promise((resolve, reject) => {
    const onAbort = () => {
      worker.postMessage({ type: "cancel", requestId });
      pending.delete(requestId);
      reject(new DOMException("Synthesis cancelled", "AbortError"));
    };

    if (signal?.aborted) {
      onAbort();
      return;
    }

    pending.set(requestId, {
      resolve: (res) => {
        signal?.removeEventListener("abort", onAbort);
        resolve(res);
      },
      reject: (err) => {
        signal?.removeEventListener("abort", onAbort);
        reject(err);
      },
      onProgress,
    });

    signal?.addEventListener("abort", onAbort, { once: true });

    worker.postMessage({
      type: "synthesize",
      requestId,
      modelId: modelSpec.id,
      voiceId: parsed.voiceId,
      lang: String(lang || "ar").toLowerCase().startsWith("en") ? "en" : "ar",
      modelSpec: {
        id: modelSpec.id,
        engine: modelSpec.engine,
        recommendedBackend: modelSpec.recommendedBackend,
        defaultVoiceId: modelSpec.defaultVoiceId,
        files: modelSpec.files,
      },
      text,
      speed,
      steps: resolvedSteps,
      pitchShiftSemitones,
      pitchRange,
      useLibtashkeel: Boolean(useLibtashkeel || useDiacritizer),
      diacritizerEngine: diacritizerEngine || "libtashkeel",
      diacritizerOptions: diacritizerOptions || tashkeelOptions || null,
      preferredBackend: resolvedBackend,
      requestedThreads: resolvedThreads,
    });
  });
}

/**
 * Runs a real synthesis benchmark on a short passage after download (or on "Test again"),
 * sets a crash sentinel before execution, measures real-time factor, and saves gating outcome.
 */
export async function benchmarkVoice({
  modelId,
  voiceId = null,
  lang = null,
  preferredBackend = null,
  requestedThreads = null,
  steps = null,
  rtfLimit = null,
  onProgress,
  signal,
}) {
  const modelSpec = getTtsModel(modelId);
  const shortLang = lang
    ? String(lang).toLowerCase().startsWith("en")
      ? "en"
      : "ar"
    : modelSpec?.langs?.includes("ar")
      ? "ar"
      : "en";
  const normalized = normalizeForSpeechCopy(BENCHMARK_PASSAGES[shortLang], shortLang);
  const prefs = readComputePrefs();
  const resolvedSteps =
    modelSpec?.engine === "supertonic"
      ? normalizeSupertonicSteps(steps ?? prefs.ttsSupertonicSteps)
      : null;
  const resolvedLimit = normalizeRtfLimit(rtfLimit ?? prefs.ttsRtfLimit);
  const targetModelId = modelSpec?.id || modelId;

  markBenchmarkStarted(targetModelId, "initializing");

  const onBeforeUnload = () => {
    clearBenchmarkSentinel(targetModelId);
  };
  if (typeof window !== "undefined") {
    window.addEventListener("beforeunload", onBeforeUnload, { once: true });
  }

  try {
    const result = await synthesizeWithWorker({
      modelId: targetModelId,
      voiceId,
      lang: shortLang,
      text: normalized,
      speed: 1,
      steps: resolvedSteps,
      preferredBackend,
      requestedThreads,
      signal,
      onProgress: (prog) => {
        if (prog) {
          updateBenchmarkSentinel(targetModelId, {
            stage: prog.phase,
            step: prog.step,
            totalSteps: prog.totalSteps,
            fileName: prog.fileName,
          });
        }
        onProgress?.(prog);
      },
    });
    const gating = saveBenchmarkOutcome(targetModelId, {
      synthTimeMs: result.synthTimeMs,
      modelLoadTimeMs: result.modelLoadTimeMs || 0,
      audioDurationMs: result.audioDurationMs,
      backend: result.backend,
      activeThreads: result.activeThreads,
      requestedThreads: result.requestedThreads,
      cpuArenaEnabled: result.cpuArenaEnabled,
      crossOriginIsolated: result.crossOriginIsolated,
      steps: result.steps || resolvedSteps,
      rtfLimit: resolvedLimit,
    });
    return { ...result, gating };
  } catch (err) {
    if (err?.name === "AbortError") {
      clearBenchmarkSentinel(targetModelId);
      return { aborted: true, error: err, gating: null };
    }
    const gating = saveBenchmarkOutcome(targetModelId, {
      error: err,
      backend: preferredBackend,
      steps: resolvedSteps,
      rtfLimit: resolvedLimit,
    });
    return { error: err, gating };
  } finally {
    if (typeof window !== "undefined") {
      window.removeEventListener("beforeunload", onBeforeUnload);
    }
  }
}

export function disposeTtsWorker() {
  if (!workerInstance) return;
  for (const [, entry] of pending) {
    entry.reject(new DOMException("Worker disposed", "AbortError"));
  }
  pending.clear();
  workerInstance.terminate();
  workerInstance = null;
}

export function testArabicDiacritization({ text, engine = "libtashkeel", options = {}, force = true, signal }) {
  const worker = ensureWorker();
  const requestId = `req-diac-${Date.now()}-${requestSeq++}`;

  return new Promise((resolve, reject) => {
    const onAbort = () => {
      worker.postMessage({ type: "cancel", requestId });
      pending.delete(requestId);
      reject(new DOMException("Diacritization cancelled", "AbortError"));
    };

    if (signal?.aborted) {
      onAbort();
      return;
    }

    pending.set(requestId, {
      resolve: (res) => {
        signal?.removeEventListener("abort", onAbort);
        resolve(res);
      },
      reject: (err) => {
        signal?.removeEventListener("abort", onAbort);
        reject(err);
      },
    });

    signal?.addEventListener("abort", onAbort, { once: true });

    worker.postMessage({
      type: "diacritize",
      requestId,
      text,
      engine,
      options,
      force: Boolean(force),
    });
  });
}

export function testLibtashkeelDiacritization(args) {
  return testArabicDiacritization({ ...args, engine: "libtashkeel" });
}
