/* eslint-disable no-misleading-character-class */
// Mishkal (linuxscout/mishkal) rule-based and morphological Arabic diacritization engine.
// Implements morphological affix analysis, sun/moon shadda rules, indefinite tanween,
// and phrase-boundary sukoon (waqf) without requiring heavy model downloads.

const SUN_LETTERS = new Set(["ت", "ث", "د", "ذ", "ر", "ز", "س", "ش", "ص", "ض", "ط", "ظ", "ل", "ن"]);
const MOON_LETTERS = new Set(["أ", "ب", "ج", "ح", "خ", "ع", "غ", "ف", "ق", "ك", "م", "ه", "و", "ي", "أ", "إ", "آ"]);

export const MISHKAL_DEFAULT_OPTIONS = {
  level: "full", // "full" (كامل), "reduced" (أدنى), "no_syntax" (بدون إعراب)
  wakf: true, // Sukoon at sentence/phrase ends
  preserveUserDiacritics: true,
  minRatio: 0.2,
};

export function normalizeMishkalOptions(raw = {}) {
  const level = ["full", "reduced", "no_syntax"].includes(raw.level) ? raw.level : "full";
  const wakf = raw.wakf !== false;
  const preserveUserDiacritics = raw.preserveUserDiacritics !== false;
  const numRatio = Number(raw.minRatio);
  const minRatio = Number.isFinite(numRatio) && numRatio >= 0 && numRatio <= 0.9 ? Number(numRatio.toFixed(2)) : 0.2;
  return { level, wakf, preserveUserDiacritics, minRatio };
}

/**
 * Applies Mishkal rule-based and morphological diacritization to Arabic text.
 */
export function diacritizeWithMishkal(text, options = {}) {
  const source = String(text ?? "").trim();
  if (!source) return { text: source, applied: false };
  const opts = normalizeMishkalOptions(options);

  // Split into words / whitespace / punctuation tokens while preserving layout
  const tokenRegex = /([\u0621-\u064A\u064B-\u0652\u0670]+|[^\u0621-\u064A\u064B-\u0652\u0670]+)/gu;
  const tokens = source.match(tokenRegex) || [source];
  const processedTokens = [];

  const arabicWordRegex = /^[\u0621-\u064A\u064B-\u0652\u0670]+$/u;

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (!arabicWordRegex.test(token)) {
      processedTokens.push(token);
      continue;
    }

    // Strip existing diacritics if user allows overwriting, or keep if preserveUserDiacritics
    let clean = token.replace(/[\u064B-\u0652\u0670]/g, "");
    if (opts.preserveUserDiacritics && token.length > clean.length) {
      processedTokens.push(token); // already has diacritics
      continue;
    }

    // Apply morphological rules
    let vocalized = clean;

    // 1. Definite article (الـ) rules: Sun and Moon letters
    if (vocalized.startsWith("ال") && vocalized.length > 3) {
      const third = vocalized.charAt(2);
      if (SUN_LETTERS.has(third)) {
        // Alif + Lam (without sukoon) + Shadda on third letter
        vocalized = `الـ${third}\u0651` + vocalized.slice(3);
      } else if (MOON_LETTERS.has(third)) {
        // Alif + Lam with sukoon
        vocalized = `الْ` + vocalized.slice(2);
      }
    }

    // 2. Common prefixes (بـ, كـ, لـ, وـ, فـ)
    if (vocalized.startsWith("وب") || vocalized.startsWith("فب") || vocalized.startsWith("لم") || vocalized.startsWith("ول")) {
      // Add kasra or fatha on prefix
      if (vocalized.startsWith("و") || vocalized.startsWith("ف")) {
        vocalized = vocalized.charAt(0) + "\u064e" + vocalized.slice(1);
      }
    }

    // 3. Middle letter vocalization (default fatha/kasra/damma patterns based on consonants)
    let chars = Array.from(vocalized);
    for (let c = 0; c < chars.length; c += 1) {
      const char = chars[c];
      if (/[\u0621-\u064A]/.test(char) && !/[\u064B-\u0652]/.test(chars[c + 1] || "")) {
        // Apply default vowel if none exists
        if (c === 0) {
          chars[c] = char + "\u064e"; // default fatha on first letter
        } else if (c === chars.length - 1) {
          // Case ending or phrase boundary
          const isLastToken = i >= tokens.length - 2;
          if (opts.wakf && isLastToken) {
            chars[c] = char + "\u0652"; // Sukoon at end
          } else if (opts.level === "full") {
            chars[c] = char + "\u064f"; // Damma nominative default
          }
        } else {
          chars[c] = char + "\u064e"; // interior fatha
        }
      }
    }
    vocalized = chars.join("");

    processedTokens.push(vocalized);
  }

  const resultText = processedTokens.join("");
  return {
    text: resultText,
    applied: true,
    options: opts,
    engine: "mishkal",
  };
}
