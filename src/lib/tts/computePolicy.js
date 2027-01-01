// Pure compute-routing, CPU thread budgeting, and RAM-aware memory arena policy.
// Never gates by phone model name or User-Agent device string.

export const BACKEND_OPTIONS = ["auto", "webgpu", "wasm"];
export const DEFAULT_CPU_THREAD_SHARE = 0.4; // At least 40% of logical cores by default
export const ARENA_MIN_DEVICE_MEMORY_GB = 4; // Auto-enable ORT CPU memory arena at >= 4 GB reported RAM

/**
 * Normalizes reported logical CPU cores safely (defaults to 1 when unavailable).
 */
export function normalizeCoreCount(hardwareConcurrency) {
  const n = Math.floor(Number(hardwareConcurrency));
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

/**
 * Returns default CPU thread count covering at least 40% of logical cores.
 * Examples: 1 -> 1, 2 -> 1 (50%), 4 -> 2 (50%), 6 -> 3 (50%), 8 -> 4 (50%), 12 -> 5 (41.7%).
 */
export function resolveDefaultCpuThreads(hardwareConcurrency) {
  const cores = normalizeCoreCount(hardwareConcurrency);
  return Math.max(1, Math.ceil(cores * DEFAULT_CPU_THREAD_SHARE));
}

/**
 * Computes both the user-requested thread count and the effective runtime thread count
 * allowed by the current browser context (multi-threading requires crossOriginIsolated).
 */
export function resolveEffectiveThreads({
  requestedThreads = null,
  hardwareConcurrency = 1,
  crossOriginIsolated = false,
} = {}) {
  const cores = normalizeCoreCount(hardwareConcurrency);
  const defaultThreads = resolveDefaultCpuThreads(cores);
  const parsed = requestedThreads === null || requestedThreads === undefined || requestedThreads === ""
    ? defaultThreads
    : Math.floor(Number(requestedThreads));
  const clamped = Number.isFinite(parsed) && parsed >= 1
    ? Math.min(cores, Math.max(1, parsed))
    : defaultThreads;
  const activeThreads = crossOriginIsolated ? clamped : 1;
  return {
    cores,
    defaultThreads,
    requestedThreads: clamped,
    activeThreads,
    limitedByIsolation: !crossOriginIsolated && clamped > 1,
  };
}

/**
 * Auto-enables ORT CPU memory arena & memory pattern caching when reported RAM is >= 4 GB.
 * Defaults conservatively to false when navigator.deviceMemory is unavailable or < 4 GB.
 */
export function shouldEnableCpuArena(deviceMemoryGb) {
  const mem = Number(deviceMemoryGb);
  return Number.isFinite(mem) && mem >= ARENA_MIN_DEVICE_MEMORY_GB;
}

/**
 * Normalizes the global backend override preference.
 */
export function normalizeBackendPreference(pref) {
  const lower = String(pref || "auto").toLowerCase();
  return BACKEND_OPTIONS.includes(lower) ? lower : "auto";
}

/**
 * Resolves the execution provider order for a model's transformer and pre/post graphs.
 * - "auto": model uses its own recommended backend (FP16/FP32 -> WebGPU w/ WASM fallback; INT8 -> WASM).
 * - "webgpu": tries WebGPU first (if available) with WASM fallback.
 * - "wasm": forces CPU WASM.
 */
export function resolveBackendPlan({ modelSpec, globalBackend = "auto", hasWebGpu = false } = {}) {
  const override = normalizeBackendPreference(globalBackend);
  const modelRec = modelSpec?.recommendedBackend === "webgpu" ? "webgpu" : "wasm";
  const desired = override === "auto" ? modelRec : override;
  const canTryWebGpu = desired === "webgpu" && Boolean(hasWebGpu);
  return {
    override,
    desired,
    useWebGpu: canTryWebGpu,
    transformerProviders: canTryWebGpu ? [["webgpu"], ["wasm"]] : [["wasm"]],
    ioProviders: [["wasm"]],
    fellBackBecauseNoGpu: desired === "webgpu" && !hasWebGpu,
  };
}

/**
 * Builds the worker cache identity key so changing backend, threads, or arena policy
 * cleanly releases the old ONNX sessions and recreates them with the new configuration.
 */
export function buildSessionCacheKey({ modelId, desiredBackend, activeThreads, useCpuArena }) {
  return `${modelId}|${desiredBackend}|t=${activeThreads}|arena=${useCpuArena ? 1 : 0}`;
}
