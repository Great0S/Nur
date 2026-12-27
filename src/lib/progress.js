import { account } from "@/lib/account";

const QURAN_KEY = "sakina.progress.quran";
const HADITH_KEY = "sakina.progress.hadith";

function readLocal(key) {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(window.localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}

function writeLocal(key, value) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
}

export function getLocalProgress(kind = "quran") {
  return readLocal(kind === "hadith" ? HADITH_KEY : QURAN_KEY);
}

export function setLocalProgress(payload) {
  writeLocal(
    payload.kind === "hadith" ? HADITH_KEY : QURAN_KEY,
    { ...payload, savedAt: new Date().toISOString() }
  );
}

export async function saveProgress(payload, isAuthenticated) {
  setLocalProgress(payload);
  if (!isAuthenticated) return null;
  const query =
    payload.kind === "hadith"
      ? { kind: "hadith", collection: payload.collection }
      : { kind: "quran", surah_id: payload.surah_id };
  try {
    const existing = await account.entities.ReadingProgress.filter(query, { limit: 1 });
    const record = existing?.[0] || existing?.items?.[0];
    const body = { ...payload, last_read_at: new Date().toISOString() };
    if (record) return await account.entities.ReadingProgress.update(record.id, body);
    return await account.entities.ReadingProgress.create(body);
  } catch {
    return null;
  }
}

// Whichever copy was written last wins: a device that read offline must not be
// overwritten by an older record from the account.
export function newerProgress(local, remote) {
  if (!remote) return local;
  if (!local) return remote;
  const localAt = new Date(local.savedAt || local.last_read_at || 0).getTime();
  const remoteAt = new Date(remote.last_read_at || 0).getTime();
  return remoteAt > localAt ? remote : local;
}

export async function loadRemoteProgress(isAuthenticated) {
  if (!isAuthenticated) return null;
  try {
    const records = await account.entities.ReadingProgress.list({ sort: "-updated_date", limit: 20 });
    const items = Array.isArray(records) ? records : records?.items || [];
    return {
      quran: items.find((item) => item.kind === "quran") || null,
      hadith: items.find((item) => item.kind === "hadith") || null,
    };
  } catch {
    return null;
  }
}