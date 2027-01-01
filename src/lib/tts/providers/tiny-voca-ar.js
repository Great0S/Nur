// Tiny-Voca Arabic v2.1 provider (pure JS port of `oddadmix/tiny-voca-arabic-v2.1`).
// Runs strictly in rule-based MANUAL mode: preserves every caller-supplied tashkeel mark,
// shadda, tanwin, hamza, and dagger alif without inventing diacritics.
// Outputs 24 kHz mono audio directly from the 21.4 MB ONNX graph.
import { resolveTinyVocaVoiceParams } from "../voiceRegistry.js";

const FATHA = "\u064E";
const DAMMA = "\u064F";
const KASRA = "\u0650";
const SUKUN = "\u0652";
const SHADDA = "\u0651";
const FATHATAN = "\u064B";
const DAMMATAN = "\u064C";
const KASRATAN = "\u064D";
const DAGGER = "\u0670";

const SHORT = { [FATHA]: "a", [DAMMA]: "u", [KASRA]: "i" };
const TANWEEN = { [FATHATAN]: "a", [DAMMATAN]: "u", [KASRATAN]: "i" };
const VOCALIC = new Set([FATHA, DAMMA, KASRA, FATHATAN, DAMMATAN, KASRATAN, SUKUN]);
const MARKS = new Set([...VOCALIC, SHADDA, DAGGER]);

const CONS = {
  "ء": "ʔ", "أ": "ʔ", "إ": "ʔ", "ؤ": "ʔ", "ئ": "ʔ",
  "ب": "b", "ت": "t", "ث": "θ", "ج": "dʒ", "ح": "ħ",
  "خ": "x", "د": "d", "ذ": "ð", "ر": "r", "ز": "z",
  "س": "s", "ش": "ʃ", "ص": "sˤ", "ض": "dˤ", "ط": "tˤ",
  "ظ": "ðˤ", "ع": "ʕ", "غ": "ɣ", "ف": "f", "ق": "q",
  "ك": "k", "ل": "l", "م": "m", "ن": "n", "ه": "h",
  "و": "w", "ي": "j", "ة": "t",
};

const SUN = new Set("تثدذرزسشصضطظلن".split(""));
const EMPHATIC = new Set(["sˤ", "dˤ", "tˤ", "ðˤ", "q", "lˤ"]);
const BACKING_BEFORE = new Set(["x", "ɣ", "r"]);
const VOWELS = new Set(["a", "i", "u", "aː", "iː", "uː", "ɑ", "ɑː"]);
const LONG = new Set(["aː", "iː", "uː", "ɑː"]);
const PAUSE_PUNCT = "،,.؟?!:;؛…";
const PUNCT_MAP = {
  "،": ",",
  ",": ",",
  ".": ".",
  "؟": "?",
  "?": "?",
  "!": "!",
  "؛": ";",
  ";": ";",
  ":": ":",
  "…": "…",
};
const SHORTEN = { "aː": "a", "iː": "i", "uː": "u", "ɑː": "ɑ" };
const HELPER_U = new Set(["هم", "أنتم", "لكم", "عليهم", "بكم", "منهم"]);
const DARK_LAM = new Set(["الله", "والله"]);
const PREFIX_DEFAULT = { "و": FATHA, "ف": FATHA, "ب": KASRA, "ك": FATHA, "ل": KASRA };

// Standard orthographic spellings with inherent dagger alif / silent letters (from upstream arabic_rules.py)
const LEXICAL_DEFAULTS = {
  "هذا": "هَٰذَا", "هذه": "هَٰذِهِ", "هذان": "هَٰذَانِ", "هذين": "هَٰذَيْنِ",
  "هؤلاء": "هَٰؤُلَاءِ", "ذلك": "ذَٰلِكَ", "ذلكم": "ذَٰلِكُمْ", "تلك": "تِلْكَ",
  "لكن": "لَٰكِنْ", "لكنه": "لَٰكِنَّهُ", "لكنها": "لَٰكِنَّهَا",
  "لكنني": "لَٰكِنَّنِي", "لكني": "لَٰكِنِّي", "أولئك": "أُولَٰئِكَ",
  "هكذا": "هَٰكَذَا", "الله": "اَللّٰه", "والله": "وَاللّٰهِ",
  "بالله": "بِاللّٰهِ", "لله": "لِلّٰهِ", "الرحمن": "اَلرَّحْمَٰن",
  "إله": "إِلَٰه", "طه": "طٰهٰ", "داود": "دَاوُد", "عمرو": "عَمْرْو",
  "مئة": "مِئَة", "مائة": "مِائَة",
};
const SILENT_POS = { "أولئك": new Set([1]), "عمرو": new Set([3]), "مائة": new Set([1]) };

// Published symbol inventory matching oddadmix/tiny-voca-arabic-v2.1/onnx/model.json
export const TINY_VOCA_AR_SYMBOLS = [
  "<pad>", "<bos>", "<eos>", "<sp>", "<unk>",
  ",", ".", "?", "!", ";", ":", "…",
  "b", "d", "dʒ", "dˤ", "f", "h", "j", "k", "l", "lˤ", "m", "n",
  "q", "r", "s", "sˤ", "t", "tˤ", "w", "x", "z", "ð", "ðˤ", "ħ",
  "ɣ", "ʃ", "ʔ", "ʕ", "θ",
  "a", "i", "u", "aː", "iː", "uː", "ɑ", "ɑː",
];

// Arabic number expansion (ported from upstream `code/numbers.py`)
const ONES = ["صفر", "واحد", "اثنان", "ثلاثة", "أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة"];
const TEENS = [
  "عشرة", "أحد عشر", "اثنا عشر", "ثلاثة عشر", "أربعة عشر",
  "خمسة عشر", "ستة عشر", "سبعة عشر", "ثمانية عشر", "تسعة عشر",
];
const TENS = ["", "", "عشرون", "ثلاثون", "أربعون", "خمسون", "ستون", "سبعون", "ثمانون", "تسعون"];
const HUNDREDS = [
  "", "مائة", "مئتان", "ثلاثمائة", "أربعمائة",
  "خمسمائة", "ستمائة", "سبعمائة", "ثمانمائة", "تسعمائة",
];
const SCALES = [
  [1e9, "مليار", "ملياران", "مليارات"],
  [1e6, "مليون", "مليونان", "ملايين"],
  [1000, "ألف", "ألفان", "آلاف"],
];

function normalizeDigits(text) {
  return String(text || "").replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (ch) => {
    const code = ch.charCodeAt(0);
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  });
}

function below1000(n) {
  const parts = [];
  const h = Math.floor(n / 100);
  const rest = n % 100;
  if (h) parts.push(HUNDREDS[h]);
  if (rest) {
    if (rest < 10) parts.push(ONES[rest]);
    else if (rest < 20) parts.push(TEENS[rest - 10]);
    else {
      const t = Math.floor(rest / 10);
      const o = rest % 10;
      parts.push(o ? `${ONES[o]} و${TENS[t]}` : TENS[t]);
    }
  }
  return parts.join(" و");
}

export function arabicNumberWords(num) {
  let n = Math.floor(Math.abs(Number(num)));
  if (!Number.isFinite(n)) return "";
  if (n === 0) return ONES[0];
  if (n >= 1e12) {
    return String(n)
      .split("")
      .map((d) => ONES[Number(d)])
      .join(" ");
  }
  const parts = [];
  for (const [value, one, two, few] of SCALES) {
    const k = Math.floor(n / value);
    n %= value;
    if (!k) continue;
    if (k === 1) parts.push(one);
    else if (k === 2) parts.push(two);
    else if (k <= 10) parts.push(`${below1000(k)} ${few}`);
    else parts.push(`${below1000(k)} ${one}`);
  }
  if (n) parts.push(below1000(n));
  return parts.join(" و");
}

export function expandArabicNumbers(text) {
  const norm = normalizeDigits(text);
  return norm.replace(/(-?)(\d{1,3}(?:[,٬]\d{3})+|\d+)(?:[.٫](\d+))?(\s*[%٪])?/g, (full, sign, intPart, frac, pct) => {
    const cleanInt = intPart.replace(/[,٬]/g, "");
    const parts = [];
    if (sign === "-") parts.push("سالب");
    parts.push(arabicNumberWords(Number(cleanInt)));
    if (frac) {
      parts.push("فاصلة");
      parts.push(
        frac
          .split("")
          .map((d) => ONES[Number(d)])
          .join(" ")
      );
    }
    if (pct) parts.push("في المائة");
    return ` ${parts.join(" ")} `;
  });
}

function isArabicLetter(ch) {
  return ch === "ٱ" || (ch >= "ء" && ch <= "ي" && ch !== "ـ");
}

function normalizeArabicUnicode(text) {
  let out = "";
  for (const ch of String(text || "")) {
    const cp = ch.codePointAt(0);
    if ((cp >= 0xfb50 && cp <= 0xfdff) || (cp >= 0xfe70 && cp <= 0xfefc)) {
      out += ch.normalize("NFKC");
    } else {
      out += ch;
    }
  }
  return out.normalize("NFC");
}

function parseLetters(word) {
  const res = [];
  for (const ch of word) {
    if (isArabicLetter(ch)) {
      res.push([ch, new Set()]);
    } else if (MARKS.has(ch) && res.length) {
      res[res.length - 1][1].add(ch);
    }
  }
  return res;
}

function stripMarks(str) {
  let out = "";
  for (const ch of str) {
    if (!MARKS.has(ch)) out += ch;
  }
  return out;
}

function supportsFathatan(base, marks, idx, graphemes) {
  if ((base !== "ا" && base !== "ى") || idx === 0) return false;
  return marks.has(FATHATAN) || graphemes[idx - 1][1].has(FATHATAN);
}

function canonicalFathatan(graphemes) {
  const copy = graphemes.map(([b, m]) => [b, new Set(m)]);
  for (let i = 0; i < copy.length; i += 1) {
    const [base, marks] = copy[i];
    if (!supportsFathatan(base, marks, i, copy)) continue;
    copy[i - 1][1].add(FATHATAN);
    marks.delete(FATHATAN);
  }
  return copy;
}

function readShortVowel(marks, fallback = null) {
  if (marks.has(SUKUN)) return null;
  if (marks.has(DAGGER)) return "aː";
  for (const [m, s] of Object.entries(SHORT)) {
    if (marks.has(m)) return s;
  }
  return fallback;
}

function lexicalGraphemes(word) {
  const graphemes = canonicalFathatan(parseLetters(word));
  const key = graphemes.map(([b]) => (b === "ٱ" ? "ا" : b)).join("");
  if (!(key in LEXICAL_DEFAULTS)) return { key, graphemes };
  const defaults = parseLetters(LEXICAL_DEFAULTS[key]);
  for (let i = 0; i < graphemes.length && i < defaults.length; i += 1) {
    const marks = graphemes[i][1];
    const hints = defaults[i][1];
    const hasVowel = [...VOCALIC].some((m) => marks.has(m)) || marks.has(DAGGER);
    if (!hasVowel) {
      for (const h of hints) marks.add(h);
    } else if (marks.has(FATHA) && hints.has(DAGGER)) {
      marks.add(DAGGER);
    }
  }
  return { key, graphemes };
}

function splitPhrases(text) {
  const cleaned = normalizeArabicUnicode(expandArabicNumbers(text)).replace(/\s+/g, " ").trim();
  const re = new RegExp(`([${PAUSE_PUNCT.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}]+)`);
  const parts = cleaned.split(re);
  const out = [];
  for (let i = 0; i < parts.length; i += 2) {
    const ph = (parts[i] || "").trim();
    const pu = parts[i + 1] ? parts[i + 1][0] : "";
    if (ph) out.push([ph, pu]);
    else if (pu && out.length && !out[out.length - 1][1]) {
      out[out.length - 1][1] = pu;
    }
  }
  return out;
}

function wordPhones(word, phraseInitial, atPause) {
  const { key, graphemes } = lexicalGraphemes(word);
  if (!graphemes.length) return { phones: [], wasl: false };

  const bases = graphemes.map(([b]) => (b === "ٱ" ? "ا" : b)).join("");
  const out = [];
  let i = 0;
  let wasl = false;

  // Proclitic + definite article handling (و/ف + ب/ك + ال / لل)
  let offset = bases.startsWith("و") || bases.startsWith("ف") ? 1 : 0;
  if (bases[offset] === "ب" || bases[offset] === "ك") offset += 1;
  const contracted = bases.slice(offset).startsWith("لل");
  const hasArticle = (contracted || bases.slice(offset).startsWith("ال")) && graphemes.length > offset + 2;

  if (hasArticle) {
    // Check form-VIII verb (e.g., الْتَقَى) where lam has explicit sukun before unshadda'd sun letter
    const isWaslVerb =
      !contracted &&
      offset === 0 &&
      (graphemes[0][0] === "ا" || graphemes[0][0] === "ٱ") &&
      graphemes[1][0] === "ل" &&
      graphemes[1][1].has(SUKUN) &&
      SUN.has(graphemes[2][0]) &&
      graphemes[2][0] !== "ل" &&
      !graphemes[2][1].has(SHADDA);

    if (isWaslVerb) {
      wasl = true;
      if (phraseInitial) {
        out.push(["ʔ", false], ["i", false]);
      }
      i = 1;
    } else {
      for (let p = 0; p < offset + (contracted ? 1 : 0); p += 1) {
        const [b, m] = graphemes[p];
        if (CONS[b]) {
          out.push([CONS[b], false]);
          const v = readShortVowel(m, SHORT[PREFIX_DEFAULT[b]] || "a");
          if (v) out.push([v, false]);
        }
      }
      wasl = offset === 0 && !contracted;
      if (wasl && phraseInitial) {
        out.push(["ʔ", false]);
        const v = readShortVowel(graphemes[0][1], "a");
        if (v) out.push([v, false]);
      }
      i = offset + 2;
      const [afterBase, afterMarks] = graphemes[i];
      if (key === "لله") {
        out.push(["l", false], ["l", false]);
        const v = readShortVowel(graphemes[i - 1][1], "aː");
        if (v) out.push([v, false]);
      } else if (SUN.has(afterBase)) {
        if (DARK_LAM.has(key) && afterBase === "ل") {
          out.push(["l", false]);
        } else {
          afterMarks.add(SHADDA);
        }
      } else {
        out.push(["l", false]);
      }
    }
  } else if (graphemes[0][0] === "ا" || graphemes[0][0] === "ٱ") {
    wasl = true;
    i = 1;
    if (phraseInitial) {
      out.push(["ʔ", false]);
      const def =
        graphemes.length > 2 && graphemes[1][1].has(SUKUN) && graphemes[2][1].has(DAMMA)
          ? "u"
          : "i";
      const v = readShortVowel(graphemes[0][1], def);
      if (v) out.push([v, false]);
    }
  }

  const silent = SILENT_POS[key];
  while (i < graphemes.length) {
    const [base, marks] = graphemes[i];
    const prev = out.length ? out[out.length - 1][0] : "";
    let last = i === graphemes.length - 1;
    if (i === graphemes.length - 2) {
      last =
        supportsFathatan(graphemes[i + 1][0], graphemes[i + 1][1], i + 1, graphemes) ||
        Boolean(silent?.has(i + 1));
    }
    if (silent?.has(i) && !marks.has(SHADDA) && !marks.has(DAGGER) && ![...VOCALIC].some((m) => m !== SUKUN && marks.has(m))) {
      i += 1;
      continue;
    }

    if (base === "ا" || base === "ى") {
      if (supportsFathatan(base, marks, i, graphemes)) {
        // Silent support letter
      } else if (prev === "a" || prev === "ɑ") {
        out[out.length - 1] = ["aː", false];
      } else if (prev === "aː") {
        // Already supplied by dagger alif
      } else if (base === "ا" && last && i > 0 && graphemes[i - 1][0] === "و" && (prev === "uː" || prev === "w")) {
        // Silent orthographic alif after plural waw
      } else {
        out.push(["aː", false]);
      }
    } else if (base === "آ") {
      out.push(["ʔ", false], ["aː", false]);
    } else if (
      (base === "و" || base === "ي") &&
      ![...marks].some((m) => m in SHORT || m in TANWEEN || m === SHADDA || m === DAGGER) &&
      prev === (base === "و" ? "u" : "i")
    ) {
      out[out.length - 1] = [base === "و" ? "uː" : "iː", false];
    } else if (base === "ة" && last && atPause) {
      if (!VOWELS.has(prev)) out.push(["a", false]);
    } else {
      let cons = CONS[base];
      if (!cons) {
        i += 1;
        continue;
      }
      if (base === "ل" && DARK_LAM.has(key)) cons = "lˤ";
      out.push([cons, false]);
      if (marks.has(SHADDA) && !(base === "ل" && DARK_LAM.has(key))) {
        out.push([cons, false]);
      }
      let tanween = null;
      for (const [m, s] of Object.entries(TANWEEN)) {
        if (marks.has(m)) {
          tanween = s;
          break;
        }
      }
      if (tanween) {
        if (last && atPause) {
          if (tanween === "a") out.push(["aː", false]);
        } else {
          out.push([tanween, last], ["n", last]);
        }
      } else {
        let sound = readShortVowel(marks);
        if (key === "داود" && i === 2 && sound === "u") sound = "uː";
        if (sound && !(last && atPause && (sound === "a" || sound === "i" || sound === "u"))) {
          out.push([sound, last && (sound === "a" || sound === "i" || sound === "u")]);
        }
      }
    }
    i += 1;
  }

  return { phones: out, wasl };
}

function linkWasl(prevPhones, currPhones, prevWord) {
  if (!prevPhones.length) return;
  const [tail, opt] = prevPhones[prevPhones.length - 1];
  if (tail in SHORTEN) {
    prevPhones[prevPhones.length - 1] = [SHORTEN[tail], false];
  } else if (!VOWELS.has(tail)) {
    const bare = stripMarks(prevWord);
    const helper = HELPER_U.has(bare) ? "u" : bare === "من" ? "a" : "i";
    prevPhones.push([helper, false]);
  } else if (opt) {
    prevPhones[prevPhones.length - 1] = [tail, false];
  }
  if (prevPhones[prevPhones.length - 1][0] === "i") {
    for (let k = 0; k < currPhones.length; k += 1) {
      if (currPhones[k][0] === "lˤ") currPhones[k][0] = "l";
    }
  }
}

function applyEmphasis(seq) {
  const out = [...seq];
  for (let k = 0; k < out.length; k += 1) {
    if (out[k] !== "a" && out[k] !== "aː") continue;
    const prev = k > 0 ? out[k - 1] : "";
    const next = k + 1 < out.length ? out[k + 1] : "";
    if (EMPHATIC.has(prev) || BACKING_BEFORE.has(prev) || EMPHATIC.has(next)) {
      out[k] = out[k] === "a" ? "ɑ" : "ɑː";
    }
  }
  return out;
}

function syllableStress(phones) {
  const vidx = [];
  for (let k = 0; k < phones.length; k += 1) {
    if (VOWELS.has(phones[k])) vidx.push(k);
  }
  if (!vidx.length) return -1;
  const syl = vidx.map((k, j) => {
    const coda = Math.max(0, j + 1 < vidx.length ? vidx[j + 1] - k - 2 : phones.length - k - 1);
    const isLong = LONG.has(phones[k]);
    const w = !isLong && coda === 0 ? 1 : (isLong ? 1 : 0) + coda === 1 ? 2 : 3;
    return [k, w];
  });
  if (syl.length === 1) return syl[0][0];
  if (syl[syl.length - 1][1] === 3) return syl[syl.length - 1][0];
  if (syl[syl.length - 2][1] >= 2 || syl.length === 2) return syl[syl.length - 2][0];
  return syl[syl.length - 3][0];
}

/**
 * Pure-JS MSA phonemizer matching `oddadmix/tiny-voca-arabic-v2.1` symbol inventory.
 * Never invents Arabic diacritics; only reads marks supplied in `rawText` plus
 * standard orthographic defaults (e.g., هذا, الله, الرحمن, ذلك, لكن).
 */
export function phonemizeTinyVocaArabic(rawText, symbolList = TINY_VOCA_AR_SYMBOLS) {
  const symbolToId = new Map(symbolList.map((s, idx) => [s, idx]));
  const unkId = symbolToId.get("<unk>") ?? 4;
  const phrases = splitPhrases(rawText);
  const symbols = ["<bos>"];
  const stress = [0];

  for (const [phrase, punct] of phrases) {
    const rawWords = phrase
      .split(/\s+/)
      .filter((w) => {
        if (!w) return false;
        for (let idx = 0; idx < w.length; idx += 1) {
          const ch = w[idx];
          if (!isArabicLetter(ch) && !MARKS.has(ch) && ch !== "\u0640") return false;
        }
        return true;
      });
    const sounded = [];
    for (let i = 0; i < rawWords.length; i += 1) {
      const w = rawWords[i].replace(/\u0640+/g, "");
      const { phones, wasl } = wordPhones(w, sounded.length === 0, i === rawWords.length - 1);
      if (phones.length) {
        if (wasl && sounded.length) {
          const prev = sounded[sounded.length - 1];
          linkWasl(prev.phones, phones, prev.word);
        }
        sounded.push({ word: w, phones });
      }
    }
    for (let i = 0; i < sounded.length; i += 1) {
      if (i > 0) {
        symbols.push("<sp>");
        stress.push(0);
      }
      const sounds = applyEmphasis(sounded[i].phones.map((p) => p[0]));
      const stressedIdx = syllableStress(sounds);
      for (let k = 0; k < sounds.length; k += 1) {
        symbols.push(sounds[k]);
        stress.push(k === stressedIdx ? 1 : 0);
      }
    }
    if (sounded.length && punct && PUNCT_MAP[punct]) {
      symbols.push(PUNCT_MAP[punct]);
      stress.push(0);
    }
  }

  if (symbols.length <= 1) {
    return { symbols: [], ids: new BigInt64Array(0), stress: new BigInt64Array(0) };
  }
  symbols.push("<eos>");
  stress.push(0);

  const ids = symbols.map((s) => BigInt(symbolToId.has(s) ? symbolToId.get(s) : unkId));
  return {
    symbols,
    ids: BigInt64Array.from(ids),
    stress: BigInt64Array.from(stress.map((s) => BigInt(s))),
  };
}

function disposeTensor(t) {
  try {
    t?.dispose?.();
  } catch {
    /* ignore */
  }
}

export async function synthesizeTinyVocaArabicChunk({
  ort,
  model,
  voiceId = "am6",
  text,
  speed = 1.0,
  pitchShift = null,
  pitchShiftSemitones = null,
  pitchRange = null,
  requestId,
  chunkIndex = 1,
  totalChunks = 1,
  onProgress,
}) {
  const symbolList = model.config?.symbols || TINY_VOCA_AR_SYMBOLS;
  const maxTokens = Number(model.config?.max_tokens || 512);
  const ph = phonemizeTinyVocaArabic(text, symbolList);
  if (!ph.ids.length) return new Float32Array(0);

  const len = Math.min(ph.ids.length, maxTokens);
  const idsSlice = len === ph.ids.length ? ph.ids : ph.ids.subarray(0, len);
  const stressSlice = len === ph.stress.length ? ph.stress : ph.stress.subarray(0, len);
  const resolved = resolveTinyVocaVoiceParams(voiceId, {
    pitchShiftSemitones,
    pitchRange,
  });
  const effectivePitchShift =
    pitchShift !== null && pitchShift !== undefined
      ? Number(pitchShift) || 0
      : resolved.pitchShiftLogF0;
  const effectivePitchRange = resolved.pitchRange;
  const safeSpeed = Math.max(0.5, Math.min(2.0, Number(speed) || 1.0));

  onProgress?.({
    type: "progress",
    requestId,
    phase: "ode",
    step: 1,
    totalSteps: 1,
    chunkIndex,
    totalChunks,
  });

  const tokensTensor = new ort.Tensor("int64", idsSlice, [1, len]);
  const stressTensor = new ort.Tensor("int64", stressSlice, [1, len]);
  const voiceTensor = new ort.Tensor("int64", BigInt64Array.from([BigInt(resolved.voiceIndex)]), [1]);
  const speedTensor = new ort.Tensor("float32", Float32Array.from([safeSpeed]), [1]);
  const pitchShiftTensor = new ort.Tensor("float32", Float32Array.from([effectivePitchShift]), [1]);
  const pitchRangeTensor = new ort.Tensor("float32", Float32Array.from([effectivePitchRange]), [1]);

  let out = null;
  try {
    out = await model.session.run({
      tokens: tokensTensor,
      stress: stressTensor,
      voice: voiceTensor,
      speed: speedTensor,
      pitch_shift: pitchShiftTensor,
      pitch_range: pitchRangeTensor,
    });
    const audio = out.audio?.data;
    return audio && audio.length ? new Float32Array(audio) : new Float32Array(0);
  } finally {
    disposeTensor(tokensTensor);
    disposeTensor(stressTensor);
    disposeTensor(voiceTensor);
    disposeTensor(speedTensor);
    disposeTensor(pitchShiftTensor);
    disposeTensor(pitchRangeTensor);
    for (const t of Object.values(out || {})) disposeTensor(t);
  }
}
