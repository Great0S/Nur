import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";

const QURAN_API = "https://api.alquran.cloud/v1";
const HADITH_API = "https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1";
const PRAYER_API = "https://api.aladhan.com/v1";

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

async function getJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { accept: "application/json" },
    });
    if (!response.ok) throw new Error(`Source responded ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

export const listSurahs = createServerFn({ method: "GET" }).handler(async () => {
  const json = await getJson(`${QURAN_API}/surah`);
  return json.data.map((surah) => ({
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
      translation: z.string().min(2).max(40).optional(),
      tafsir: z.string().min(2).max(40).optional(),
    })
  )
  .handler(async ({ data }) => {
    const translation = data.translation || "en.sahih";
    const editions = ["quran-uthmani", translation];
    if (data.tafsir) editions.push(data.tafsir);
    const json = await getJson(`${QURAN_API}/surah/${data.surahId}/editions/${editions.join(",")}`);
    const arabic = json.data[0];
    const translated = json.data[1];
    const tafsir = data.tafsir ? json.data[2] : null;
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
      language: z.string().max(8).optional(),
    })
  )
  .handler(async ({ data }) => {
    // Audio editions are selected with format=audio; there is no "audio" type.
    const params = new URLSearchParams();
    if (data.type === "audio") params.set("format", "audio");
    else params.set("type", data.type);
    if (data.language) params.set("language", data.language);
    const json = await getJson(`${QURAN_API}/edition?${params.toString()}`);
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
  } catch {
    return { edition, matches: [] };
  }
}

export const searchQuran = createServerFn({ method: "GET" })
  .validator(z.object({ query: z.string().min(2).max(60), translation: z.string().max(40).optional() }))
  .handler(async ({ data }) => {
    const { edition, matches } = await searchAyahs(data.query, data.translation);
    return { count: matches.length, edition, matches: matches.slice(0, 30) };
  });

export const getVerse = createServerFn({ method: "GET" })
  .validator(z.object({ reference: z.string().min(3).max(12), translation: z.string().max(40).optional() }))
  .handler(async ({ data }) => {
    const translation = data.translation || "en.sahih";
    const json = await getJson(
      `${QURAN_API}/ayah/${data.reference}/editions/quran-uthmani,${translation}`
    );
    const arabic = json.data[0];
    const translated = json.data[1];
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
  const info = await getJson(`${HADITH_API}/info.json`);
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
  .validator(z.object({ collection: z.string().min(2).max(30) }))
  .handler(async ({ data }) => {
    const info = await getJson(`${HADITH_API}/info.json`);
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
      collection: z.string().min(2).max(30),
      section: z.number().int().min(0).max(200),
    })
  )
  .handler(async ({ data }) => {
    const base = `${HADITH_API}/editions/eng-${data.collection}`;
    const english = await getJson(`${base}/sections/${data.section}.json`);
    let arabic = null;
    try {
      arabic = await getJson(
        `${HADITH_API}/editions/ara-${data.collection}/sections/${data.section}.json`
      );
    } catch {
      arabic = null;
    }
    const sectionName = Object.values(english.metadata.section || {})[0] || "Section";
    return {
      collection: data.collection,
      collectionName: english.metadata.name,
      section: data.section,
      sectionName,
      hadiths: (english.hadiths || []).map((hadith, position) => ({
        number: hadith.hadithnumber,
        text: hadith.text,
        arabic: arabic?.hadiths?.[position]?.text || "",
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
      query: z.string().min(2).max(60),
      collections: z.array(z.string().min(2).max(30)).max(3).optional(),
    })
  )
  .handler(async ({ data }) => {
    const needle = normalizeText(data.query);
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
      date: z.string().max(10).optional(),
    })
  )
  .handler(async ({ data }) => {
    const stamp = data.date || new Date().toISOString().slice(0, 10).split("-").reverse().join("-");
    const method = data.method ?? 3;
    const json = await getJson(
      `${PRAYER_API}/timings/${stamp}?latitude=${data.latitude}&longitude=${data.longitude}&method=${method}`
    );
    const timings = json.data.timings;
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
let hadithIndexPromise = null;

async function getHadithIndex() {
  if (hadithIndex) return hadithIndex;
  if (!hadithIndexPromise) {
    hadithIndexPromise = (async () => {
      const items = [];
      for (const collection of ["bukhari", "muslim"]) {
        const [arabic, english] = await Promise.all([
          getJson(`${HADITH_API}/editions/ara-${collection}.json`).catch(() => null),
          getJson(`${HADITH_API}/editions/eng-${collection}.json`).catch(() => null),
        ]);
        const name = english?.metadata?.name || arabic?.metadata?.name || collection;
        const ar = arabic?.hadiths || [];
        const en = english?.hadiths || [];
        const total = Math.max(ar.length, en.length);
        for (let i = 0; i < total; i += 1) {
          const arabicText = ar[i]?.text || "";
          const englishText = en[i]?.text || "";
          if (!arabicText && !englishText) continue;
          items.push({
            collection,
            collectionName: name,
            number: ar[i]?.hadithnumber ?? en[i]?.hadithnumber ?? i + 1,
            section: ar[i]?.reference?.book ?? en[i]?.reference?.book ?? 0,
            arabic: arabicText.slice(0, 220),
            text: englishText.slice(0, 220),
            haystack: normalizeText(`${arabicText} ${englishText}`).slice(0, 420),
          });
        }
      }
      hadithIndex = items;
      return items;
    })().catch((error) => {
      hadithIndexPromise = null;
      throw error;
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
  .validator(z.object({ query: z.string().min(2).max(80), translation: z.string().max(40).optional() }))
  .handler(async ({ data }) => {
    const quranPromise = quranSuggestions(data.query, data.translation).catch(() => []);
    const hadithPromise = hadithSuggestions(data.query).catch(() => []);
    // The hadith index is large on a cold start: never hold the verse results hostage.
    const hadith = await Promise.race([
      hadithPromise,
      new Promise((resolve) => setTimeout(() => resolve([]), 3500)),
    ]);
    const quran = await quranPromise;
    return { query: data.query, quran, hadith };
  });

// Removes everything this app stored for the signed-in reader. The platform owns
// the login itself, so the client signs out and clears its local caches after this.
export const deleteAccountData = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const sdk = context.getBase44().asServiceRole;
    const userId = context.user.id;
    const removed = {};
    const targets = [
      ["bookmarks", "Bookmark"],
      ["progress", "ReadingProgress"],
      ["tasbeeh", "TasbeehLog"],
    ];
    for (const [key, entity] of targets) {
      try {
        const result = await sdk.entities[entity].deleteMany({ created_by_id: userId });
        removed[key] = result?.deleted ?? result?.count ?? 0;
      } catch {
        removed[key] = 0;
      }
    }
    return { ok: true, removed };
  });

export const warmHadithIndex = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const index = await getHadithIndex();
    return { ready: true, count: index.length };
  } catch {
    return { ready: false, count: 0 };
  }
});