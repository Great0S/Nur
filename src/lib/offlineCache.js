// Offline-first text/data cache backed by IndexedDB (`kv_cache` store) so bulk
// Quran, Hadith, and Tafsir downloads never exceed localStorage's ~5 MiB quota.
// Falls back safely to legacy localStorage reads if IndexedDB is unavailable.
import {
  KV_CACHE_STORE,
  hasIndexedDb,
  idbClear,
  idbEstimateBytes,
  idbGet,
  idbPut,
} from "@/lib/idb";

const PREFIX = "sakina.cache.";

function lsGet(key) {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function lsRemove(key) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PREFIX + key);
  } catch {
    /* ignore */
  }
}

function lsSize() {
  if (typeof window === "undefined") return 0;
  try {
    return Object.keys(window.localStorage)
      .filter((key) => key.startsWith(PREFIX))
      .reduce((total, key) => total + (window.localStorage.getItem(key)?.length || 0), 0);
  } catch {
    return 0;
  }
}

// Synchronous helpers kept for compatibility with lightweight reads.
export function cacheGet(key) {
  return lsGet(key);
}

export function cacheSet(key, value) {
  if (hasIndexedDb()) {
    idbPut(KV_CACHE_STORE, value, key).catch(() => {});
    return true;
  }
  if (typeof window === "undefined") return null;
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export async function cacheGetAsync(key) {
  if (hasIndexedDb()) {
    const hit = await idbGet(KV_CACHE_STORE, key);
    if (hit !== null) return hit;
    // One-time read-through migration from legacy localStorage entries.
    const legacy = lsGet(key);
    if (legacy !== null) {
      await idbPut(KV_CACHE_STORE, legacy, key);
      lsRemove(key);
      return legacy;
    }
    return null;
  }
  return lsGet(key);
}

export async function cacheSetAsync(key, value) {
  if (hasIndexedDb()) {
    const ok = await idbPut(KV_CACHE_STORE, value, key);
    if (ok) {
      lsRemove(key);
      return true;
    }
  }
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function cacheClear() {
  if (hasIndexedDb()) {
    idbClear(KV_CACHE_STORE).catch(() => {});
  }
  if (typeof window === "undefined") return;
  try {
    const keys = Object.keys(window.localStorage).filter((key) => key.startsWith(PREFIX));
    keys.forEach((key) => window.localStorage.removeItem(key));
  } catch {
    /* storage unavailable */
  }
}

export async function cacheClearAsync() {
  if (hasIndexedDb()) {
    await idbClear(KV_CACHE_STORE);
  }
  if (typeof window === "undefined") return;
  try {
    const keys = Object.keys(window.localStorage).filter((key) => key.startsWith(PREFIX));
    keys.forEach((key) => window.localStorage.removeItem(key));
  } catch {
    /* storage unavailable */
  }
}

export function cacheSize() {
  return lsSize();
}

export async function cacheSizeAsync() {
  const idbBytes = hasIndexedDb() ? await idbEstimateBytes(KV_CACHE_STORE) : 0;
  return idbBytes + lsSize();
}

// Offline-first read: IndexedDB answers immediately, a miss migrates any legacy
// localStorage entry or loads upstream and caches cleanly in IndexedDB.
export async function cachedRead(key, loader) {
  const stored = await cacheGetAsync(key);
  if (stored) return stored;
  const fresh = await loader();
  await cacheSetAsync(key, fresh);
  return fresh;
}