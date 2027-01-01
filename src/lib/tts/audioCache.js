// Separate on-device IndexedDB audio cache for synthesized TTS clips.
// Completely isolated from `sakina.audio` (Quran reciters) and from model weights.
import { fastHashHex } from "./normalize.js";

export const TTS_AUDIO_DB_NAME = "sakina.tts.audio";
export const TTS_AUDIO_DB_VERSION = 1;
const CLIPS_STORE = "clips";
const DEFAULT_MAX_CACHE_BYTES = 120 * 1024 * 1024;

let dbPromise = null;

function hasIdb() {
  return typeof window !== "undefined" && Boolean(window.indexedDB);
}

function openAudioCacheDb() {
  if (!hasIdb()) {
    return Promise.reject(new Error("IndexedDB is unavailable."));
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = window.indexedDB.open(TTS_AUDIO_DB_NAME, TTS_AUDIO_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(CLIPS_STORE)) {
          const store = db.createObjectStore(CLIPS_STORE, { keyPath: "cacheKey" });
          store.createIndex("by_lastUsedAt", "lastUsedAt", { unique: false });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onclose = () => {
          dbPromise = null;
        };
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        dbPromise = null;
        reject(req.error || new Error("Could not open TTS audio cache."));
      };
    });
  }
  return dbPromise;
}

/**
 * Cache key includes:
 * - modelId & modelVersion
 * - voice
 * - lang
 * - normalizedText (hash)
 * - preprocessingVersion
 * - speed ONLY when speed alters the generated waveform (`speedBakedIntoAudio`)
 */
export function buildAudioCacheKey({
  modelId,
  modelVersion,
  voice,
  lang,
  normalizedText,
  preprocessingVersion,
  speed = 1,
  speedBakedIntoAudio = false,
  steps = null,
  pitchShiftSemitones = null,
  pitchRange = null,
  diacritizationMeta = false,
  diacritizedByLibtashkeel = false,
}) {
  const shortLang = String(lang || "ar").toLowerCase().startsWith("ar") ? "ar" : "en";
  const parts = [
    `m=${modelId || "unknown"}`,
    `mv=${modelVersion || "0"}`,
    `v=${voice || modelId || "default"}`,
    `l=${shortLang}`,
    `pv=${preprocessingVersion || "1.0.0"}`,
    `th=${fastHashHex(normalizedText || "")}`,
  ];
  const meta = diacritizationMeta !== false ? diacritizationMeta : diacritizedByLibtashkeel;
  if (meta) {
    if (typeof meta === "object" && meta !== null) {
      const engine = meta.engine || "libtashkeel";
      const optsStr = Object.entries(meta)
        .filter(([k]) => k !== "engine")
        .map(([k, v]) => `${k}=${String(v)}`)
        .join("_");
      parts.push(`diac=${engine}_${optsStr}`);
    } else {
      parts.push("diac=libtashkeel");
    }
  }
  if (typeof steps === "number" && Number.isFinite(steps) && steps > 0) {
    parts.push(`st=${Math.round(steps)}`);
  }
  if (typeof pitchShiftSemitones === "number" && Number.isFinite(pitchShiftSemitones) && pitchShiftSemitones !== 0) {
    parts.push(`ps=${pitchShiftSemitones.toFixed(1)}`);
  }
  if (typeof pitchRange === "number" && Number.isFinite(pitchRange) && Math.abs(pitchRange - 1) > 0.001) {
    parts.push(`pr=${pitchRange.toFixed(2)}`);
  }
  if (speedBakedIntoAudio) {
    parts.push(`spd=${Number(speed || 1).toFixed(2)}`);
  }
  return parts.join("|");
}

export async function getCachedAudioClip(cacheKey) {
  if (!hasIdb() || !cacheKey) return null;
  try {
    const db = await openAudioCacheDb();
    const record = await new Promise((resolve, reject) => {
      const tx = db.transaction(CLIPS_STORE, "readwrite");
      const store = tx.objectStore(CLIPS_STORE);
      const getReq = store.get(cacheKey);
      let found = null;
      getReq.onsuccess = () => {
        found = getReq.result || null;
        if (found) {
          store.put({ ...found, lastUsedAt: Date.now() });
        }
      };
      tx.oncomplete = () => resolve(found);
      tx.onerror = () => reject(tx.error);
    });
    return record;
  } catch {
    return null;
  }
}

export async function putCachedAudioClip(cacheKey, payload) {
  if (!hasIdb() || !cacheKey || !payload?.wavBuffer) return false;
  try {
    const db = await openAudioCacheDb();
    const bytes = payload.wavBuffer.byteLength || 0;
    const now = Date.now();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(CLIPS_STORE, "readwrite");
      const store = tx.objectStore(CLIPS_STORE);
      store.put({
        cacheKey,
        wavBuffer: payload.wavBuffer,
        bytes,
        sampleRate: payload.sampleRate || 24000,
        durationMs: payload.durationMs || 0,
        synthTimeMs: payload.synthTimeMs || 0,
        modelId: payload.modelId || "",
        voice: payload.voice || "",
        lang: payload.lang || "ar",
        createdAt: now,
        lastUsedAt: now,
      });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    await evictAudioCacheIfNeeded(DEFAULT_MAX_CACHE_BYTES);
    return true;
  } catch {
    return false;
  }
}

export async function evictAudioCacheIfNeeded(maxBytes = DEFAULT_MAX_CACHE_BYTES) {
  if (!hasIdb()) return;
  try {
    const db = await openAudioCacheDb();
    const rows = await new Promise((resolve, reject) => {
      const tx = db.transaction(CLIPS_STORE, "readonly");
      const req = tx.objectStore(CLIPS_STORE).index("by_lastUsedAt").getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
    let total = rows.reduce((acc, row) => acc + (Number(row.bytes) || 0), 0);
    if (total <= maxBytes) return;
    await new Promise((resolve) => {
      const tx = db.transaction(CLIPS_STORE, "readwrite");
      const store = tx.objectStore(CLIPS_STORE);
      for (const row of rows) {
        if (total <= maxBytes) break;
        store.delete(row.cacheKey);
        total -= Number(row.bytes) || 0;
      }
      tx.oncomplete = resolve;
      tx.onerror = resolve;
    });
  } catch {
    /* ignore */
  }
}

export async function clearModelAudioCache(modelId) {
  if (!hasIdb() || !modelId) return 0;
  try {
    const db = await openAudioCacheDb();
    const rows = await new Promise((resolve, reject) => {
      const tx = db.transaction(CLIPS_STORE, "readonly");
      const req = tx.objectStore(CLIPS_STORE).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
    const targets = rows.filter((row) => row.modelId === modelId || String(row.cacheKey || "").startsWith(`m=${modelId}|`));
    if (!targets.length) return 0;
    await new Promise((resolve) => {
      const tx = db.transaction(CLIPS_STORE, "readwrite");
      const store = tx.objectStore(CLIPS_STORE);
      for (const row of targets) store.delete(row.cacheKey);
      tx.oncomplete = resolve;
      tx.onerror = resolve;
    });
    return targets.length;
  } catch {
    return 0;
  }
}

export async function clearAudioCache() {
  if (!hasIdb()) return false;
  try {
    const db = await openAudioCacheDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(CLIPS_STORE, "readwrite");
      tx.objectStore(CLIPS_STORE).clear();
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    return true;
  } catch {
    return false;
  }
}

export async function getAudioCacheStats() {
  if (!hasIdb()) return { count: 0, bytes: 0 };
  try {
    const db = await openAudioCacheDb();
    const rows = await new Promise((resolve, reject) => {
      const tx = db.transaction(CLIPS_STORE, "readonly");
      const req = tx.objectStore(CLIPS_STORE).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
    return {
      count: rows.length,
      bytes: rows.reduce((acc, row) => acc + (Number(row.bytes) || 0), 0),
    };
  } catch {
    return { count: 0, bytes: 0 };
  }
}
