// Unified on-device narration engine for Sakina.
// Supports Supertonic 3 INT8 (M1-M5), Piper Voices (Clartts AR male, Joe EN male),
// Tiny-Voca Arabic v2.1 (am6/sm3/nm2/pm2), optional female Nabra-7M (af_msa),
// optional libtashkeel Arabic diacritizer, optional pre-generated Hadith audio,
// and explicit OS System Voice fallback.
// Hard rules:
// - Never synthesize or diacritize Quranic text (including ayahs quoted inside hadith/tafsir).
// - Never mutate original religious text; normalize/diacritize only an in-memory copy.
// - Never silently swap voices without caller opt-in.
import { getTtsModel } from "./models.js";
import {
  formatVoiceKey,
  parseVoiceKey,
  resolveTinyVocaVoiceParams,
} from "./voiceRegistry.js";
import {
  PREPROCESSING_VERSION,
  normalizeForSpeechCopy,
  splitQuranProtectedSegments,
} from "./normalize.js";
import { isArabicDiacritized, normalizeLibtashkeelOptions } from "./providers/libtashkeel.js";
import { normalizeMishkalOptions } from "./diacritizers/mishkal.js";
import { normalizeShakkalaOptions } from "./diacritizers/shakkala.js";
import { normalizeShakkelhaOptions } from "./diacritizers/shakkelha.js";
import { normalizeCattOptions } from "./diacritizers/catt.js";
import { buildAudioCacheKey, getCachedAudioClip, putCachedAudioClip } from "./audioCache.js";
import { getModelDownloadState } from "./modelStore.js";
import { getModelGating } from "./gating.js";
import { synthesizeWithWorker } from "./workerClient.js";
import { speakWithSystemFallback, stopSystemFallback } from "./systemFallback.js";
import { normalizeSupertonicSteps } from "./computePolicy.js";
import { lookupPregeneratedHadithAudio } from "./pregenerated.js";
import { createSentenceQueuePlayer, splitIntoSentences } from "./streamPlayer.js";

let activeAudioCleanup = null;
let activeNarrationStop = null;
let activeQueueController = null;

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
  const parsed = parseVoiceKey(modelId);
  const spec = getTtsModel(parsed.modelId);
  if (!spec || !spec.available || spec.engine === "system" || spec.isUtility) {
    return { ready: false, reason: "Model not available" };
  }
  const dlState = await getModelDownloadState(spec.id);
  if (dlState.status !== "ready") {
    return { ready: false, reason: "Model weights not downloaded" };
  }
  const gating = getModelGating(spec.id);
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
  steps = null,
  pitchShiftSemitones = null,
  pitchRange = null,
  autoTashkeel = null,
  tashkeelOptions = null,
  isQuran = false,
  preferredBackend = null,
  requestedThreads = null,
  onProgress,
  onQuranPause,
  signal,
} = {}) {
  const sourceText = String(text ?? "");
  const shortLang = resolveShortLang(lang, sourceText);

  // 1. Absolute Quran guard — never synthesize Quranic ayahs
  const segPlan = splitQuranProtectedSegments(sourceText, { isQuran });
  if (segPlan.isPureQuran) {
    onQuranPause?.({
      reason: "pure-quran",
      segment: segPlan.quranSegments[0],
      resumeRemaining: null,
    });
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
  const rawVoice = voice || (shortLang === "ar" ? stored.ttsVoiceAr : stored.ttsVoiceEn);
  const { modelId, voiceId } = parseVoiceKey(rawVoice);
  const modelSpec = getTtsModel(modelId);
  const safeSpeed = Math.min(2.0, Math.max(0.5, Number(speed) || Number(stored.ttsSpeed) || 1));

  if (!modelSpec) {
    return {
      status: "neural-unavailable",
      modelId,
      voiceId,
      reason: `Unknown voice model: ${modelId}`,
      lang: shortLang,
      normalizedText,
      speed: safeSpeed,
      hasQuotedQuran: false,
      segments: segPlan.segments,
    };
  }

  if (modelSpec.engine === "system") {
    return {
      status: "system-required",
      modelId: "system",
      voiceId: "default",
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
      voiceId,
      reason: neuralCheck.reason,
      lang: shortLang,
      normalizedText,
      speed: safeSpeed,
      hasQuotedQuran: segPlan.hasQuran,
      segments: segPlan.segments,
    };
  }

  const effectiveSteps =
    modelSpec.engine === "supertonic"
      ? normalizeSupertonicSteps(steps ?? stored.ttsSupertonicSteps)
      : null;

  const tinyVocaParams =
    modelSpec.engine === "tiny-voca-ar"
      ? resolveTinyVocaVoiceParams(voiceId, {
          pitchShiftSemitones: pitchShiftSemitones ?? stored.ttsTinyVocaPitchShift ?? null,
          pitchRange: pitchRange ?? stored.ttsTinyVocaPitchRange ?? null,
        })
      : null;

  // Check active Arabic diacritization engine (libtashkeel, mishkal, shakkala, shakkelha, catt, none)
  const activeDiacritizer = stored.ttsActiveDiacritizer || "libtashkeel";
  let resolvedDiacritizerOptions = {};
  if (activeDiacritizer === "libtashkeel") {
    resolvedDiacritizerOptions = normalizeLibtashkeelOptions({
      taskeen: stored.ttsTashkeelTaskeen,
      taskeenThreshold: stored.ttsTashkeelProb,
      preserveUserDiacritics: stored.ttsTashkeelPreserveUserDiacritics,
      minRatio: stored.ttsTashkeelMinRatio,
      maxChars: stored.ttsTashkeelMaxChars,
      ...(tashkeelOptions || {}),
    });
  } else if (activeDiacritizer === "mishkal") {
    resolvedDiacritizerOptions = normalizeMishkalOptions({
      level: stored.ttsMishkalLevel,
      wakf: stored.ttsMishkalWakf,
      preserveUserDiacritics: stored.ttsMishkalPreserveUserDiacritics,
      minRatio: stored.ttsMishkalMinRatio ?? 0.2,
      ...(tashkeelOptions || {}),
    });
  } else if (activeDiacritizer === "shakkala") {
    resolvedDiacritizerOptions = normalizeShakkalaOptions({
      mode: stored.ttsShakkalaMode,
      secondAnalysis: stored.ttsShakkalaSecondAnalysis,
      taskeen: stored.ttsShakkalaTaskeen,
      minRatio: stored.ttsShakkalaMinRatio ?? 0.2,
      ...(tashkeelOptions || {}),
    });
  } else if (activeDiacritizer === "shakkelha") {
    resolvedDiacritizerOptions = normalizeShakkelhaOptions({
      architecture: stored.ttsShakkelhaArchitecture,
      contextWindow: stored.ttsShakkelhaContextWindow,
      caseEnding: stored.ttsShakkelhaCaseEnding,
      minRatio: stored.ttsShakkelhaMinRatio ?? 0.2,
      ...(tashkeelOptions || {}),
    });
  } else if (activeDiacritizer === "catt") {
    resolvedDiacritizerOptions = normalizeCattOptions({
      variant: stored.ttsCattVariant,
      maxLen: stored.ttsCattMaxLen,
      temperature: stored.ttsCattTemperature,
      confidenceCutoff: stored.ttsCattConfidenceCutoff,
      minRatio: stored.ttsCattMinRatio ?? 0.2,
      ...(tashkeelOptions || {}),
    });
  }

  const minRatioVal = resolvedDiacritizerOptions.minRatio ?? 0.2;
  const wantAutoDiacritize =
    shortLang === "ar" &&
    activeDiacritizer !== "none" &&
    (autoTashkeel ?? (stored.ttsAutoTashkeel !== false)) &&
    !isArabicDiacritized(normalizedText, minRatioVal);

  let activeDiacritizerReady = false;
  if (wantAutoDiacritize) {
    if (activeDiacritizer === "libtashkeel") {
      const ltState = await getModelDownloadState("libtashkeel-v1");
      activeDiacritizerReady = ltState.status === "ready";
    } else {
      activeDiacritizerReady = true; // Code-based engines (mishkal, shakkala, shakkelha, catt) are 100% in-memory
    }
  }

  const diacritizationMeta = activeDiacritizerReady
    ? { engine: activeDiacritizer, ...resolvedDiacritizerOptions }
    : false;

  // 2. Persistent audio clip cache lookup
  const cacheKey = buildAudioCacheKey({
    modelId: modelSpec.id,
    modelVersion: modelSpec.version,
    voice: formatVoiceKey(modelSpec.id, voiceId),
    lang: shortLang,
    normalizedText,
    preprocessingVersion: PREPROCESSING_VERSION,
    speed: safeSpeed,
    speedBakedIntoAudio: Boolean(modelSpec.speedBakedIntoAudio),
    steps: effectiveSteps,
    pitchShiftSemitones: tinyVocaParams?.pitchShiftSemitones ?? null,
    pitchRange: tinyVocaParams?.pitchRange ?? null,
    diacritizationMeta,
  });

  const cached = await getCachedAudioClip(cacheKey);
  if (cached?.wavBuffer) {
    return {
      status: "ok",
      cached: true,
      modelId: modelSpec.id,
      voiceId,
      lang: shortLang,
      normalizedText,
      wavBuffer: cached.wavBuffer,
      sampleRate: cached.sampleRate || modelSpec.sampleRate || 24000,
      durationMs: cached.durationMs || 0,
      synthTimeMs: 0,
      rtf: 0,
      backend: "cache",
      steps: effectiveSteps,
      tashkeelApplied: activeDiacritizerReady,
      diacritizedText: null,
      playbackRate: modelSpec.speedBakedIntoAudio ? 1 : safeSpeed,
      hasQuotedQuran: segPlan.hasQuran,
      segments: segPlan.segments,
    };
  }

  // 3. Dedicated on-device Web Worker synthesis
  const result = await synthesizeWithWorker({
    modelId: modelSpec.id,
    voiceId,
    lang: shortLang,
    text: normalizedText,
    speed: modelSpec.speedBakedIntoAudio ? safeSpeed : 1,
    steps: effectiveSteps,
    pitchShiftSemitones: tinyVocaParams?.pitchShiftSemitones ?? null,
    pitchRange: tinyVocaParams?.pitchRange ?? null,
    useDiacritizer: activeDiacritizerReady,
    diacritizerEngine: activeDiacritizer,
    diacritizerOptions: activeDiacritizerReady ? resolvedDiacritizerOptions : null,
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
    voice: formatVoiceKey(modelSpec.id, voiceId),
    lang: shortLang,
  });

  return {
    status: "ok",
    cached: false,
    modelId: modelSpec.id,
    voiceId,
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
    steps: result.steps || effectiveSteps,
    tashkeelApplied: Boolean(result.tashkeelApplied),
    diacritizedText: result.diacritizedText || null,
    playbackRate: modelSpec.speedBakedIntoAudio ? 1 : safeSpeed,
    hasQuotedQuran: segPlan.hasQuran,
    segments: segPlan.segments,
  };
}

function playExternalAudioUrl(url, playbackRate = 1, signal) {
  return new Promise((resolve, reject) => {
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
      reject(new Error("Pre-generated audio playback failed."));
    };
    activeAudioCleanup = cleanup;
    audio.play().catch((err) => {
      cleanup();
      reject(err);
    });
  });
}

/**
 * Segment-aware streaming narrator used by `src/lib/speech.js` & UI surfaces.
 * - Checks optional verified pre-generated Hadith audio first
 * - Pauses cleanly at quoted Quranic ayahs
 * - Streams sentence-by-sentence (starts playing sentence 0 while generating sentence 1+)
 * - Exposes queue controls (pause, resume, next, prev, seek, stop)
 */
export function startNarration({
  text,
  lang,
  voice,
  speed,
  steps = null,
  pitchShiftSemitones = null,
  pitchRange = null,
  autoTashkeel = null,
  tashkeelOptions = null,
  isQuran = false,
  hadithMeta = null,
  voiceURI = "",
  pitch = 1,
  allowSystemFallback = true,
  onStart,
  onProgress,
  onQueueState,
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
    if (activeQueueController) {
      try {
        activeQueueController.stop();
      } catch {
        /* ignore */
      }
      activeQueueController = null;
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

    // Optional verified pre-generated Hadith audio fast path (only when no quoted Quran ayah)
    if (!segPlan.hasQuran && hadithMeta?.collection && hadithMeta?.hadithId) {
      const pregen = await lookupPregeneratedHadithAudio({
        collection: hadithMeta.collection,
        hadithId: hadithMeta.hadithId,
        lang: shortLang,
        text,
      });
      if (pregen?.url && !stopped && !controller.signal.aborted) {
        await playExternalAudioUrl(pregen.url, Number(speed) || 1, controller.signal);
        if (!stopped && !controller.signal.aborted) {
          if (activeNarrationStop === stop) activeNarrationStop = null;
          onEnd?.();
        }
        return;
      }
    }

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
        return;
      }

      const normalizedSeg = normalizeForSpeechCopy(seg.text, shortLang);
      if (!normalizedSeg) continue;

      const sentences = splitIntoSentences(normalizedSeg, 190);
      const { modelId } = parseVoiceKey(
        voice || (shortLang === "ar" ? readStoredVoicePrefs().ttsVoiceAr : readStoredVoicePrefs().ttsVoiceEn)
      );
      const check = modelId === "system" ? { ready: false, system: true } : await canUseNeuralModel(modelId);

      if (stopped || controller.signal.aborted) return;

      if (check.ready) {
        await new Promise((resolve, reject) => {
          const qp = createSentenceQueuePlayer({
            sentences,
            synthesizeSentence: async (sentenceText, idx, sig) => {
              const res = await synthesize({
                text: sentenceText,
                lang: shortLang,
                voice,
                speed,
                steps,
                pitchShiftSemitones,
                pitchRange,
                autoTashkeel,
                tashkeelOptions,
                onProgress: (p) => onProgress?.({ ...p, sentenceIndex: idx + 1, totalSentences: sentences.length }),
                signal: sig,
              });
              if (res.status !== "ok" || !res.wavBuffer) {
                throw new Error(res.reason || "Neural synthesis failed.");
              }
              return res;
            },
            onStateChange: (state) => onQueueState?.(state),
            onComplete: () => {
              if (activeQueueController === qp) activeQueueController = null;
              resolve();
            },
            onError: (err) => {
              if (activeQueueController === qp) activeQueueController = null;
              reject(err);
            },
          });
          activeQueueController = qp;
          qp.start(0);
        });
        continue;
      }

      if (check.system || allowSystemFallback) {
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

      throw new Error(check.reason || "Neural voice is not ready on this device.");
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

export function getActiveQueueControls() {
  return activeQueueController;
}

export function stopActiveNarration() {
  if (activeQueueController) {
    try {
      activeQueueController.stop();
    } catch {
      /* ignore */
    }
    activeQueueController = null;
  }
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
