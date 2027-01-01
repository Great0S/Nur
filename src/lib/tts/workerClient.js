// Main-thread Web Worker client for neural TTS synthesis and device RTF benchmarking.
import { BENCHMARK_PASSAGES, getTtsModel } from "./models.js";
import { normalizeForSpeechCopy } from "./normalize.js";
import {
  clearBenchmarkSentinel,
  markBenchmarkStarted,
  saveBenchmarkOutcome,
  updateBenchmarkSentinel,
} from "./gating.js";
import { normalizeBackendPreference } from "./computePolicy.js";

function readComputePrefs() {
  if (typeof window === "undefined") return { ttsBackend: "auto", ttsCpuThreads: null };
  try {
    const raw = JSON.parse(window.localStorage.getItem("sakina.prefs") || "{}");
    return {
      ttsBackend: normalizeBackendPreference(raw.ttsBackend),
      ttsCpuThreads: raw.ttsCpuThreads ?? null,
    };
  } catch {
    return { ttsBackend: "auto", ttsCpuThreads: null };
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
      if (msg.type === "result") {
        entry.resolve(msg);
      } else if (msg.type === "disposed") {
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
  text,
  speed = 1,
  preferredBackend = null,
  requestedThreads = null,
  onProgress,
  signal,
}) {
  const modelSpec = getTtsModel(modelId);
  if (!modelSpec || modelSpec.engine === "system") {
    return Promise.reject(new Error(`Model ${modelId} is not an ONNX neural voice.`));
  }
  const prefs = readComputePrefs();
  const resolvedBackend = normalizeBackendPreference(preferredBackend ?? prefs.ttsBackend);
  const resolvedThreads = requestedThreads ?? prefs.ttsCpuThreads;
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
      modelId,
      modelSpec: {
        id: modelSpec.id,
        recommendedBackend: modelSpec.recommendedBackend,
        reference: modelSpec.reference,
        files: modelSpec.files,
      },
      text,
      speed,
      preferredBackend: resolvedBackend,
      requestedThreads: resolvedThreads,
    });
  });
}

/**
 * Runs a real synthesis on a short test sentence after download (or on "Test again"),
 * sets a crash sentinel in localStorage before execution, measures synthesis time vs audio length,
 * and saves the real-time factor gating outcome (threshold <= 2.5x).
 */
export async function benchmarkVoice({
  modelId,
  lang = "ar",
  preferredBackend = null,
  requestedThreads = null,
  onProgress,
  signal,
}) {
  const shortLang = String(lang).toLowerCase().startsWith("ar") ? "ar" : "en";
  const normalized = normalizeForSpeechCopy(BENCHMARK_PASSAGES[shortLang], shortLang);
  markBenchmarkStarted(modelId, "initializing");

  const onBeforeUnload = () => {
    // Manual refresh or closing the tab gracefully is not a renderer crash
    clearBenchmarkSentinel(modelId);
  };
  if (typeof window !== "undefined") {
    window.addEventListener("beforeunload", onBeforeUnload, { once: true });
  }

  try {
    const result = await synthesizeWithWorker({
      modelId,
      text: normalized,
      speed: 1,
      preferredBackend,
      requestedThreads,
      signal,
      onProgress: (prog) => {
        if (prog) {
          updateBenchmarkSentinel(modelId, {
            stage: prog.phase,
            step: prog.step,
            totalSteps: prog.totalSteps,
            fileName: prog.fileName,
          });
        }
        onProgress?.(prog);
      },
    });
    const gating = saveBenchmarkOutcome(modelId, {
      synthTimeMs: result.synthTimeMs,
      modelLoadTimeMs: result.modelLoadTimeMs || 0,
      audioDurationMs: result.audioDurationMs,
      backend: result.backend,
      activeThreads: result.activeThreads,
      requestedThreads: result.requestedThreads,
      cpuArenaEnabled: result.cpuArenaEnabled,
      crossOriginIsolated: result.crossOriginIsolated,
    });
    return { ...result, gating };
  } catch (err) {
    if (err?.name === "AbortError") {
      clearBenchmarkSentinel(modelId);
      return { aborted: true, error: err, gating: null };
    }
    const gating = saveBenchmarkOutcome(modelId, { error: err, backend: preferredBackend });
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
