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

let saveChain = Promise.resolve();

export function saveProgress(payload, isAuthenticated) {
  setLocalProgress(payload);
  if (!isAuthenticated) return Promise.resolve(null);
  const run = async () => {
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
  };
  saveChain = saveChain.then(run, run);
  return saveChain;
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
    const [quranRecords, hadithRecords] = await Promise.all([
      account.entities.ReadingProgress.filter({ kind: "quran" }, { sort: "-updated_date", limit: 1 }),
      account.entities.ReadingProgress.filter({ kind: "hadith" }, { sort: "-updated_date", limit: 1 }),
    ]);
    const quranList = Array.isArray(quranRecords) ? quranRecords : quranRecords?.items || [];
    const hadithList = Array.isArray(hadithRecords) ? hadithRecords : hadithRecords?.items || [];
    return {
      quran: quranList[0] || null,
      hadith: hadithList[0] || null,
    };
  } catch {
    return null;
  }
}