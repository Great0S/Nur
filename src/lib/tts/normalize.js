// Pure, non-mutating text normalization and Quran-quote guard for Sakina TTS.
// HARD RULES:
// 1) Never modify the original religious text or write back to stored records.
// 2) Never invent diacritics (tashkeel). Work strictly on an in-memory copy.
// 3) Never synthesize Quranic text, including ayahs quoted inside hadith or tafsir.

export const PREPROCESSING_VERSION = "1.0.0";

const QURAN_ORNATE_RE = /\uFD3F([^\uFD3E]+)\uFD3E/g;
const QURAN_AYAH_END_RE = /([^\n.!؟؛]+?[\u06DD][\u0660-\u0669]+)/g;
const QURAN_INTRO_QUOTE_RE =
  /((?:قال\s+(?:الله\s+)?(?:تعالى|سبحانه\s+وتعالى|عز\s+وجل|جل\s+جلاله)|يقول\s+(?:الله\s+)?(?:تعالى|سبحانه\s+وتعالى|عز\s+وجل)|قوله\s+(?:الله\s+)?تعالى|قال\s+الله\s*[:：]|في\s+كتابه\s+العزيز|في\s+القرآن\s+الكريم|سورة\s+[\u0621-\u064A]+\s*[:：]?\s*\d{0,3})\s*[:：]?\s*[«"“']([^»"”']+)[»"”'])/g;
const QURAN_EN_INTRO_QUOTE_RE =
  /((?:\bAllah(?:\s+(?:the\s+Exalted|Almighty|Glorified|Subhanahu\s+wa\s+Ta'ala|SWT))?\s+(?:says|said|states|reveals)(?:\s+in\s+the\s+(?:Noble\s+|Holy\s+|Glorious\s+)?Qur['’]?an)?|\b(?:in\s+the\s+|from\s+the\s+)?(?:Noble\s+|Holy\s+|Glorious\s+)?Qur['’]?an\s+(?:says|states|reads)?|\bSurah\s+[A-Za-z\-']+[^:"“'\n]{0,20}|\bVerse\s+\[?\d{1,3}\s*:\s*\d{1,3}\]?)\s*(?:,\s*)?[:：]?\s*[“"']([^”"']+)[”"'])/gi;
const QURAN_CITED_QUOTE_RE =
  /([«"“]([^»"”]{8,})[»"”]\s*(?:\(|\[)\s*(?:Qur['’]?an|Surah|سورة|البقرة|آل\s*عمران|[A-Za-z\-']+\s+)?\d{1,3}\s*:\s*\d{1,3}(?:\s*[-–]\s*\d{1,3})?\s*(?:\)|\]))/gi;

// Match optional surah:ayah reference like (البقرة: ٢٥٥) or (2:255) nearby
const SURAH_AYAH_REF_RE = /(\d{1,3})\s*:\s*(\d{1,3})/;

function mergeRanges(ranges) {
  if (!ranges.length) return [];
  const sorted = [...ranges].sort((a, b) => a.start - b.start || b.end - a.end);
  const merged = [sorted[0]];
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = merged[merged.length - 1];
    const curr = sorted[i];
    if (curr.start < prev.end) {
      prev.end = Math.max(prev.end, curr.end);
      if (!prev.ayahText && curr.ayahText) prev.ayahText = curr.ayahText;
      if (!prev.ref && curr.ref) prev.ref = curr.ref;
    } else {
      merged.push({ ...curr });
    }
  }
  return merged;
}

/**
 * Splits a Hadith or Tafsir string into non-Quranic speech segments and
 * protected Quranic ayah segments without mutating the original text.
 */
export function splitQuranProtectedSegments(rawText, options = {}) {
  const source = String(rawText ?? "");
  if (!source.trim()) {
    return { hasQuran: false, isPureQuran: false, segments: [], quranSegments: [] };
  }

  if (options.isQuran === true || options.kind === "quran") {
    const q = { type: "quran", text: source, originalText: source, ref: options.ref || null };
    return { hasQuran: true, isPureQuran: true, segments: [q], quranSegments: [q] };
  }

  const ranges = [];

  for (const match of source.matchAll(QURAN_ORNATE_RE)) {
    const start = match.index ?? 0;
    const end = start + match[0].length;
    const after = source.slice(end, end + 32);
    const refMatch = after.match(SURAH_AYAH_REF_RE);
    ranges.push({
      start,
      end,
      ayahText: match[1].trim(),
      ref: refMatch ? { surah: Number(refMatch[1]), ayah: Number(refMatch[2]) } : null,
    });
  }

  for (const match of source.matchAll(QURAN_AYAH_END_RE)) {
    const start = match.index ?? 0;
    const end = start + match[0].length;
    ranges.push({ start, end, ayahText: match[1].trim(), ref: null });
  }

  for (const pattern of [QURAN_INTRO_QUOTE_RE, QURAN_EN_INTRO_QUOTE_RE]) {
    for (const match of source.matchAll(pattern)) {
      const full = match[1];
      const quoted = match[2];
      const rel = full.lastIndexOf(quoted);
      if (rel < 0) continue;
      const qStart = Math.max(0, (match.index ?? 0) + rel - 1);
      const qEnd = Math.min(source.length, qStart + quoted.length + 2);
      const after = source.slice(qEnd, qEnd + 32);
      const refMatch = full.match(SURAH_AYAH_REF_RE) || after.match(SURAH_AYAH_REF_RE);
      ranges.push({
        start: qStart,
        end: qEnd,
        ayahText: quoted.trim(),
        ref: refMatch ? { surah: Number(refMatch[1]), ayah: Number(refMatch[2]) } : null,
      });
    }
  }

  for (const match of source.matchAll(QURAN_CITED_QUOTE_RE)) {
    const full = match[1];
    const quoted = match[2];
    const start = match.index ?? 0;
    const qEnd = start + full.indexOf(quoted) + quoted.length + 1;
    const refMatch = full.match(SURAH_AYAH_REF_RE);
    ranges.push({
      start,
      end: Math.min(source.length, qEnd),
      ayahText: quoted.trim(),
      ref: refMatch ? { surah: Number(refMatch[1]), ayah: Number(refMatch[2]) } : null,
    });
  }

  const merged = mergeRanges(ranges);
  if (!merged.length) {
    return {
      hasQuran: false,
      isPureQuran: false,
      segments: [{ type: "speech", text: source, originalText: source }],
      quranSegments: [],
    };
  }

  const segments = [];
  let cursor = 0;
  for (const range of merged) {
    if (range.start > cursor) {
      const before = source.slice(cursor, range.start);
      if (before.trim()) {
        segments.push({ type: "speech", text: before, originalText: before });
      }
    }
    const qSlice = source.slice(range.start, range.end);
    segments.push({
      type: "quran",
      text: range.ayahText || qSlice,
      originalText: qSlice,
      ref: range.ref || null,
    });
    cursor = range.end;
  }
  if (cursor < source.length) {
    const tail = source.slice(cursor);
    if (tail.trim()) {
      segments.push({ type: "speech", text: tail, originalText: tail });
    }
  }

  const quranSegments = segments.filter((s) => s.type === "quran");
  const speechSegments = segments.filter((s) => s.type === "speech");
  return {
    hasQuran: quranSegments.length > 0,
    isPureQuran: quranSegments.length > 0 && speechSegments.length === 0,
    segments,
    quranSegments,
  };
}

export function containsQuranText(text, options = {}) {
  return splitQuranProtectedSegments(text, options).hasQuran;
}

/**
 * Produces a normalized IN-MEMORY COPY for neural TTS tokenization.
 * Never invents Arabic diacritics and never modifies the caller's string.
 */
export function normalizeForSpeechCopy(rawText, lang = "ar") {
  let copy = String(rawText ?? "");
  // Strip BOM, directional/zero-width control characters, and kashida/tatweel
  copy = copy
    .replace(/^\uFEFF/, "")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, "")
    .replace(/\u0640+/g, "")
    // Strip HTML tags if any leaked into tafsir/hadith snippets
    .replace(/<[^>]+>/g, " ")
    // Strip numeric footnote citations like [1] or (12) when isolated
    .replace(/\[\s*\d+\s*\]/g, " ")
    // Normalize quotes & dashes to vocab-safe ASCII/Arabic punctuation
    .replace(/[«»“”„]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[‐‑–—]/g, "-")
    // Preserve existing diacritics as-is; collapse repeated spaces/newlines
    .replace(/\s+/g, " ")
    .trim();

  if (!copy) return "";

  const shortLang = String(lang).toLowerCase().startsWith("ar") ? "ar" : "en";
  if (shortLang === "ar") {
    // Clean spacing around Arabic punctuation without modifying letters or harakat
    copy = copy
      .replace(/\s+([،؛؟.!:])/g, "$1")
      .replace(/([،؛؟.!:])([^\s"'])/g, "$1 $2");
  } else {
    copy = copy
      .replace(/\s+([,;?.!:])/g, "$1")
      .replace(/([,;?.!:])([^\s"'])/g, "$1 $2");
  }

  return copy.replace(/\s+/g, " ").trim();
}

/**
 * Splits long normalized narration text into synthesis-friendly sentence chunks
 * so F5-TTS stays well within WebGPU/WASM memory and latency budgets.
 */
export function chunkSpeechText(normalizedText, maxChars = 150) {
  const clean = String(normalizedText || "").trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const rawSentences = clean
    .split(/(?<=[.!?؟؛\n])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks = [];
  let current = "";

  const pushClause = (piece) => {
    if (!piece) return;
    if (!current) {
      current = piece;
    } else if (current.length + 1 + piece.length <= maxChars) {
      current = `${current} ${piece}`;
    } else {
      chunks.push(current);
      current = piece;
    }
  };

  for (const sentence of rawSentences) {
    if (sentence.length <= maxChars) {
      pushClause(sentence);
      continue;
    }
    const subClauses = sentence.split(/(?<=[,،:])\s+/).filter(Boolean);
    for (const sub of subClauses) {
      if (sub.length <= maxChars) {
        pushClause(sub);
      } else {
        const words = sub.split(/\s+/);
        for (const word of words) {
          if (current.length + 1 + word.length > maxChars && current) {
            chunks.push(current);
            current = word;
          } else {
            current = current ? `${current} ${word}` : word;
          }
        }
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

/**
 * Deterministic 64-bit FNV-1a hex digest for fast pure-JS cache key building.
 */
export function fastHashHex(input) {
  const text = String(input ?? "");
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code ^ (i & 0xff);
    h2 = Math.imul(h2, 0x01000193);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0).toString(16).padStart(8, "0")}_${text.length}`;
}
