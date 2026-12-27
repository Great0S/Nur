// Recitation kept on the device: an IndexedDB blob store plus a manifest of what
// was downloaded, so a surah plays with no network at all.
const DB_NAME = "sakina.audio";
const DB_VERSION = 1;
const AUDIO_STORE = "audio";
const MANIFEST_STORE = "downloads";

let dbPromise = null;

function openDb() {
  if (typeof window === "undefined" || !window.indexedDB) return Promise.resolve(null);
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(AUDIO_STORE)) db.createObjectStore(AUDIO_STORE);
        if (!db.objectStoreNames.contains(MANIFEST_STORE)) {
          db.createObjectStore(MANIFEST_STORE, { keyPath: "key" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    });
  }
  return dbPromise;
}

function run(storeName, mode, action) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        if (!db) {
          resolve(null);
          return;
        }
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
  const rows = await run(MANIFEST_STORE, "readonly", (store) => store.getAll());
  return (rows || []).sort((a, b) => b.savedAt - a.savedAt);
}

export async function getDownload(reciter, surahId) {
  return run(MANIFEST_STORE, "readonly", (store) => store.get(downloadKey(reciter, surahId)));
}

async function hasAudio(url) {
  const key = await run(AUDIO_STORE, "readonly", (store) => store.getKey(url));
  return Boolean(key);
}

const playableUrls = new Map();
const pendingLookups = new Map();

// Storage is never allowed to hold up the recitation: an answer that takes longer
// than this is treated as "not downloaded" and the verse streams instead.
const LOOKUP_TIMEOUT = 500;

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((resolve) => setTimeout(() => resolve(null), ms)),
  ]);
}

// The local copy if it is already known — answered without waiting on anything.
export function peekPlayableUrl(url) {
  return (url && playableUrls.get(url)) || "";
}

// A downloaded ayah answers with a local blob, anything else with its own url, so
// the player never needs to know whether the device is online.
export async function resolvePlayableUrl(url) {
  if (!url || typeof window === "undefined") return url;
  if (playableUrls.has(url)) return playableUrls.get(url);
  if (pendingLookups.has(url)) return pendingLookups.get(url);
  const lookup = (async () => {
    try {
      const blob = await withTimeout(
        run(AUDIO_STORE, "readonly", (store) => store.get(url)).catch(() => null),
        LOOKUP_TIMEOUT
      );
      if (!blob) return url;
      const objectUrl = URL.createObjectURL(blob);
      playableUrls.set(url, objectUrl);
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

export async function downloadSurah({ reciter, surahId, title, urls, onProgress }) {
  const key = downloadKey(reciter, surahId);
  const saved = [];
  let bytes = 0;
  let done = 0;
  const pending = [...urls];

  // Four ayahs at a time: a long surah finishes in seconds instead of minutes.
  const worker = async () => {
    while (pending.length) {
      const url = pending.shift();
      if (!(await hasAudio(url))) {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Source responded ${response.status}`);
        const blob = await response.blob();
        await run(AUDIO_STORE, "readwrite", (store) => store.put(blob, url));
        bytes += blob.size;
      }
      saved.push(url);
      done += 1;
      onProgress?.({ done, total: urls.length, bytes });
    }
  };

  await Promise.all(Array.from({ length: Math.min(4, urls.length) }, worker));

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
  for (const url of meta.urls || []) {
    forgetPlayableUrl(url);
    await run(AUDIO_STORE, "readwrite", (store) => store.delete(url));
  }
  await run(MANIFEST_STORE, "readwrite", (store) => store.delete(meta.key));
}

export async function keepStoragePersistent() {
  try {
    await window.navigator.storage?.persist?.();
  } catch {
    /* the browser may decline; downloads still work for this session */
  }
}