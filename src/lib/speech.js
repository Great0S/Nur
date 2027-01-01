// Unified Hadith & narration speech engine backed by `src/lib/tts/`.
// Priority:
// 1) Selected on-device neural narrator (`silma-v1-int8` / `silma-v1-fp32` / `silma-v1-fp16`)
// 2) System TTS fallback (`window.speechSynthesis` on web, native Android `TextToSpeech` via Capacitor)
// Never synthesizes Quranic verses (including ayahs quoted inside hadith or tafsir).
import { startNarration, stopActiveNarration, synthesize } from "@/lib/tts";
import { hasNativeTts, nativeTtsListVoices } from "@/lib/nativeBridge";

export { synthesize };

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
    isQuran = false,
    allowSystemFallback = true,
    onProgress,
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
    isQuran,
    voiceURI,
    pitch,
    allowSystemFallback,
    onProgress,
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
