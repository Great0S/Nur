// Unified Hadith & narration speech engine backed by `src/lib/tts/`.
// Priority:
// 1) Verified pre-generated Hadith audio (when configured in manifest)
// 2) Selected on-device neural narrator (`supertonic-3-int8`, `piper-ar-clartts`, `piper-en-joe`, `tiny-voca-ar-v2.1`, optional `nabra-7m-ar`)
// 3) System TTS fallback (`window.speechSynthesis` on web, native Android `TextToSpeech` via Capacitor)
// Never synthesizes Quranic verses (including ayahs quoted inside hadith or tafsir).
import {
  getActiveQueueControls,
  startNarration,
  stopActiveNarration,
  synthesize,
} from "@/lib/tts";
import { hasNativeTts, nativeTtsListVoices } from "@/lib/nativeBridge";

export { getActiveQueueControls, synthesize };

export function listDeviceVoices() {
  if (typeof window === "undefined" || !window.speechSynthesis) return [];
  try {
    return window.speechSynthesis.getVoices() || [];
  } catch {
    return [];
  }
}

export async function listDeviceVoicesAsync() {
  if (hasNativeTts()) {
    return nativeTtsListVoices();
  }
  return listDeviceVoices();
}

export function speak(text, lang = "ar-SA", onEnd, options = {}) {
  if (typeof window === "undefined" || !text) return false;
  stopSpeaking();

  const {
    voiceURI = "",
    rate = 1,
    pitch = 1,
    voice = "",
    steps = null,
    pitchShiftSemitones = null,
    pitchRange = null,
    autoTashkeel = null,
    tashkeelOptions = null,
    isQuran = false,
    hadithMeta = null,
    allowSystemFallback = true,
    onProgress,
    onQueueState,
    onQuranPause,
    onError,
  } = options;

  let settled = false;
  const finish = () => {
    if (settled) return;
    settled = true;
    onEnd?.();
  };

  const handle = startNarration({
    text,
    lang,
    voice,
    speed: rate,
    steps,
    pitchShiftSemitones,
    pitchRange,
    autoTashkeel,
    tashkeelOptions,
    isQuran,
    hadithMeta,
    voiceURI,
    pitch,
    allowSystemFallback,
    onProgress,
    onQueueState,
    onQuranPause: (pauseInfo) => {
      settled = true;
      onQuranPause?.(pauseInfo);
    },
    onEnd: finish,
    onError: (err) => {
      onError?.(err);
    },
  });

  if (handle?.pausedForQuran) {
    return false;
  }

  if (!hasNativeTts() && !window.speechSynthesis && typeof Worker === "undefined") {
    return false;
  }

  return true;
}

export function stopSpeaking() {
  stopActiveNarration();
}
