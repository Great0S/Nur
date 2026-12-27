const PREFIX = "sakina.cache.";

export function cacheGet(key) {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function cacheSet(key, value) {
  if (typeof window === "undefined") return null;
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function cacheClear() {
  if (typeof window === "undefined") return;
  try {
    const keys = Object.keys(window.localStorage).filter((key) => key.startsWith(PREFIX));
    keys.forEach((key) => window.localStorage.removeItem(key));
  } catch {
    /* storage unavailable */
  }
}

export function cacheSize() {
  if (typeof window === "undefined") return 0;
  try {
    return Object.keys(window.localStorage)
      .filter((key) => key.startsWith(PREFIX))
      .reduce((total, key) => total + (window.localStorage.getItem(key)?.length || 0), 0);
  } catch {
    return 0;
  }
}

// Offline-first read: a stored copy answers immediately, a miss goes upstream
// and is kept for the next visit.
export async function cachedRead(key, loader) {
  const stored = cacheGet(key);
  if (stored) return stored;
  const fresh = await loader();
  cacheSet(key, fresh);
  return fresh;
}