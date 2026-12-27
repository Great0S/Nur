// Recitation kept on the device: an IndexedDB blob store plus a manifest of what
// was downloaded, so a surah plays with no network at all.
const DB_NAME = "sakina.audio";
const DB_VERSION = 1;
const AUDIO_STORE = "audio";
const MANIFEST_STORE = "downloads";

let dbPromise = null;

function openDb() {
  if (typeof window === "undefined" || !window.indexedDB) {
    return Promise.reject(new Error("Offline storage is not available on this device."));
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(AUDIO_STORE)) db.createObjectStore(AUDIO_STORE);
        if (!db.objectStoreNames.contains(MANIFEST_STORE)) {
          db.createObjectStore(MANIFEST_STORE, { keyPath: "key" });
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onclose = () => {
          dbPromise = null;
        };
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };
      request.onerror = () => {
        // Do not cache the failure forever: a later attempt may succeed.
        dbPromise = null;
        reject(request.error || new Error("Offline storage could not be opened."));
      };
      request.onblocked = () => {
        dbPromise = null;
        reject(new Error("Offline storage is busy in another tab."));
      };
    });
  }
  return dbPromise;
}

function run(storeName, mode, action) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        let transaction;
        try {
          transaction = db.transaction(storeName, mode);
        } catch (error) {
          reject(error);
          return;
        }
        const request = action(transaction.objectStore(storeName));
        transaction.oncomplete = () => resolve(request ? request.result : null);
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
      })
  );
}

export const downloadKey = (reciter, surahId) => `${reciter}:${surahId}`;

export async function listDownloads() {
  const rows = await run(MANIFEST_STORE, "readonly", (store) => store.getAll()).catch(() => []);
  return (rows || []).sort((a, b) => b.savedAt - a.savedAt);
}

export async function getDownload(reciter, surahId) {
  return run(MANIFEST_STORE, "readonly", (store) => store.get(downloadKey(reciter, surahId))).catch(
    () => null
  );
}

async function hasAudio(url) {
  const key = await run(AUDIO_STORE, "readonly", (store) => store.getKey(url));
  return Boolean(key);
}

const playableUrls = new Map();
const pendingLookups = new Map();
const MAX_PLAYABLE_URLS = 20;

// Storage is never allowed to hold up the recitation: an answer that takes longer
// than this is treated as "not downloaded" and the verse streams instead.
const LOOKUP_TIMEOUT = 500;

function rememberPlayableUrl(url, objectUrl) {
  if (playableUrls.has(url)) {
    playableUrls.delete(url);
  }
  playableUrls.set(url, objectUrl);
  while (playableUrls.size > MAX_PLAYABLE_URLS) {
    const oldestKey = playableUrls.keys().next().value;
    if (oldestKey === undefined || oldestKey === url) break;
    const oldObjectUrl = playableUrls.get(oldestKey);
    playableUrls.delete(oldestKey);
    if (oldObjectUrl) URL.revokeObjectURL(oldObjectUrl);
  }
}

function withTimeout(promise, ms) {
  let timer;
  return Promise.race([
    promise,
    new Promise((resolve) => {
      timer = setTimeout(() => resolve(null), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

// The local copy if it is already known — answered without waiting on anything.
export function peekPlayableUrl(url) {
  if (!url || !playableUrls.has(url)) return "";
  const hit = playableUrls.get(url);
  // Refresh LRU recency.
  playableUrls.delete(url);
  playableUrls.set(url, hit);
  return hit;
}

// A downloaded ayah answers with a local blob, anything else with its own url, so
// the player never needs to know whether the device is online.
export async function resolvePlayableUrl(url) {
  if (!url || typeof window === "undefined") return url;
  if (playableUrls.has(url)) return peekPlayableUrl(url);
  if (pendingLookups.has(url)) return pendingLookups.get(url);
  const lookup = (async () => {
    try {
      const blob = await withTimeout(
        run(AUDIO_STORE, "readonly", (store) => store.get(url)).catch(() => null),
        LOOKUP_TIMEOUT
      );
      if (!blob) return url;
      const objectUrl = URL.createObjectURL(blob);
      rememberPlayableUrl(url, objectUrl);
      return objectUrl;
    } catch {
      return url;
    } finally {
      pendingLookups.delete(url);
    }
  })();
  pendingLookups.set(url, lookup);
  return lookup;
}

function forgetPlayableUrl(url) {
  const objectUrl = playableUrls.get(url);
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  playableUrls.delete(url);
}

export async function downloadSurah({ reciter, surahId, title, urls, onProgress, signal }) {
  const key = downloadKey(reciter, surahId);
  const saved = [];
  const fetchedThisRun = [];
  let bytes = 0;
  let done = 0;
  let firstError = null;
  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", onExternalAbort, { once: true });
  }
  const pending = [...urls];

  // Four ayahs at a time: a long surah finishes in seconds instead of minutes.
  const worker = async () => {
    while (pending.length && !controller.signal.aborted) {
      const url = pending.shift();
      try {
        const existing = await run(AUDIO_STORE, "readonly", (store) => store.get(url)).catch(() => null);
        if (controller.signal.aborted) return;
        if (existing) {
          bytes += existing.size || 0;
        } else {
          const response = await fetch(url, { signal: controller.signal });
          if (!response.ok) throw new Error(`Source responded ${response.status}`);
          const contentType = response.headers.get("content-type") || "";
          if (contentType && !contentType.includes("audio") && !contentType.includes("octet-stream")) {
            throw new Error("Invalid audio response");
          }
          const blob = await response.blob();
          if (!blob || blob.size === 0) throw new Error("Empty audio file");
          if (controller.signal.aborted) return;
          await run(AUDIO_STORE, "readwrite", (store) => store.put(blob, url));
          fetchedThisRun.push(url);
          bytes += blob.size;
        }
        saved.push(url);
        done += 1;
        onProgress?.({ done, total: urls.length, bytes });
      } catch (error) {
        if (!firstError) firstError = error;
        controller.abort();
        return;
      }
    }
  };

  try {
    await Promise.allSettled(Array.from({ length: Math.min(4, urls.length) }, worker));
    if (firstError || controller.signal.aborted) {
      // All workers have now settled, so rollback cannot race with late writes.
      const db = await openDb().catch(() => null);
      if (db && fetchedThisRun.length) {
        await new Promise((resolve) => {
          const tx = db.transaction(AUDIO_STORE, "readwrite");
          const store = tx.objectStore(AUDIO_STORE);
          for (const url of fetchedThisRun) {
            forgetPlayableUrl(url);
            store.delete(url);
          }
          tx.oncomplete = resolve;
          tx.onerror = resolve;
          tx.onabort = resolve;
        });
      }
      throw firstError || new DOMException("Download cancelled", "AbortError");
    }
  } finally {
    if (signal) signal.removeEventListener("abort", onExternalAbort);
  }

  const previous = await getDownload(reciter, surahId);
  const meta = {
    key,
    reciter,
    surahId,
    title,
    urls: saved,
    count: saved.length,
    bytes: bytes || previous?.bytes || 0,
    savedAt: Date.now(),
  };
  await run(MANIFEST_STORE, "readwrite", (store) => store.put(meta));
  return meta;
}

export async function removeDownload(meta) {
  if (!meta) return;
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction([AUDIO_STORE, MANIFEST_STORE], "readwrite");
    const audioStore = tx.objectStore(AUDIO_STORE);
    const manifestStore = tx.objectStore(MANIFEST_STORE);
    for (const url of meta.urls || []) {
      forgetPlayableUrl(url);
      audioStore.delete(url);
    }
    manifestStore.delete(meta.key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function keepStoragePersistent() {
  try {
    await window.navigator.storage?.persist?.();
  } catch {
    /* the browser may decline; downloads still work for this session */
  }
}