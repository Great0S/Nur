// Unified versioned IndexedDB database for Sakina by Nurway.
// Upgrades existing `sakina.audio` v1 cleanly to v2 without losing downloaded audio blobs.

export const DB_NAME = "sakina.audio";
export const DB_VERSION = 2;

export const AUDIO_STORE = "audio";
export const MANIFEST_STORE = "downloads";
export const KV_CACHE_STORE = "kv_cache";
export const MUSHAF_PAGES_STORE = "mushaf_pages";
export const USER_RECORDS_STORE = "user_records";

let dbPromise = null;

export function hasIndexedDb() {
  return typeof window !== "undefined" && Boolean(window.indexedDB);
}

export function openSakinaDb() {
  if (!hasIndexedDb()) {
    return Promise.reject(new Error("Offline storage is not available on this device."));
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(AUDIO_STORE)) {
          db.createObjectStore(AUDIO_STORE);
        }
        if (!db.objectStoreNames.contains(MANIFEST_STORE)) {
          db.createObjectStore(MANIFEST_STORE, { keyPath: "key" });
        }
        if (!db.objectStoreNames.contains(KV_CACHE_STORE)) {
          db.createObjectStore(KV_CACHE_STORE);
        }
        if (!db.objectStoreNames.contains(MUSHAF_PAGES_STORE)) {
          db.createObjectStore(MUSHAF_PAGES_STORE);
        }
        if (!db.objectStoreNames.contains(USER_RECORDS_STORE)) {
          const store = db.createObjectStore(USER_RECORDS_STORE, { keyPath: "storageKey" });
          store.createIndex("by_entity", "entity", { unique: false });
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

export function runIdb(storeName, mode, action) {
  return openSakinaDb().then(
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

export async function idbGet(storeName, key) {
  try {
    const result = await runIdb(storeName, "readonly", (store) => store.get(key));
    return result === undefined ? null : result;
  } catch {
    return null;
  }
}

export async function idbPut(storeName, value, key) {
  try {
    await runIdb(storeName, "readwrite", (store) =>
      key !== undefined ? store.put(value, key) : store.put(value)
    );
    return true;
  } catch {
    return false;
  }
}

export async function idbDelete(storeName, key) {
  try {
    await runIdb(storeName, "readwrite", (store) => store.delete(key));
    return true;
  } catch {
    return false;
  }
}

export async function idbClear(storeName) {
  try {
    await runIdb(storeName, "readwrite", (store) => store.clear());
    return true;
  } catch {
    return false;
  }
}

export async function idbGetAll(storeName) {
  try {
    const rows = await runIdb(storeName, "readonly", (store) => store.getAll());
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

export async function idbGetByIndex(storeName, indexName, value) {
  try {
    const rows = await runIdb(storeName, "readonly", (store) =>
      store.index(indexName).getAll(value)
    );
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

export async function idbEstimateBytes(storeName) {
  try {
    const values = await idbGetAll(storeName);
    let total = 0;
    for (const item of values) {
      if (item && typeof item.size === "number") total += item.size;
      else total += JSON.stringify(item || "").length;
    }
    return total;
  } catch {
    return 0;
  }
}
