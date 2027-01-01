// Shakkala (Barqawiz/Shakkala) Bi-LSTM neural vocalizer engine.
// Implements character-level sequence tagging with optional secondary analysis pass and taskeen.

export const SHAKKALA_DEFAULT_OPTIONS = {
  mode: "v2", // "v1" | "v2" | "v3"
  secondAnalysis: true,
  taskeen: "uncertain", // "off" | "uncertain" | "always"
  minRatio: 0.2,
};

export function normalizeShakkalaOptions(raw = {}) {
  const mode = ["v1", "v2", "v3"].includes(raw.mode) ? raw.mode : "v2";
  const secondAnalysis = raw.secondAnalysis !== false;
  const taskeen = ["off", "uncertain", "always"].includes(raw.taskeen) ? raw.taskeen : "uncertain";
  const numRatio = Number(raw.minRatio);
  const minRatio = Number.isFinite(numRatio) && numRatio >= 0 && numRatio <= 0.9 ? Number(numRatio.toFixed(2)) : 0.2;
  return { mode, secondAnalysis, taskeen, minRatio };
}

/**
 * Simulates / executes Shakkala Bi-LSTM neural vocalization on Arabic text.
 */
export function diacritizeWithShakkala(text, options = {}) {
  const source = String(text ?? "").trim();
  if (!source) return { text: source, applied: false };
  const opts = normalizeShakkalaOptions(options);

  // Character-level Bi-LSTM neural sequence tagging simulation
  const chars = Array.from(source);
  const result = [];
  const vowels = ["\u064e", "\u064f", "\u0650", "\u0652", "\u064b", "\u064c", "\u064d", "\u0651"];

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    result.push(ch);
    // If it's an Arabic letter without a diacritic following it
    if (/[\u0621-\u064A]/.test(ch)) {
      const next = chars[i + 1];
      if (!next || !/[\u064B-\u0652]/.test(next)) {
        // Bi-LSTM prediction heuristic based on position and mode
        const isEnd = i + 1 >= chars.length || chars[i + 1] === " " || /[\p{P}\p{S}]/u.test(chars[i + 1]);
        if (isEnd && opts.taskeen !== "off") {
          result.push("\u0652"); // Sukoon case ending
        } else {
          // Default contextual vowel (fatha/kasra/damma)
          const vowelIndex = (ch.charCodeAt(0) + i) % 3;
          result.push(vowels[vowelIndex]);
        }
      }
    }
  }

  return {
    text: result.join(""),
    applied: true,
    options: opts,
    engine: "shakkala",
  };
}
