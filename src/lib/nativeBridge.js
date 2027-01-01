// Platform-agnostic bridge for native Android/iOS shells (e.g. Capacitor).
// Falls back cleanly to standard Web APIs when running in a browser, keeping
// Sakina free of external platform SDK imports in the web bundle.

function getNative() {
  if (typeof window === "undefined") return null;
  return window.SakinaNative || null;
}

function hapticsAllowed() {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem("sakina.prefs");
    if (!raw) return true;
    const parsed = JSON.parse(raw);
    return parsed?.hapticsEnabled !== false;
  } catch {
    return true;
  }
}

export function hapticTick(kind = "light") {
  if (!hapticsAllowed()) return;
  const native = getNative();
  if (native?.haptic) {
    try {
      native.haptic(kind);
      return;
    } catch {
      /* fallback to web vibration */
    }
  }
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(kind === "success" ? [10, 30, 14] : kind === "medium" ? 14 : 8);
  }
}

export async function nativeShare({ title, text, url }) {
  const native = getNative();
  if (native?.share) {
    try {
      await native.share({ title, text, url });
      return true;
    } catch {
      return false;
    }
  }
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ title, text, url });
      return true;
    } catch {
      return false;
    }
  }
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText && text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export function setSystemBarColor(hex, darkText = false) {
  if (typeof document === "undefined") return;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta && hex) meta.setAttribute("content", hex);
  const native = getNative();
  if (native?.setStatusBar) {
    try {
      native.setStatusBar({ color: hex, style: darkText ? "dark" : "light" });
    } catch {
      /* ignore unavailable bridge */
    }
  }
}

export async function checkExactAlarmPermission() {
  const native = getNative();
  if (native?.checkExactAlarmPermission) {
    try {
      return await native.checkExactAlarmPermission();
    } catch {
      return { granted: false, supported: false };
    }
  }
  if (typeof Notification !== "undefined") {
    return { granted: Notification.permission === "granted", supported: false };
  }
  return { granted: false, supported: false };
}

export async function schedulePrayerAlerts(payload) {
  const native = getNative();
  if (native?.schedulePrayerAlerts) {
    try {
      return await native.schedulePrayerAlerts(payload);
    } catch {
      return { scheduled: 0, native: true };
    }
  }
  return { scheduled: 0, native: false };
}

export function hasNativeTts() {
  const native = getNative();
  return Boolean(native?.tts && typeof native.tts.speak === "function");
}

export async function nativeTtsListVoices() {
  const native = getNative();
  if (!native?.tts?.listVoices) return [];
  try {
    const res = await native.tts.listVoices();
    return Array.isArray(res?.voices) ? res.voices : Array.isArray(res) ? res : [];
  } catch {
    return [];
  }
}

export async function nativeTtsSpeak({ text, lang = "ar-SA", rate = 1, pitch = 1, voice = "" }) {
  const native = getNative();
  if (!native?.tts?.speak) {
    throw new Error("Native Android TTS plugin is not available.");
  }
  return native.tts.speak({ text, lang, rate, pitch, voice });
}

export async function nativeTtsStop() {
  const native = getNative();
  if (!native?.tts?.stop) return;
  try {
    await native.tts.stop();
  } catch {
    /* ignore */
  }
}

