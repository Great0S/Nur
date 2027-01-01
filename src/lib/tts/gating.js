// Device gating, capability probes, benchmark RTF evaluation, and crash detection.
// Never gates by phone model name or User-Agent device string.
import { resolveDefaultCpuThreads, shouldEnableCpuArena } from "./computePolicy.js";

export const RTF_THRESHOLD = 2.5; // Confirmed permissive threshold: <= 2.5x real-time
const GATING_STORAGE_KEY = "sakina.tts.gating";
const BENCHMARK_SENTINEL_KEY = "sakina.tts.benchmark.active";

function readStorageJson(key, fallback) {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorageJson(key, value) {
  if (typeof window === "undefined") return;
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

/**
 * Pure capability evaluation so tests can verify threshold & storage rules cleanly.
 */
export function evaluatePreDownloadCapabilities({
  requiredBytes = 0,
  freeBytes = null,
  hasWasm = true,
  hasWebGpu = false,
  deviceMemoryGb = null,
}) {
  const reasons = [];
  if (!hasWasm && !hasWebGpu) {
    reasons.push("Neither WebGPU nor WebAssembly is supported in this browser.");
  }
  if (typeof freeBytes === "number" && requiredBytes > 0) {
    const safetyBytes = Math.round(requiredBytes * 1.35);
    if (freeBytes < safetyBytes) {
      const needMb = Math.ceil(safetyBytes / (1024 * 1024));
      const freeMb = Math.floor(freeBytes / (1024 * 1024));
      reasons.push(`Not enough free storage (${freeMb} MB free, need ~${needMb} MB).`);
    }
  }
  return {
    supported: reasons.length === 0,
    reasons,
    warnings:
      typeof deviceMemoryGb === "number" && deviceMemoryGb > 0 && deviceMemoryGb < 3
        ? [`Low reported device memory (${deviceMemoryGb} GB); benchmark will verify stability.`]
        : [],
  };
}

export function evaluateRtfGate({ synthTimeMs, audioDurationMs, threshold = RTF_THRESHOLD }) {
  if (!Number.isFinite(synthTimeMs) || !Number.isFinite(audioDurationMs) || audioDurationMs <= 0) {
    return { passed: false, rtf: null, reason: "Benchmark produced invalid audio duration." };
  }
  const rtf = Number((synthTimeMs / audioDurationMs).toFixed(2));
  if (rtf > threshold) {
    return {
      passed: false,
      rtf,
      reason: `Too slow on this device (${rtf}× real-time; limit is ${threshold}×).`,
    };
  }
  return { passed: true, rtf, reason: "" };
}

export async function probeDeviceCapabilities(requiredBytes = 0) {
  let freeBytes = null;
  let quotaBytes = null;
  let usageBytes = null;

  if (typeof navigator !== "undefined" && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      if (typeof est.quota === "number" && typeof est.usage === "number") {
        quotaBytes = est.quota;
        usageBytes = est.usage;
        freeBytes = Math.max(0, est.quota - est.usage);
      }
    } catch {
      /* ignore estimate failure */
    }
  }

  let hasWebGpu = false;
  let gpuAdapterName = "";
  if (typeof navigator !== "undefined" && navigator.gpu?.requestAdapter) {
    try {
      const adapter = await navigator.gpu.requestAdapter();
      if (adapter) {
        hasWebGpu = true;
        gpuAdapterName = adapter.info?.description || adapter.info?.architecture || "WebGPU adapter";
      }
    } catch {
      hasWebGpu = false;
    }
  }

  const hasWasm = typeof WebAssembly === "object";
  let hasWasmSimd = false;
  if (hasWasm) {
    try {
      // Minimal valid WASM SIMD v128 module
      hasWasmSimd = WebAssembly.validate(
        new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])
      );
    } catch {
      hasWasmSimd = false;
    }
  }

  const deviceMemoryGb =
    typeof navigator !== "undefined" && typeof navigator.deviceMemory === "number"
      ? navigator.deviceMemory
      : null;
  const hardwareConcurrency =
    typeof navigator !== "undefined" && typeof navigator.hardwareConcurrency === "number"
      ? navigator.hardwareConcurrency
      : null;
  const crossOriginIsolated = typeof globalThis !== "undefined" ? Boolean(globalThis.crossOriginIsolated) : false;

  const check = evaluatePreDownloadCapabilities({
    requiredBytes,
    freeBytes,
    hasWasm,
    hasWebGpu,
    deviceMemoryGb,
  });

  const defaultCpuThreads = resolveDefaultCpuThreads(hardwareConcurrency);
  const cpuArenaAutoEnabled = shouldEnableCpuArena(deviceMemoryGb);

  return {
    ...check,
    freeBytes,
    quotaBytes,
    usageBytes,
    hasWebGpu,
    gpuAdapterName,
    hasWasm,
    hasWasmSimd,
    deviceMemoryGb,
    hardwareConcurrency,
    defaultCpuThreads,
    cpuArenaAutoEnabled,
    crossOriginIsolated,
  };
}

export function getAllGatingRecords() {
  return readStorageJson(GATING_STORAGE_KEY, {});
}

export function getModelGating(modelId) {
  const all = getAllGatingRecords();
  return all[modelId] || { status: "untested" };
}

export function setModelGating(modelId, record) {
  const all = getAllGatingRecords();
  all[modelId] = { ...record, updatedAt: Date.now() };
  writeStorageJson(GATING_STORAGE_KEY, all);
  return all[modelId];
}

export function markBenchmarkStarted(modelId, stage = "initializing") {
  writeStorageJson(BENCHMARK_SENTINEL_KEY, {
    modelId,
    stage,
    step: 0,
    totalSteps: 0,
    fileName: "",
    startedAt: Date.now(),
    updatedAt: Date.now(),
  });
}

export function updateBenchmarkSentinel(modelId, { stage, step, totalSteps, fileName } = {}) {
  const active = readStorageJson(BENCHMARK_SENTINEL_KEY, null);
  if (!active || active.modelId !== modelId) return;
  writeStorageJson(BENCHMARK_SENTINEL_KEY, {
    ...active,
    ...(stage ? { stage } : {}),
    ...(typeof step === "number" ? { step } : {}),
    ...(typeof totalSteps === "number" ? { totalSteps } : {}),
    ...(fileName ? { fileName } : {}),
    updatedAt: Date.now(),
  });
}

export function clearBenchmarkSentinel(modelId) {
  const active = readStorageJson(BENCHMARK_SENTINEL_KEY, null);
  if (active && (!modelId || active.modelId === modelId)) {
    writeStorageJson(BENCHMARK_SENTINEL_KEY, null);
  }
}

/**
 * Called on app startup: if a previous tab or WebView crashed mid-benchmark
 * (without firing beforeunload), mark that voice unsupported and report where it stopped.
 */
export function reconcileCrashSentinels() {
  const active = readStorageJson(BENCHMARK_SENTINEL_KEY, null);
  if (!active?.modelId) return null;
  writeStorageJson(BENCHMARK_SENTINEL_KEY, null);
  let where = "";
  if (active.stage === "loading-model") {
    where = active.fileName
      ? ` while loading ${active.fileName}`
      : ` while loading ONNX sessions (${active.step || 0}/${active.totalSteps || 4})`;
  } else if (active.stage === "ode") {
    where = ` during synthesis step ${active.step || 0}/${active.totalSteps || "?"}`;
  }
  return setModelGating(active.modelId, {
    status: "unsupported",
    crashed: true,
    crashStage: active.stage || "unknown",
    crashFile: active.fileName || "",
    crashStep: active.step || 0,
    reason: `The app or browser tab closed unexpectedly${where}.`,
  });
}

export function saveBenchmarkOutcome(
  modelId,
  {
    synthTimeMs,
    modelLoadTimeMs = 0,
    audioDurationMs,
    backend,
    activeThreads = null,
    requestedThreads = null,
    cpuArenaEnabled = null,
    crossOriginIsolated = null,
    error = null,
  }
) {
  clearBenchmarkSentinel(modelId);
  const runtimeMeta = {
    ...(typeof activeThreads === "number" ? { activeThreads } : {}),
    ...(typeof requestedThreads === "number" ? { requestedThreads } : {}),
    ...(typeof cpuArenaEnabled === "boolean" ? { cpuArenaEnabled } : {}),
    ...(typeof crossOriginIsolated === "boolean" ? { crossOriginIsolated } : {}),
  };
  if (error) {
    return setModelGating(modelId, {
      status: "unsupported",
      crashed: false,
      backend: backend || null,
      ...runtimeMeta,
      reason: error.message || String(error),
    });
  }
  const gate = evaluateRtfGate({ synthTimeMs, audioDurationMs });
  if (!gate.passed) {
    return setModelGating(modelId, {
      status: "unsupported",
      crashed: false,
      backend,
      rtf: gate.rtf,
      synthTimeMs,
      modelLoadTimeMs,
      audioDurationMs,
      ...runtimeMeta,
      reason: gate.reason,
    });
  }
  return setModelGating(modelId, {
    status: "passed",
    crashed: false,
    backend,
    rtf: gate.rtf,
    synthTimeMs,
    modelLoadTimeMs,
    audioDurationMs,
    ...runtimeMeta,
    reason: "",
  });
}

export function resetModelGating(modelId) {
  clearBenchmarkSentinel(modelId);
  const all = getAllGatingRecords();
  delete all[modelId];
  writeStorageJson(GATING_STORAGE_KEY, all);
}
