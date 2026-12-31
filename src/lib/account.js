// Instant device-local records store for Sakina by Nurway.
// Zero login wall: bookmarks, notes, reading progress, and tasbeeh logs save
// immediately to IndexedDB (with one-time migration from legacy localStorage keys)
// and remain exportable/restorable via versioned JSON backups.
import {
  KV_CACHE_STORE,
  MANIFEST_STORE,
  MUSHAF_PAGES_STORE,
  USER_RECORDS_STORE,
  hasIndexedDb,
  idbClear,
  idbDelete,
  idbEstimateBytes,
  idbGetAll,
  idbGetByIndex,
  idbPut,
  runIdb,
} from "@/lib/idb";
import {
  ENTITY_NAMES,
  buildBackupEnvelope,
  flattenLegacyEntities,
  matchesQuery,
  normalizeEntityRow,
  parseBackupEnvelope,
  sortRecords,
} from "@/lib/storageSchema";

const ENTITIES_KEY = "sakina.entities";
const MIGRATED_KEY = "sakina.idb.migrated.v2";
const PREFS_KEY = "sakina.prefs";
const THEME_KEY = "sakina.theme";

const LOCAL_PROFILE = {
  id: "local-device",
  email: "",
  full_name: "Local Reader",
  role: "user",
  isLocal: true,
};

const isBrowser = () => typeof window !== "undefined";

function readLegacyJson(key, fallback) {
  if (!isBrowser()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLegacyJson(key, value) {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
}

function storageKeyFor(entity, id) {
  return `${entity}:${id}`;
}

let migrationPromise = null;

export async function ensureLocalMigration() {
  if (!isBrowser()) return;
  if (!hasIndexedDb()) return;
  if (migrationPromise) return migrationPromise;

  migrationPromise = (async () => {
    try {
      if (window.localStorage.getItem(MIGRATED_KEY) === "1") return;
      const legacyMap = readLegacyJson(ENTITIES_KEY, null);
      const rows = flattenLegacyEntities(legacyMap);
      if (rows.length) {
        await runIdb(USER_RECORDS_STORE, "readwrite", (store) => {
          for (const row of rows) {
            store.put({ ...row, storageKey: storageKeyFor(row.entity, row.id) });
          }
          return null;
        });
      }
      window.localStorage.setItem(MIGRATED_KEY, "1");
    } catch {
      /* keep legacy data intact if IndexedDB is blocked */
    }
  })();

  return migrationPromise;
}

async function listEntityRows(name) {
  if (!isBrowser()) return [];
  await ensureLocalMigration();
  if (hasIndexedDb()) {
    const rows = await idbGetByIndex(USER_RECORDS_STORE, "by_entity", name);
    if (rows.length > 0) return rows;
    // Also check if migration fell back because IndexedDB failed during write.
    const legacy = readLegacyJson(ENTITIES_KEY, {})[name];
    if (Array.isArray(legacy) && legacy.length > 0) {
      return legacy
        .map((row, idx) => normalizeEntityRow(name, row, `legacy-${name}-${idx}`))
        .filter(Boolean);
    }
    return [];
  }
  const legacy = readLegacyJson(ENTITIES_KEY, {})[name] || [];
  return legacy
    .map((row, idx) => normalizeEntityRow(name, row, `local-${name}-${idx}`))
    .filter(Boolean);
}

function saveLegacyEntityRows(name, nextRows) {
  const all = readLegacyJson(ENTITIES_KEY, {});
  all[name] = nextRows;
  writeLegacyJson(ENTITIES_KEY, all);
}

let entityMutex = Promise.resolve();
function withEntityLock(fn) {
  const run = () => fn();
  const next = entityMutex.then(run, run);
  entityMutex = next.catch(() => {});
  return next;
}

function entityApi(name) {
  return {
    async list({ sort, limit } = {}) {
      let rows = sortRecords(await listEntityRows(name), sort);
      if (limit) rows = rows.slice(0, limit);
      return rows;
    },
    async filter(query = {}, options = {}) {
      const all = await listEntityRows(name);
      let rows = all.filter((row) => matchesQuery(row, query));
      rows = sortRecords(rows, options.sort);
      if (options.limit) rows = rows.slice(0, options.limit);
      return rows;
    },
    create(data) {
      return withEntityLock(async () => {
        await ensureLocalMigration();
        const now = new Date().toISOString();
        const id =
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : `${name.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const row = {
          ...data,
          id,
          entity: name,
          created_by_id: LOCAL_PROFILE.id,
          created_date: now,
          updated_date: now,
          storageKey: storageKeyFor(name, id),
        };
        if (hasIndexedDb()) {
          const ok = await idbPut(USER_RECORDS_STORE, row);
          if (ok) return row;
        }
        const current = await listEntityRows(name);
        saveLegacyEntityRows(name, [...current, row]);
        return row;
      });
    },
    update(id, data) {
      return withEntityLock(async () => {
        await ensureLocalMigration();
        const rows = await listEntityRows(name);
        const current = rows.find((row) => row.id === id);
        if (!current) throw Object.assign(new Error("Record not found."), { status: 404 });
        const {
          id: _id,
          entity: _entity,
          storageKey: _sk,
          created_by_id: _owner,
          created_date: _created,
          ...patch
        } = data || {};
        const next = {
          ...current,
          ...patch,
          id,
          entity: name,
          created_by_id: LOCAL_PROFILE.id,
          updated_date: new Date().toISOString(),
          storageKey: storageKeyFor(name, id),
        };
        if (hasIndexedDb()) {
          const ok = await idbPut(USER_RECORDS_STORE, next);
          if (ok) return next;
        }
        saveLegacyEntityRows(
          name,
          rows.map((row) => (row.id === id ? next : row))
        );
        return next;
      });
    },
    delete(id) {
      return withEntityLock(async () => {
        await ensureLocalMigration();
        if (hasIndexedDb()) {
          const ok = await idbDelete(USER_RECORDS_STORE, storageKeyFor(name, id));
          if (ok) return { id };
        }
        const rows = await listEntityRows(name);
        saveLegacyEntityRows(
          name,
          rows.filter((row) => row.id !== id)
        );
        return { id };
      });
    },
    deleteMany(query = {}) {
      return withEntityLock(async () => {
        await ensureLocalMigration();
        const rows = await listEntityRows(name);
        const toDelete = rows.filter((row) => matchesQuery(row, query));
        const keep = rows.filter((row) => !matchesQuery(row, query));
        if (hasIndexedDb()) {
          await runIdb(USER_RECORDS_STORE, "readwrite", (store) => {
            for (const row of toDelete) {
              store.delete(storageKeyFor(name, row.id));
            }
            return null;
          });
          return { deleted: toDelete.length };
        }
        saveLegacyEntityRows(name, keep);
        return { deleted: toDelete.length };
      });
    },
  };
}

export async function exportLocalBackup() {
  const entities = {};
  for (const name of ENTITY_NAMES) {
    entities[name] = await listEntityRows(name);
  }
  const prefs = readLegacyJson(PREFS_KEY, null);
  const theme = isBrowser() ? window.localStorage.getItem(THEME_KEY) : null;
  return buildBackupEnvelope({ entities, prefs, theme });
}

export async function importLocalBackup(rawInput, { replace = false } = {}) {
  const parsed = parseBackupEnvelope(rawInput);
  if (!parsed.ok) return parsed;
  const { entities, prefs, theme, totalRecords } = parsed.data;

  await ensureLocalMigration();
  await withEntityLock(async () => {
    if (hasIndexedDb()) {
      if (replace) await idbClear(USER_RECORDS_STORE);
      await runIdb(USER_RECORDS_STORE, "readwrite", (store) => {
        for (const name of ENTITY_NAMES) {
          for (const row of entities[name] || []) {
            store.put({
              ...row,
              entity: name,
              created_by_id: LOCAL_PROFILE.id,
              storageKey: storageKeyFor(name, row.id),
            });
          }
        }
        return null;
      });
    } else {
      const current = replace ? {} : readLegacyJson(ENTITIES_KEY, {});
      for (const name of ENTITY_NAMES) {
        const map = new Map((current[name] || []).map((row) => [row.id, row]));
        for (const row of entities[name] || []) {
          map.set(row.id, { ...row, created_by_id: LOCAL_PROFILE.id });
        }
        current[name] = Array.from(map.values());
      }
      writeLegacyJson(ENTITIES_KEY, current);
    }
  });

  if (prefs && isBrowser()) {
    const existing = readLegacyJson(PREFS_KEY, {});
    writeLegacyJson(PREFS_KEY, { ...existing, ...prefs });
  }
  if (theme && isBrowser()) {
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* ignore */
    }
  }

  return { ok: true, totalRecords, theme, hasPrefs: Boolean(prefs) };
}

export async function clearAllLocalData() {
  if (!isBrowser()) return;
  if (hasIndexedDb()) {
    await idbClear(USER_RECORDS_STORE);
  }
  try {
    window.localStorage.removeItem(ENTITIES_KEY);
    window.localStorage.removeItem("sakina.progress.quran");
    window.localStorage.removeItem("sakina.progress.hadith");
    window.localStorage.removeItem("sakina.tasbeeh");
  } catch {
    /* ignore */
  }
}

export async function getStorageSummary() {
  if (!isBrowser()) {
    return { textCacheBytes: 0, mushafPagesCount: 0, mushafBytes: 0, audioBytes: 0, audioCount: 0, recordsCount: 0 };
  }
  const [textCacheBytes, mushafPages, downloads, records] = await Promise.all([
    hasIndexedDb() ? idbEstimateBytes(KV_CACHE_STORE) : Promise.resolve(0),
    hasIndexedDb() ? idbGetAll(MUSHAF_PAGES_STORE) : Promise.resolve([]),
    hasIndexedDb() ? idbGetAll(MANIFEST_STORE) : Promise.resolve([]),
    hasIndexedDb() ? idbGetAll(USER_RECORDS_STORE) : Promise.resolve([]),
  ]);
  const uniquePages = new Set();
  const mushafBytes = mushafPages.reduce((sum, item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return sum;
    if (item.page && (item.kind === "mushaf-image" || !item.kind)) {
      uniquePages.add(Number(item.page));
    }
    if (typeof item.size === "number") return sum + item.size;
    if (item.blob instanceof Blob) return sum + item.blob.size;
    return sum + JSON.stringify(item || "").length;
  }, 0);
  const audioBytes = downloads.reduce((sum, row) => sum + (Number(row?.bytes) || 0), 0);
  return {
    textCacheBytes,
    mushafPagesCount: uniquePages.size,
    mushafBytes,
    audioBytes,
    audioCount: downloads.length,
    recordsCount: records.length,
  };
}

// Keep a compatibility object for components importing `account.auth` or `account.entities`.
export const account = {
  auth: {
    hasToken: () => true,
    setToken: () => {},
    async me() {
      return LOCAL_PROFILE;
    },
    async login() {
      return { access_token: "local-device" };
    },
    async loginViaEmailPassword() {
      return { access_token: "local-device" };
    },
    async register() {
      return { access_token: "local-device" };
    },
    async verifyOtp() {
      return {};
    },
    async resendOtp() {
      return {};
    },
    async resetPasswordRequest() {
      return {};
    },
    async resetPassword() {},
    async deleteAccount() {
      await clearAllLocalData();
    },
    async logout() {},
    redirectToLogin() {
      if (isBrowser()) window.location.assign("/profile");
    },
    loginWithProvider() {},
  },
  entities: {
    Bookmark: entityApi("Bookmark"),
    ReadingProgress: entityApi("ReadingProgress"),
    TasbeehLog: entityApi("TasbeehLog"),
  },
};
