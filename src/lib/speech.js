// Unified Hadith speech engine:
// 1) Optional open-source neural TTS endpoint (Piper / Coqui / Kokoro compatible)
// 2) Device Web Speech API voice chosen in Settings (URI, rate, pitch)
// Always falls back cleanly if a custom endpoint or voice is unavailable.

let currentAudio = null;

export function listDeviceVoices() {
  if (typeof window === "undefined" || !window.speechSynthesis) return [];
  try {
    return window.speechSynthesis.getVoices() || [];
  } catch {
    return [];
  }
}

export function speak(text, lang = "ar-SA", onEnd, options = {}) {
  if (typeof window === "undefined" || !text) return false;
  stopSpeaking();

  const {
    voiceURI = "",
    rate = 0.95,
    pitch = 1,
    endpoint = "",
    voice = "",
  } = options;

  let settled = false;
  const finish = () => {
    if (settled) return;
    settled = true;
    onEnd?.();
  };

  // Optional open-source neural TTS endpoint (POST { text, lang, voice } -> audio blob).
  if (endpoint && /^https?:\/\//i.test(endpoint.trim())) {
    const controller = new AbortController();
    fetch(endpoint.trim(), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text, lang, voice: voice || voiceURI || undefined, speed: rate }),
      signal: controller.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error(`TTS ${res.status}`);
        return res.blob();
      })
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        currentAudio = { audio, url, abort: () => controller.abort() };
        audio.onended = () => {
          URL.revokeObjectURL(url);
          currentAudio = null;
          finish();
        };
        audio.onerror = () => {
          URL.revokeObjectURL(url);
          currentAudio = null;
          speakWithBrowser(text, lang, voiceURI, rate, pitch, finish);
        };
        audio.play().catch(() => {
          URL.revokeObjectURL(url);
          currentAudio = null;
          speakWithBrowser(text, lang, voiceURI, rate, pitch, finish);
        });
      })
      .catch(() => {
        speakWithBrowser(text, lang, voiceURI, rate, pitch, finish);
      });
    currentAudio = { abort: () => controller.abort() };
    return true;
  }

  return speakWithBrowser(text, lang, voiceURI, rate, pitch, finish);
}

function speakWithBrowser(text, lang, voiceURI, rate, pitch, finish) {
  if (typeof window === "undefined" || !window.speechSynthesis) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  utterance.rate = Math.min(2, Math.max(0.5, Number(rate) || 0.95));
  utterance.pitch = Math.min(1.8, Math.max(0.5, Number(pitch) || 1));

  const voices = listDeviceVoices();
  if (voiceURI) {
    const picked = voices.find((v) => v.voiceURI === voiceURI);
    if (picked) utterance.voice = picked;
  } else if (lang.startsWith("ar")) {
    const arVoice = voices.find((v) => v.lang?.toLowerCase().startsWith("ar"));
    if (arVoice) utterance.voice = arVoice;
  }

  utterance.onend = finish;
  utterance.onerror = finish;
  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopSpeaking() {
  if (currentAudio) {
    try {
      currentAudio.abort?.();
      currentAudio.audio?.pause?.();
      if (currentAudio.url) URL.revokeObjectURL(currentAudio.url);
    } catch {
      /* ignore */
    }
    currentAudio = null;
  }
  if (typeof window !== "undefined" && window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
}
