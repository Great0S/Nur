// Pure audio player math helpers for volume, speed, fade curves, and formatting.
// Kept free of browser APIs so they can be verified cleanly with node:test.

export const MIN_SPEED = 0.5;
export const MAX_SPEED = 2;
export const MIN_FADE_MS = 0;
export const MAX_FADE_MS = 2000;

export function clampVolume(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 1;
  return Math.min(1, Math.max(0, numeric));
}

export function clampSpeed(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 1;
  return Math.min(MAX_SPEED, Math.max(MIN_SPEED, numeric));
}

export function clampFadeMs(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 0;
  return Math.round(Math.min(MAX_FADE_MS, Math.max(MIN_FADE_MS, numeric)));
}

export function fadeVolumeAt(elapsedMs, durationMs, targetVolume) {
  const target = clampVolume(targetVolume);
  const duration = clampFadeMs(durationMs);
  if (duration <= 0) return target;
  const elapsed = Math.max(0, Number(elapsedMs) || 0);
  const progress = Math.min(1, elapsed / duration);
  return progress * target;
}

export function formatTimeSeconds(seconds) {
  if (!Number.isFinite(seconds)) return "0:00";
  const value = Math.max(0, Math.floor(seconds));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
}

export function isValidTtsEndpoint(url) {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
