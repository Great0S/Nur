// System voice fallback:
// - Android Capacitor WebView: uses native android.speech.tts.TextToSpeech plugin via SakinaNative.tts
// - Web browsers: uses window.speechSynthesis, preferring Arabic/English male voices where available
import { hasNativeTts, nativeTtsListVoices, nativeTtsSpeak, nativeTtsStop } from "../nativeBridge.js";

const MALE_VOICE_HINT_RE = /\b(male|man|tariq|maged|naayf|omar|fahad|hamed|basil|ahmed|daniel|george|alex|david|mark|aaron|guy|andrew|ryan|brian)\b/i;

export async function listSystemVoices() {
  if (hasNativeTts()) {
    const nativeVoices = await nativeTtsListVoices();
    return nativeVoices.map((v) => ({
      voiceURI: v.name || v.voiceURI || "",
      name: v.name || "Android TTS",
      lang: v.locale || v.lang || "",
      native: true,
    }));
  }
  if (typeof window === "undefined" || !window.speechSynthesis) return [];
  try {
    return (window.speechSynthesis.getVoices() || []).map((v) => ({
      voiceURI: v.voiceURI,
      name: v.name,
      lang: v.lang,
      native: false,
    }));
  } catch {
    return [];
  }
}

export function pickPreferredSystemVoice(voices, lang = "ar", preferredUri = "") {
  if (!voices.length) return null;
  if (preferredUri) {
    const exact = voices.find((v) => v.voiceURI === preferredUri);
    if (exact) return exact;
  }
  const shortLang = String(lang).toLowerCase().startsWith("ar") ? "ar" : "en";
  const matching = voices.filter((v) => String(v.lang || "").toLowerCase().startsWith(shortLang));
  if (!matching.length) return null;
  const maleMatch = matching.find((v) => MALE_VOICE_HINT_RE.test(String(v.name || "")));
  return maleMatch || matching[0];
}

export function speakWithSystemFallback({
  text,
  lang = "ar-SA",
  rate = 1,
  pitch = 1,
  voiceURI = "",
  onEnd,
  onError,
}) {
  if (typeof window === "undefined" || !text) return false;

  if (hasNativeTts()) {
    nativeTtsSpeak({
      text,
      lang: String(lang).toLowerCase().startsWith("ar") ? "ar-SA" : "en-US",
      rate: Math.min(2, Math.max(0.5, Number(rate) || 1)),
      pitch: Math.min(1.5, Math.max(0.5, Number(pitch) || 1)),
      voice: voiceURI,
    })
      .then(() => onEnd?.())
      .catch((err) => onError?.(err));
    return true;
  }

  if (!window.speechSynthesis) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const shortLang = String(lang).toLowerCase().startsWith("ar") ? "ar" : "en";
  utterance.lang = shortLang === "ar" ? "ar-SA" : "en-US";
  utterance.rate = Math.min(2, Math.max(0.5, Number(rate) || 1));
  utterance.pitch = Math.min(1.8, Math.max(0.5, Number(pitch) || 1));

  const voices = window.speechSynthesis.getVoices() || [];
  const chosen = pickPreferredSystemVoice(voices, shortLang, voiceURI);
  if (chosen) utterance.voice = chosen;

  let finished = false;
  const done = () => {
    if (finished) return;
    finished = true;
    onEnd?.();
  };
  utterance.onend = done;
  utterance.onerror = (ev) => {
    if (finished) return;
    finished = true;
    onError?.(ev);
    onEnd?.();
  };
  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopSystemFallback() {
  if (hasNativeTts()) {
    nativeTtsStop();
  }
  if (typeof window !== "undefined" && window.speechSynthesis) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      /* ignore */
    }
  }
}
