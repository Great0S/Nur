import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const QURAN_API = "https://api.alquran.cloud/v1";
const HADITH_API = "https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1";
const PRAYER_API = "https://api.aladhan.com/v1";
const MP3QURAN_API = "https://api.mp3quran.net/v4";
const QF_OAUTH_URL = "https://oauth2.quran.foundation/oauth2/token";
const QF_API = "https://apis.quran.foundation/content/api/v4";

const COLLECTION_ORDER = [
  "bukhari",
  "muslim",
  "abudawud",
  "tirmidhi",
  "nasai",
  "ibnmajah",
  "malik",
  "nawawi",
  "qudsi",
  "dehlawi",
];

// Identifiers interpolated into upstream URL paths are allowlisted character by
// character: editions like "en.sahih", collections like "bukhari", references
// like "2:255" or a global ayah number. Anything else ("/", "..", "?", ",")
// never reaches the upstream path.
const EDITION_ID = z
  .string()
  .min(2)
  .max(40)
  .regex(/^[A-Za-z0-9][A-Za-z0-9.-]*$/, "Invalid edition identifier");
const COLLECTION_ID = z
  .string()
  .min(2)
  .max(30)
  .regex(/^[a-z][a-z0-9-]*$/, "Invalid collection identifier");
const LANGUAGE_ID = z
  .string()
  .regex(/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,4})?$/, "Invalid language code");
const AYAH_REFERENCE = z
  .string()
  .min(1)
  .max(12)
  .regex(/^\d{1,4}(?::\d{1,3})?$/, "Invalid ayah reference");
const MP3Q_CODE = z
  .string()
  .min(2)
  .max(80)
  .regex(/^[a-z0-9-]+$/, "Invalid MP3Quran reciter code");
const MP3Q_SLUG = z
  .string()
  .min(2)
  .max(16)
  .regex(/^r\d+$/, "Invalid MP3Quran recitation slug");
const PRAYER_DATE = z
  .string()
  .regex(/^\d{2}-\d{2}-\d{4}$/, "Date must be DD-MM-YYYY")
  .refine((value) => {
    const [dd, mm, yyyy] = value.split("-").map(Number);
    if (mm < 1 || mm > 12 || dd < 1 || dd > 31 || yyyy < 1900 || yyyy > 2200) return false;
    const probe = new Date(Date.UTC(yyyy, mm - 1, dd));
    return (
      probe.getUTCFullYear() === yyyy &&
      probe.getUTCMonth() === mm - 1 &&
      probe.getUTCDate() === dd
    );
  }, "Invalid calendar date");

// Static upstream lists (surahs, editions, hadith info) are immutable enough to
// memoize per isolate; bounded size prevents unbounded memory growth.
const memo = new Map();
const MAX_MEMO_ENTRIES = 64;
function cached(key, load, ttlMs = 3600_000) {
  const now = Date.now();
  const hit = memo.get(key);
  if (hit && hit.expires > now) return hit.promise;
  if (hit) memo.delete(key);
  if (memo.size >= MAX_MEMO_ENTRIES) {
    for (const [entryKey, entry] of memo) {
      if (entry.expires <= now) memo.delete(entryKey);
    }
    if (memo.size >= MAX_MEMO_ENTRIES) {
      const oldest = memo.keys().next().value;
      if (oldest !== undefined) memo.delete(oldest);
    }
  }
  const promise = Promise.resolve()
    .then(load)
    .catch((error) => {
      memo.delete(key);
      throw error;
    });
  memo.set(key, { promise, expires: now + ttlMs });
  return promise;
}

function getHadithInfo() {
  return cached("hadith-info", () => getJson(`${HADITH_API}/info.json`));
}

async function getJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { accept: "application/json" },
    });
    if (!response.ok) {
      const error = new Error(`Source responded ${response.status}`);
      error.status = response.status;
      throw error;
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

export const listSurahs = createServerFn({ method: "GET" }).handler(async () => {
  const json = await cached("surah-list", () => getJson(`${QURAN_API}/surah`));
  return (json.data || []).map((surah) => ({
    number: surah.number,
    name: surah.name,
    englishName: surah.englishName,
    meaning: surah.englishNameTranslation,
    ayahs: surah.numberOfAyahs,
    revelation: surah.revelationType,
  }));
});

export const getSurahReader = createServerFn({ method: "GET" })
  .validator(
    z.object({
      surahId: z.number().int().min(1).max(114),
      translation: EDITION_ID.optional(),
      tafsir: EDITION_ID.optional(),
    })
  )
  .handler(async ({ data }) => {
    const translation = data.translation || "en.sahih";
    const editions = ["quran-uthmani", translation];
    if (data.tafsir) editions.push(data.tafsir);
    const json = await getJson(
      `${QURAN_API}/surah/${data.surahId}/editions/${editions.map(encodeURIComponent).join(",")}`
    );
    const arabic = json?.data?.[0];
    const translated = json?.data?.[1];
    const tafsir = data.tafsir ? json?.data?.[2] : null;
    if (!arabic?.ayahs) throw new Error("Unexpected response from Quran source");
    return {
      number: arabic.number,
      name: arabic.name,
      englishName: arabic.englishName,
      meaning: arabic.englishNameTranslation,
      revelation: arabic.revelationType,
      ayahCount: arabic.numberOfAyahs,
      translationEdition: translation,
      ayahs: arabic.ayahs.map((ayah, position) => ({
        number: ayah.number,
        ayah: ayah.numberInSurah,
        text: ayah.text,
        translation: translated?.ayahs?.[position]?.text || "",
        tafsir: tafsir?.ayahs?.[position]?.text || "",
        juz: ayah.juz,
        page: ayah.page,
        sajda: Boolean(ayah.sajda),
      })),
    };
  });

export const listEditions = createServerFn({ method: "GET" })
  .validator(
    z.object({
      type: z.enum(["translation", "tafsir", "audio"]),
      language: LANGUAGE_ID.optional(),
    })
  )
  .handler(async ({ data }) => {
    // Audio editions are selected with format=audio; there is no "audio" type.
    const params = new URLSearchParams();
    if (data.type === "audio") params.set("format", "audio");
    else params.set("type", data.type);
    if (data.language) params.set("language", data.language);
    const json = await cached(`editions:${data.type}:${data.language || ""}`, () =>
      getJson(`${QURAN_API}/edition?${params.toString()}`)
    );
    return (json.data || []).map((edition) => ({
      id: edition.identifier,
      name: edition.name,
      englishName: edition.englishName,
      language: edition.language,
    }));
  });

// Arabic queries search the simplified orthography edition, which matches the way
// readers type; the Uthmani script spells many words differently (ٱلصلوة for الصلاة).
const ARABIC_SEARCH_EDITION = "quran-simple";

function searchEditionFor(query, translation) {
  if (hasArabic(query)) return ARABIC_SEARCH_EDITION;
  const edition = translation || "en.sahih";
  return edition.startsWith("ar.") ? "en.sahih" : edition;
}

// A source that finds nothing answers 404, which is an empty result, not a failure.
async function searchAyahs(query, translation) {
  const edition = searchEditionFor(query, translation);
  const arabic = edition === ARABIC_SEARCH_EDITION;
  try {
    const json = await getJson(`${QURAN_API}/search/${encodeURIComponent(query)}/all/${edition}`);
    const matches = (json.data?.matches || []).map((match) => {
      const text = String(match.text || "").replace(/^\uFEFF/, "").trim();
      return {
        number: match.number,
        ayah: match.numberInSurah,
        surahId: match.surah?.number,
        surahName: match.surah?.englishName,
        surahArabic: match.surah?.name || "",
        arabic: arabic ? text : "",
        translation: arabic ? "" : text,
      };
    });
    return { edition, matches };
  } catch (error) {
    // A 404 from the search API means "no matches". Anything else (timeout,
    // upstream 5xx) is an outage and must surface as an error, not as an
    // empty result that tells the user the phrase does not exist.
    if (error?.status === 404) return { edition, matches: [] };
    throw error;
  }
}

export const searchQuran = createServerFn({ method: "GET" })
  .validator(z.object({ query: z.string().trim().min(2).max(60), translation: EDITION_ID.optional() }))
  .handler(async ({ data }) => {
    const { edition, matches } = await searchAyahs(data.query, data.translation);
    return { count: matches.length, edition, matches: matches.slice(0, 30) };
  });

export const getVerse = createServerFn({ method: "GET" })
  .validator(z.object({ reference: AYAH_REFERENCE, translation: EDITION_ID.optional() }))
  .handler(async ({ data }) => {
    const translation = data.translation || "en.sahih";
    const json = await getJson(
      `${QURAN_API}/ayah/${encodeURIComponent(data.reference)}/editions/quran-uthmani,${encodeURIComponent(translation)}`
    );
    const arabic = json?.data?.[0];
    const translated = json?.data?.[1];
    if (!arabic?.surah) throw new Error("Unexpected response from Quran source");
    return {
      number: arabic.number,
      ayah: arabic.numberInSurah,
      surahId: arabic.surah.number,
      surahName: arabic.surah.englishName,
      text: arabic.text,
      translation: translated?.text || "",
      reference: `${arabic.surah.englishName} · ${arabic.surah.number}:${arabic.numberInSurah}`,
      arabicReference: `${arabic.surah.name} · ${arabic.numberInSurah}`,
    };
  });

export const listHadithCollections = createServerFn({ method: "GET" }).handler(async () => {
  const info = await getHadithInfo();
  const keys = Object.keys(info);
  const ordered = [
    ...COLLECTION_ORDER.filter((key) => keys.includes(key)),
    ...keys.filter((key) => !COLLECTION_ORDER.includes(key)),
  ];
  return ordered.map((key) => {
    const metadata = info[key]?.metadata || {};
    const sections = Object.keys(metadata.sections || {}).filter((id) => id !== "0");
    return {
      id: key,
      name: metadata.name || key,
      sectionCount: sections.length,
    };
  });
});

export const getHadithSections = createServerFn({ method: "GET" })
  .validator(z.object({ collection: COLLECTION_ID }))
  .handler(async ({ data }) => {
    const info = await getHadithInfo();
    const metadata = info[data.collection]?.metadata;
    if (!metadata) throw new Error("Collection not found");
    return {
      id: data.collection,
      name: metadata.name,
      sections: Object.entries(metadata.sections || {})
        .filter(([id, name]) => id !== "0" && name)
        .map(([id, name]) => ({ id: Number(id), name })),
    };
  });

export const getHadithSection = createServerFn({ method: "GET" })
  .validator(
    z.object({
      collection: COLLECTION_ID,
      section: z.number().int().min(0).max(200),
    })
  )
  .handler(async ({ data }) => {
    const base = `${HADITH_API}/editions/eng-${data.collection}`;
    const [english, arabic] = await Promise.all([
      getJson(`${base}/sections/${data.section}.json`),
      getJson(`${HADITH_API}/editions/ara-${data.collection}/sections/${data.section}.json`).catch(
        () => null
      ),
    ]);
    const sectionName = Object.values(english.metadata?.section || {})[0] || "Section";
    // Pair Arabic by hadith number, never by position: one missing Arabic
    // entry would otherwise shift every later translation onto the wrong text.
    const arabicByNumber = new Map(
      (arabic?.hadiths || []).map((hadith) => [hadith.hadithnumber, hadith.text || ""])
    );
    return {
      collection: data.collection,
      collectionName: english.metadata?.name,
      section: data.section,
      sectionName,
      hadiths: (english.hadiths || []).map((hadith) => ({
        number: hadith.hadithnumber,
        text: hadith.text,
        arabic: arabicByNumber.get(hadith.hadithnumber) || "",
        grades: (hadith.grades || []).map((grade) => ({
          scholar: grade.name,
          grade: grade.grade,
        })),
      })),
    };
  });

export const searchHadith = createServerFn({ method: "GET" })
  .validator(
    z.object({
      query: z.string().trim().min(2).max(60),
      collections: z.array(COLLECTION_ID).max(3).optional(),
    })
  )
  .handler(async ({ data }) => {
    const needle = normalizeText(data.query);
    if (!needle) return { count: 0, matches: [] };
    const index = await getHadithIndex();
    const results = [];
    for (const item of index) {
      if (data.collections?.length && !data.collections.includes(item.collection)) continue;
      if (!item.haystack.includes(needle)) continue;
      results.push({
        collection: item.collection,
        collectionName: item.collectionName,
        number: item.number,
        section: item.section,
        arabic: item.arabic,
        text: item.arabic || item.text,
        english: item.text,
      });
      if (results.length >= 30) break;
    }
    return { count: results.length, matches: results };
  });

export const getPrayerTimes = createServerFn({ method: "GET" })
  .validator(
    z.object({
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180),
      method: z.number().int().min(0).max(23).optional(),
      date: PRAYER_DATE.optional(),
    })
  )
  .handler(async ({ data }) => {
    const stamp = data.date || new Date().toISOString().slice(0, 10).split("-").reverse().join("-");
    const method = data.method ?? 3;
    const json = await getJson(
      `${PRAYER_API}/timings/${stamp}?latitude=${data.latitude}&longitude=${data.longitude}&method=${method}`
    );
    const timings = json?.data?.timings;
    if (!timings) throw new Error("Unexpected response from prayer times source");
    return {
      timings: {
        Fajr: timings.Fajr,
        Sunrise: timings.Sunrise,
        Dhuhr: timings.Dhuhr,
        Asr: timings.Asr,
        Maghrib: timings.Maghrib,
        Isha: timings.Isha,
      },
      hijri: json.data.date.hijri,
      gregorian: json.data.date.gregorian,
      timezone: json.data.meta?.timezone,
      method,
    };
  });

const ARABIC_MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

function normalizeText(value = "") {
  return value
    .replace(ARABIC_MARKS, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .toLowerCase()
    .trim();
}

function hasArabic(value = "") {
  return /[\u0600-\u06FF]/.test(value);
}

let hadithIndex = null;
let hadithIndexExpires = 0;
let hadithIndexPromise = null;
const HADITH_INDEX_TTL = 6 * 3600_000;

async function getHadithIndex() {
  if (hadithIndex && hadithIndexExpires > Date.now()) return hadithIndex;
  if (!hadithIndexPromise) {
    hadithIndexPromise = (async () => {
      const items = [];
      let loadedCollections = 0;
      for (const collection of ["bukhari", "muslim"]) {
        const [arabic, english] = await Promise.all([
          getJson(`${HADITH_API}/editions/ara-${collection}.json`).catch(() => null),
          getJson(`${HADITH_API}/editions/eng-${collection}.json`).catch(() => null),
        ]);
        if (!arabic && !english) continue;
        loadedCollections += 1;
        const name = english?.metadata?.name || arabic?.metadata?.name || collection;
        // Align on hadith number, not array position (see getHadithSection).
        const arByNumber = new Map(
          (arabic?.hadiths || []).map((hadith) => [hadith.hadithnumber, hadith])
        );
        const enByNumber = new Map(
          (english?.hadiths || []).map((hadith) => [hadith.hadithnumber, hadith])
        );
        const numbers = [...new Set([...arByNumber.keys(), ...enByNumber.keys()])].sort(
          (a, b) => a - b
        );
        for (const number of numbers) {
          const arHadith = arByNumber.get(number);
          const enHadith = enByNumber.get(number);
          const arabicText = arHadith?.text || "";
          const englishText = enHadith?.text || "";
          if (!arabicText && !englishText) continue;
          items.push({
            collection,
            collectionName: name,
            number,
            section: arHadith?.reference?.book ?? enHadith?.reference?.book ?? 0,
            arabic: arabicText.slice(0, 220),
            text: englishText.slice(0, 220),
            // Full text: capping the haystack made tail phrases unsearchable.
            haystack: normalizeText(`${arabicText} ${englishText}`),
          });
        }
      }
      if (loadedCollections === 0 || items.length === 0) {
        throw new Error("Hadith index could not be loaded");
      }
      // Only cache for the full TTL if both collections succeeded; retry sooner on partial loads.
      hadithIndex = items;
      hadithIndexExpires = Date.now() + (loadedCollections === 2 ? HADITH_INDEX_TTL : 60_000);
      return items;
    })().finally(() => {
      hadithIndexPromise = null;
    });
  }
  return hadithIndexPromise;
}

async function quranSuggestions(query, translation) {
  const { matches } = await searchAyahs(query, translation);
  return matches.slice(0, 5);
}

async function hadithSuggestions(query) {
  const needle = normalizeText(query);
  if (needle.length < 3) return [];
  const index = await getHadithIndex();
  const matches = [];
  for (const item of index) {
    if (!item.haystack.includes(needle)) continue;
    matches.push({
      collection: item.collection,
      collectionName: item.collectionName,
      number: item.number,
      section: item.section,
      arabic: item.arabic,
      text: item.text,
    });
    if (matches.length >= 5) break;
  }
  return matches;
}

export const searchSuggestions = createServerFn({ method: "GET" })
  .validator(z.object({ query: z.string().trim().min(2).max(80), translation: EDITION_ID.optional() }))
  .handler(async ({ data }) => {
    const quranPromise = quranSuggestions(data.query, data.translation).catch(() => []);
    const hadithPromise = hadithSuggestions(data.query).catch(() => []);
    // The hadith index is large on a cold start: never hold the verse results hostage.
    let raceTimer;
    const hadith = await Promise.race([
      hadithPromise,
      new Promise((resolve) => {
        raceTimer = setTimeout(() => resolve([]), 3500);
      }),
    ]).finally(() => clearTimeout(raceTimer));
    const quran = await quranPromise;
    return { query: data.query, quran, hadith };
  });

// Saved records live in the browser. The dialog clears them after this returns.
export const deleteAccountData = createServerFn({ method: "POST" }).handler(async () => ({ ok: true, removed: {} }));

export const warmHadithIndex = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const index = await getHadithIndex();
    return { ready: true, count: index.length };
  } catch {
    return { ready: false, count: 0 };
  }
});

let qfTokenCache = null;

async function getQfAccessToken() {
  const clientId = process.env.QURAN_FOUNDATION_CLIENT_ID?.trim();
  const clientSecret = process.env.QURAN_FOUNDATION_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  if (qfTokenCache && qfTokenCache.expiresAt > Date.now() + 60_000) {
    return { token: qfTokenCache.token, clientId };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
    const response = await fetch(QF_OAUTH_URL, {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Basic ${credentials}`,
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: "grant_type=client_credentials&scope=content",
    });
    if (!response.ok) return null;
    const json = await response.json();
    if (!json?.access_token) return null;
    const expiresInMs = Math.max(60, Number(json.expires_in) || 3600) * 1000;
    qfTokenCache = { token: json.access_token, expiresAt: Date.now() + expiresInMs };
    return { token: qfTokenCache.token, clientId };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function getQfJson(path) {
  const auth = await getQfAccessToken();
  if (!auth) return { configured: false, data: null };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${QF_API}${path}`, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "x-auth-token": auth.token,
        "x-client-id": auth.clientId,
      },
    });
    if (!response.ok) {
      const error = new Error(`Quran Foundation responded ${response.status}`);
      error.status = response.status;
      throw error;
    }
    return { configured: true, data: await response.json() };
  } finally {
    clearTimeout(timer);
  }
}

export const getAudioProviderStatus = createServerFn({ method: "GET" }).handler(async () => ({
  quranFoundationConfigured: Boolean(
    process.env.QURAN_FOUNDATION_CLIENT_ID?.trim() &&
      process.env.QURAN_FOUNDATION_CLIENT_SECRET?.trim()
  ),
}));

export const listMp3QuranRecitations = createServerFn({ method: "GET" })
  .validator(
    z.object({
      locale: z.enum(["ar", "en"]).optional(),
      q: z.string().trim().max(60).optional(),
      riwayah: z.string().trim().max(40).optional(),
      limit: z.number().int().min(1).max(300).optional(),
    })
  )
  .handler(async ({ data }) => {
    const locale = data.locale === "en" ? "en" : "ar";
    const allItems = await cached(
      `mp3quran:recitations:${locale}`,
      async () => {
        const rows = [];
        let nextPath = `/v4/recitations?locale=${locale}&limit=100`;
        for (let pageIdx = 0; pageIdx < 5 && nextPath; pageIdx += 1) {
          if (!nextPath.startsWith("/v4/recitations")) break;
          const page = await getJson(`https://api.mp3quran.net${nextPath}`);
          if (Array.isArray(page?.data)) rows.push(...page.data);
          nextPath = typeof page?.links?.next === "string" ? page.links.next : "";
        }
        return rows;
      },
      6 * 3600_000
    );

    const query = normalizeText(data.q || "");
    const riwayahFilter = (data.riwayah || "").trim().toLowerCase();
    const filtered = allItems.filter((item) => {
      if (riwayahFilter) {
        const codes = (item.riwayahs || []).map((r) => String(r.code || "").toLowerCase());
        if (!codes.some((c) => c.includes(riwayahFilter))) return false;
      }
      if (query) {
        const hay = normalizeText(
          `${item.reciter?.name || ""} ${item.code || ""} ${(item.riwayahs || []).map((r) => r.name).join(" ")}`
        );
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    const limit = data.limit ?? 150;
    return {
      total: allItems.length,
      count: filtered.length,
      items: filtered.slice(0, limit),
    };
  });

export const getMp3QuranSurahAudio = createServerFn({ method: "GET" })
  .validator(
    z.object({
      reciterCode: MP3Q_CODE,
      recitationSlug: MP3Q_SLUG,
      surahId: z.number().int().min(1).max(114),
      includeTimings: z.boolean().optional(),
    })
  )
  .handler(async ({ data }) => {
    const base = `${MP3QURAN_API}/recitations/${encodeURIComponent(data.reciterCode)}/${encodeURIComponent(data.recitationSlug)}/surahs/${data.surahId}`;
    const wantTimings = data.includeTimings !== false;
    const [surahRes, ayahTimingsRes, wordTimingsRes] = await Promise.all([
      getJson(base),
      wantTimings ? getJson(`${base}/ayah-timings`).catch(() => null) : Promise.resolve(null),
      wantTimings ? getJson(`${base}/word-timings`).catch(() => null) : Promise.resolve(null),
    ]);
    const info = surahRes?.data || {};
    const file = info.files?.mp3_64kbps || info.files?.original || null;
    if (!file?.url) throw new Error("MP3Quran surah audio unavailable");
    return {
      surah: info.surah || data.surahId,
      durationMs: Number(info.duration_ms) || 0,
      audioUrl: file.url,
      bitrateKbps: Number(file.bitrate_kbps) || 64,
      rawAyahTimings: ayahTimingsRes || null,
      rawWordTimings: wordTimingsRes || null,
    };
  });

export const listQfRecitations = createServerFn({ method: "GET" })
  .validator(z.object({ language: LANGUAGE_ID.optional() }))
  .handler(async ({ data }) => {
    const lang = data.language || "en";
    const result = await getQfJson(`/resources/recitations?language=${encodeURIComponent(lang)}`);
    if (!result.configured) return { configured: false, recitations: [] };
    return { configured: true, recitations: result.data?.recitations || [] };
  });

export const getQfChapterAudio = createServerFn({ method: "GET" })
  .validator(
    z.object({
      reciterId: z.number().int().min(1).max(10000),
      surahId: z.number().int().min(1).max(114),
      segments: z.boolean().optional(),
    })
  )
  .handler(async ({ data }) => {
    const withSegs = data.segments !== false;
    const result = await getQfJson(
      `/chapter_recitations/${data.reciterId}/${data.surahId}?segments=${withSegs}`
    );
    if (!result.configured) return { configured: false, audioFile: null };
    return { configured: true, audioFile: result.data?.audio_file || null };
  });