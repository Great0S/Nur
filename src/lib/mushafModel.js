// Pure data model helpers for the canonical 604-page Madinah Mushaf
// (Hafs 'an 'Asim, word-level schema from ouryhamdalaye/madinah-mushaf-json).
// No DOM, network, or React dependencies so it can be unit-tested directly.

export const MUSHAF_TOTAL_PAGES = 604;
export const MUSHAF_CDN_BASE =
  "https://raw.githubusercontent.com/ouryhamdalaye/madinah-mushaf-json/main/pages";
export const MUSHAF_IMAGE_CDN_BASE =
  "https://raw.githubusercontent.com/QuranIslam/Ayat/main/ayat/safahat1";
export const MUSHAF_HILIT_CDN_BASE =
  "https://raw.githubusercontent.com/QuranIslam/Ayat/main/hilit";
export const LOCAL_BUNDLED_MUSHAF_PAGES = [2, 3];

// Standard Juz starting pages in the 604-page Madinah Mushaf.
export const JUZ_START_PAGES = [
  1, 22, 42, 62, 82, 102, 121, 142, 162, 182,
  201, 222, 242, 262, 282, 302, 322, 342, 362, 382,
  402, 422, 442, 462, 482, 502, 522, 542, 562, 582,
];

export function clampMushafPage(page) {
  const num = Math.round(Number(page));
  if (!Number.isFinite(num)) return 1;
  return Math.min(MUSHAF_TOTAL_PAGES, Math.max(1, num));
}

export function padMushafPage(page) {
  return String(clampMushafPage(page)).padStart(3, "0");
}

export function mushafPageUrl(page) {
  return `${MUSHAF_CDN_BASE}/page-${padMushafPage(page)}.json`;
}

export function mushafImageUrl(page) {
  const safe = clampMushafPage(page);
  if (LOCAL_BUNDLED_MUSHAF_PAGES.includes(safe)) {
    return `/mushaf/pages/${safe}.png`;
  }
  return `${MUSHAF_IMAGE_CDN_BASE}/${safe}.png`;
}

export function mushafHilitUrl(page) {
  const safe = clampMushafPage(page);
  return `${MUSHAF_HILIT_CDN_BASE}/hilitpage${safe}.json`;
}

export function wordIdKey(surah, ayah, wordIndex) {
  return `${surah}:${ayah}:${wordIndex}`;
}

export function ayahIdKey(surah, ayah) {
  return `${surah}:${ayah}`;
}

export function juzForPage(page) {
  const safe = clampMushafPage(page);
  let juz = 1;
  for (let i = 0; i < JUZ_START_PAGES.length; i += 1) {
    if (safe >= JUZ_START_PAGES[i]) juz = i + 1;
    else break;
  }
  return juz;
}

export function pageForJuz(juz) {
  const idx = Math.min(30, Math.max(1, Math.round(Number(juz) || 1))) - 1;
  return JUZ_START_PAGES[idx];
}

// KFGQPC Uthmanic Script HAFS v18 renders U+06DF (small high rounded zero / sifr mustadir)
// as a broken dotted circle, while U+0652 draws the authentic tiny open Uthmani zero above
// silent alifs and waws (e.g. كَفَرُواْ, أُوْلَٰٓئِكَ). Apply this strictly for rendering.
export function normalizeMushafGlyphs(text = "") {
  return String(text).replace(/\u06DF/g, "\u0652");
}

export const JUZ_ARABIC_NAMES = [
  "الأول", "الثاني", "الثالث", "الرابع", "الخامس",
  "السادس", "السابع", "الثامن", "التاسع", "العاشر",
  "الحادي عشر", "الثاني عشر", "الثالث عشر", "الرابع عشر", "الخامس عشر",
  "السادس عشر", "السابع عشر", "الثامن عشر", "التاسع عشر", "العشرون",
  "الحادي والعشرون", "الثاني والعشرون", "الثالث والعشرون", "الرابع والعشرون", "الخامس والعشرون",
  "السادس والعشرون", "السابع والعشرون", "الثامن والعشرون", "التاسع والعشرون", "الثلاثون",
];

export function juzLabel(juz, language = "ar") {
  const safe = Math.min(30, Math.max(1, Math.round(Number(juz) || 1)));
  if (language === "en") return `Juz ${safe}`;
  return `الجزء ${JUZ_ARABIC_NAMES[safe - 1]}`;
}

// Canonical printed Mushaf open-book pairing: odd page on the right (RTL start),
// even page on the left (RTL end). E.g. [1, 2], [3, 4], [5, 6] ... [603, 604].
export function spreadPairForPage(page) {
  const safe = clampMushafPage(page);
  const odd = safe % 2 === 1 ? safe : safe - 1;
  const even = Math.min(MUSHAF_TOTAL_PAGES, odd + 1);
  return [odd, even];
}

// Strip punctuation marks from a Surah title and ensure the canonical سُورَةُ prefix.
export function formatSurahCartoucheTitle(name = "") {
  const cleanTitle = String(name || "")
    .replace(/[\u06DD\u06DE\u060C\u061B\u061F.,;:·•]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleanTitle) return "";
  return cleanTitle.startsWith("سورة") || cleanTitle.startsWith("سُورَة")
    ? cleanTitle
    : `سُورَةُ ${cleanTitle}`;
}

// Build a lookup from (surah, ayah, wordIndex) -> { text, isLastWordOnPage, totalWordsInVerseSlice }
// and resolve each visual line into structured tokens suitable for rendering.
export function resolveMushafPage(rawPage) {
  if (!rawPage || !Array.isArray(rawPage.verses) || !Array.isArray(rawPage.lines)) {
    return null;
  }
  const pageNumber = clampMushafPage(rawPage.page);
  const wordMap = new Map();
  const verseTextMap = new Map();
  const lastWordIndexByVerse = new Map();
  const surahNumbers = [];
  const seenSurahs = new Set();

  for (const verse of rawPage.verses) {
    const s = Number(verse.surah_number);
    const a = Number(verse.ayah_number);
    if (!Number.isFinite(s) || !Number.isFinite(a)) continue;
    if (!seenSurahs.has(s)) {
      seenSurahs.add(s);
      surahNumbers.push(s);
    }
    const words = Array.isArray(verse.words) ? verse.words : [];
    const verseKey = ayahIdKey(s, a);
    const joined = words.map((w) => w.text || "").filter(Boolean).join(" ");
    verseTextMap.set(verseKey, joined);
    if (words.length) {
      lastWordIndexByVerse.set(verseKey, Math.max(...words.map((w) => Number(w.word_index) || 0)));
    }
    for (const w of words) {
      wordMap.set(wordIdKey(s, a, Number(w.word_index)), w.text || "");
    }
  }

  // Track the highest word index per verse on THIS page to determine where verse-end markers appear.
  // Inject missing canonical Basmala lines after surah headers for every surah except 1 (Al-Fatiha) and 9 (At-Tawbah).
  const lines = [];
  for (let lineIdx = 0; lineIdx < rawPage.lines.length; lineIdx += 1) {
    const line = rawPage.lines[lineIdx];
    const lineNumber = lines.length + 1;
    if (line.type === "surah-header") {
      lines.push({
        type: "surah-header",
        line: lineNumber,
        text: line.text || "",
      });
      const nextRaw = rawPage.lines[lineIdx + 1];
      if (nextRaw && nextRaw.type !== "basmala") {
        const nextTok = Array.isArray(nextRaw.tokens) ? nextRaw.tokens[0] : null;
        const nextSurah = Number(nextTok?.s);
        const nextAyah = Number(nextTok?.a);
        if (nextSurah && nextSurah !== 1 && nextSurah !== 9 && nextAyah === 1) {
          lines.push({
            type: "basmala",
            line: lines.length + 1,
            text: "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ",
          });
        }
      }
      continue;
    }
    if (line.type === "basmala") {
      lines.push({
        type: "basmala",
        line: lineNumber,
        text: line.text || "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ",
      });
      continue;
    }
    const tokens = Array.isArray(line.tokens) ? line.tokens : [];
    const resolvedTokens = tokens.map((token) => {
      const s = Number(token.s);
      const a = Number(token.a);
      const w = Number(token.w);
      const key = wordIdKey(s, a, w);
      const vKey = ayahIdKey(s, a);
      return {
        key,
        surah: s,
        ayah: a,
        word: w,
        page: pageNumber,
        line: lineNumber,
        text: wordMap.get(key) || "",
        isLastWordOnPage: lastWordIndexByVerse.get(vKey) === w,
        verseText: verseTextMap.get(vKey) || "",
      };
    });
    lines.push({
      type: "ayah-line",
      line: lineNumber,
      tokens: resolvedTokens,
    });
  }

  // Derive primary surah from first token on page.
  const firstVerse = rawPage.verses[0] || null;
  const lastVerse = rawPage.verses[rawPage.verses.length - 1] || null;

  return {
    page: pageNumber,
    juz: juzForPage(pageNumber),
    surahNumbers,
    firstAyah: firstVerse ? { surah: Number(firstVerse.surah_number), ayah: Number(firstVerse.ayah_number) } : null,
    lastAyah: lastVerse ? { surah: Number(lastVerse.surah_number), ayah: Number(lastVerse.ayah_number) } : null,
    verseCount: rawPage.verses.length,
    verses: rawPage.verses,
    lines,
  };
}

export function findSurahStartPage(metaList, surahNumber) {
  if (!Array.isArray(metaList)) return 1;
  const match = metaList.find((item) => Number(item.id) === Number(surahNumber));
  return match ? clampMushafPage(match.start_page) : 1;
}

export function findPageForAyah(verseToPage, surahNumber, ayahNumber) {
  if (!Array.isArray(verseToPage) || !verseToPage.length) return 1;
  const s = Number(surahNumber);
  const a = Number(ayahNumber);
  if (!Number.isFinite(s) || !Number.isFinite(a)) return 1;
  let bestPage = 1;
  for (let i = 0; i < verseToPage.length; i += 1) {
    const entry = verseToPage[i];
    if (!entry) continue;
    const es = Number(entry.surah_number ?? entry.surah ?? entry.s);
    const ea = Number(entry.ayah_number ?? entry.ayah ?? entry.a);
    if (es < s || (es === s && ea <= a)) {
      bestPage = i + 1;
    } else {
      break;
    }
  }
  return clampMushafPage(bestPage);
}
