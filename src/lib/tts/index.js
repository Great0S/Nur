// Unified on-device narration engine for Sakina.
// Interface: synthesize({ text, lang, voice, speed, isQuran, onProgress, onQuranPause, signal })
// Hard rules enforced here:
// - Never synthesize Quranic text (including ayahs quoted inside hadith/tafsir).
// - Never mutate original religious text; normalize only an in-memory copy.
// - Separate audio clip cache from model weights; key includes speed only if speed alters audio.
import { getTtsModel } from "./models.js";
import {
  PREPROCESSING_VERSION,
  normalizeForSpeechCopy,
  splitQuranProtectedSegments,
} from "./normalize.js";
import { buildAudioCacheKey, getCachedAudioClip, putCachedAudioClip } from "./audioCache.js";
import { getModelDownloadState } from "./modelStore.js";
import { getModelGating } from "./gating.js";
import { synthesizeWithWorker } from "./workerClient.js";
import { speakWithSystemFallback, stopSystemFallback } from "./systemFallback.js";

let activeAudioCleanup = null;
let activeNarrationStop = null;

function resolveShortLang(lang, text) {
  if (lang) {
    const lower = String(lang).toLowerCase();
    if (lower.startsWith("en")) return "en";
    if (lower.startsWith("ar")) return "ar";
  }
  return /[\u0600-\u06FF]/.test(String(text || "")) ? "ar" : "en";
}

function readStoredVoicePrefs() {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem("sakina.prefs") || "{}");
  } catch {
    return {};
  }
}

export async function canUseNeuralModel(modelId) {
  const spec = getTtsModel(modelId);
  if (!spec || !spec.available || spec.engine === "system") {
    return { ready: false, reason: "Model not available" };
  }
  const dlState = await getModelDownloadState(modelId);
  if (dlState.status !== "ready") {
    return { ready: false, reason: "Model weights not downloaded" };
  }
  const gating = getModelGating(modelId);
  if (gating?.status === "unsupported") {
    return { ready: false, reason: gating.reason || "Unsupported on this device" };
  }
  if (gating?.status !== "passed") {
    return {
      ready: false,
      reason: "Voice has not passed the device speed benchmark yet. Run the test first.",
    };
  }
  return { ready: true, spec, gating };
}

/**
 * Core unified interface: synthesize({ text, lang, voice, speed })
 * Returns neural WAV buffer + timing metrics, or signals caller if text requires Quran pause
 * or falls back to system TTS.
 */
export async function synthesize({
  text,
  lang,
  voice,
  speed = 1,
  isQuran = false,
  preferredBackend = null,
  requestedThreads = null,
  onProgress,
  onQuranPause,
  signal,
} = {}) {
  const sourceText = String(text ?? "");
  const shortLang = resolveShortLang(lang, sourceText);

  // 1. Absolute Quran guard — never synthesize Quranic ayahs or silently strip & stitch around them
  const segPlan = splitQuranProtectedSegments(sourceText, { isQuran });
  if (segPlan.isPureQuran) {
    const pausePayload = {
      reason: "pure-quran",
      segment: segPlan.quranSegments[0],
      resumeRemaining: null,
    };
    onQuranPause?.(pausePayload);
    return {
      status: "blocked-quran",
      reason: "Quranic verses must be recited by a human reciter, never TTS.",
      quranSegments: segPlan.quranSegments,
      segments: segPlan.segments,
      lang: shortLang,
    };
  }

  if (segPlan.hasQuran) {
    const firstQuranIdx = segPlan.segments.findIndex((s) => s.type === "quran");
    const firstQuran = segPlan.segments[firstQuranIdx] || segPlan.quranSegments[0];
    onQuranPause?.({
      reason: "quoted-ayah",
      segment: firstQuran,
      resumeRemaining: null,
    });
    return {
      status: "paused-quran",
      reason:
        "Quoted Quranic ayah detected. Narration pauses here so you can play reciter audio; Quran text is never sent to TTS.",
      quranSegments: segPlan.quranSegments,
      segments: segPlan.segments,
      lang: shortLang,
    };
  }

  const normalizedText = normalizeForSpeechCopy(sourceText, shortLang);
  if (!normalizedText) {
    return {
      status: "empty",
      reason: "No speakable non-Quran text found.",
      quranSegments: [],
      lang: shortLang,
    };
  }

  const stored = readStoredVoicePrefs();
  const chosenModelId =
    voice ||
    (shortLang === "ar" ? stored.ttsVoiceAr : stored.ttsVoiceEn) ||
    "silma-v1-int8";
  const modelSpec = getTtsModel(chosenModelId);
  const safeSpeed = Math.min(2.0, Math.max(0.5, Number(speed) || Number(stored.ttsSpeed) || 1));

  if (!modelSpec) {
    return {
      status: "neural-unavailable",
      modelId: chosenModelId,
      reason: `Unknown voice model: ${chosenModelId}`,
      lang: shortLang,
      normalizedText,
      speed: safeSpeed,
      hasQuotedQuran: false,
      segments: segPlan.segments,
    };
  }

  // Explicit system voice selection
  if (modelSpec.engine === "system") {
    return {
      status: "system-required",
      modelId: "system",
      lang: shortLang,
      normalizedText,
      speed: safeSpeed,
      hasQuotedQuran: false,
      segments: segPlan.segments,
    };
  }

  const neuralCheck = await canUseNeuralModel(modelSpec.id);
  if (!neuralCheck.ready) {
    return {
      status: "neural-unavailable",
      modelId: modelSpec.id,
      reason: neuralCheck.reason,
      lang: shortLang,
      normalizedText,
      speed: safeSpeed,
      hasQuotedQuran: segPlan.hasQuran,
      segments: segPlan.segments,
    };
  }

  // 2. Audio cache lookup (separate IDB database, includes speed only when baked into audio)
  const cacheKey = buildAudioCacheKey({
    modelId: modelSpec.id,
    modelVersion: modelSpec.version,
    voice: modelSpec.id,
    lang: shortLang,
    normalizedText,
    preprocessingVersion: PREPROCESSING_VERSION,
    speed: safeSpeed,
    speedBakedIntoAudio: Boolean(modelSpec.speedBakedIntoAudio),
  });

  const cached = await getCachedAudioClip(cacheKey);
  if (cached?.wavBuffer) {
    return {
      status: "ok",
      cached: true,
      modelId: modelSpec.id,
      lang: shortLang,
      normalizedText,
      wavBuffer: cached.wavBuffer,
      sampleRate: cached.sampleRate || 24000,
      durationMs: cached.durationMs || 0,
      synthTimeMs: 0,
      rtf: 0,
      backend: "cache",
      playbackRate: modelSpec.speedBakedIntoAudio ? 1 : safeSpeed,
      hasQuotedQuran: segPlan.hasQuran,
      segments: segPlan.segments,
    };
  }

  // 3. On-device Web Worker ONNX synthesis
  const result = await synthesizeWithWorker({
    modelId: modelSpec.id,
    text: normalizedText,
    speed: modelSpec.speedBakedIntoAudio ? safeSpeed : 1,
    preferredBackend: preferredBackend ?? stored.ttsBackend ?? "auto",
    requestedThreads: requestedThreads ?? stored.ttsCpuThreads ?? null,
    onProgress,
    signal,
  });

  const rtf =
    result.audioDurationMs > 0
      ? Number((result.synthTimeMs / result.audioDurationMs).toFixed(2))
      : null;

  await putCachedAudioClip(cacheKey, {
    wavBuffer: result.wavBuffer,
    sampleRate: result.sampleRate,
    durationMs: result.audioDurationMs,
    synthTimeMs: result.synthTimeMs,
    modelId: modelSpec.id,
    voice: modelSpec.id,
    lang: shortLang,
  });

  return {
    status: "ok",
    cached: false,
    modelId: modelSpec.id,
    lang: shortLang,
    normalizedText,
    wavBuffer: result.wavBuffer,
    sampleRate: result.sampleRate,
    durationMs: result.audioDurationMs,
    synthTimeMs: result.synthTimeMs,
    modelLoadTimeMs: result.modelLoadTimeMs || 0,
    rtf,
    backend: result.backend,
    activeThreads: result.activeThreads,
    requestedThreads: result.requestedThreads,
    cpuArenaEnabled: result.cpuArenaEnabled,
    crossOriginIsolated: result.crossOriginIsolated,
    playbackRate: modelSpec.speedBakedIntoAudio ? 1 : safeSpeed,
    hasQuotedQuran: segPlan.hasQuran,
    segments: segPlan.segments,
  };
}

function playWavBuffer(wavBuffer, playbackRate = 1, signal) {
  return new Promise((resolve, reject) => {
    const blob = new Blob([wavBuffer], { type: "audio/wav" });
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.playbackRate = playbackRate;

    let done = false;
    const cleanup = () => {
      if (done) return;
      done = true;
      signal?.removeEventListener("abort", onAbort);
      try {
        audio.pause();
      } catch {
        /* ignore */
      }
      URL.revokeObjectURL(url);
      if (activeAudioCleanup === cleanup) activeAudioCleanup = null;
    };

    const onAbort = () => {
      cleanup();
      reject(new DOMException("Playback stopped", "AbortError"));
    };

    if (signal?.aborted) {
      cleanup();
      reject(new DOMException("Playback stopped", "AbortError"));
      return;
    }

    signal?.addEventListener("abort", onAbort, { once: true });
    audio.onended = () => {
      cleanup();
      resolve();
    };
    audio.onerror = () => {
      cleanup();
      reject(new Error("Audio playback failed."));
    };
    activeAudioCleanup = cleanup;
    audio.play().catch((err) => {
      cleanup();
      reject(err);
    });
  });
}

/**
 * Segment-aware narrator used by `src/lib/speech.js` & UI surfaces.
 * Speaks non-Quran speech segments via neural TTS (or OS fallback),
 * and pauses at quoted Quranic ayahs so the user can launch reciter audio.
 */
export function startNarration({
  text,
  lang,
  voice,
  speed,
  isQuran = false,
  voiceURI = "",
  pitch = 1,
  allowSystemFallback = true,
  onStart,
  onProgress,
  onQuranPause,
  onEnd,
  onError,
}) {
  stopActiveNarration();
  const controller = new AbortController();
  let stopped = false;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    controller.abort();
    if (activeAudioCleanup) {
      try {
        activeAudioCleanup();
      } catch {
        /* ignore */
      }
      activeAudioCleanup = null;
    }
    stopSystemFallback();
    if (activeNarrationStop === stop) activeNarrationStop = null;
  };

  activeNarrationStop = stop;

  const segPlan = splitQuranProtectedSegments(text, { isQuran });
  if (segPlan.isPureQuran) {
    activeNarrationStop = null;
    onQuranPause?.({
      reason: "pure-quran",
      segment: segPlan.quranSegments[0],
      resumeRemaining: null,
    });
    return { stop, pausedForQuran: true };
  }

  const runSegments = async (segmentsToPlay) => {
    onStart?.();
    const shortLang = resolveShortLang(lang, text);
    for (let i = 0; i < segmentsToPlay.length; i += 1) {
      if (stopped || controller.signal.aborted) return;
      const seg = segmentsToPlay[i];
      if (seg.type === "quran") {
        const remaining = segmentsToPlay.slice(i + 1);
        onQuranPause?.({
          reason: "quoted-ayah",
          segment: seg,
          resumeRemaining: remaining.length
            ? () => {
                if (!stopped) runSegments(remaining);
              }
            : null,
        });
        return; // Pause narration at quoted Quran ayah
      }

      const normalizedSeg = normalizeForSpeechCopy(seg.text, shortLang);
      if (!normalizedSeg) continue;

      const res = await synthesize({
        text: normalizedSeg,
        lang: shortLang,
        voice,
        speed,
        onProgress,
        signal: controller.signal,
      });

      if (stopped || controller.signal.aborted) return;

      if (res.status === "ok" && res.wavBuffer) {
        await playWavBuffer(res.wavBuffer, res.playbackRate || 1, controller.signal);
        continue;
      }

      if (res.status === "system-required" || (res.status === "neural-unavailable" && allowSystemFallback)) {
        await new Promise((resolve) => {
          const started = speakWithSystemFallback({
            text: normalizedSeg,
            lang: shortLang === "ar" ? "ar-SA" : "en-US",
            rate: speed || 1,
            pitch,
            voiceURI,
            onEnd: resolve,
            onError: () => resolve(),
          });
          if (!started) resolve();
        });
        continue;
      }

      throw new Error(res.reason || "Neural voice is not ready on this device.");
    }
    if (!stopped && !controller.signal.aborted) {
      if (activeNarrationStop === stop) activeNarrationStop = null;
      onEnd?.();
    }
  };

  runSegments(segPlan.segments).catch((err) => {
    if (err?.name === "AbortError" || stopped) return;
    if (activeNarrationStop === stop) activeNarrationStop = null;
    onError?.(err);
    onEnd?.();
  });

  return { stop };
}

export function stopActiveNarration() {
  if (activeNarrationStop) {
    try {
      activeNarrationStop();
    } catch {
      /* ignore */
    }
    activeNarrationStop = null;
  }
  if (activeAudioCleanup) {
    try {
      activeAudioCleanup();
    } catch {
      /* ignore */
    }
    activeAudioCleanup = null;
  }
  stopSystemFallback();
}
