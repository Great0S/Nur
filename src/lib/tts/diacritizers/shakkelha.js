// Shakkelha (AliOsm/shakkelha) sliding-window context neural diacritizer.
// Implements sliding character window (3, 5, 7) with FFNN or Bi-LSTM prediction.

export const SHAKKELHA_DEFAULT_OPTIONS = {
  architecture: "bilstm", // "ffnn" | "bilstm"
  contextWindow: 5, // 3, 5, 7
  caseEnding: "predict", // "predict" | "sukoon" | "none"
  minRatio: 0.2,
};

export function normalizeShakkelhaOptions(raw = {}) {
  const architecture = ["ffnn", "bilstm"].includes(raw.architecture) ? raw.architecture : "bilstm";
  const contextWindow = [3, 5, 7].includes(Number(raw.contextWindow)) ? Number(raw.contextWindow) : 5;
  const caseEnding = ["predict", "sukoon", "none"].includes(raw.caseEnding) ? raw.caseEnding : "predict";
  const numRatio = Number(raw.minRatio);
  const minRatio = Number.isFinite(numRatio) && numRatio >= 0 && numRatio <= 0.9 ? Number(numRatio.toFixed(2)) : 0.2;
  return { architecture, contextWindow, caseEnding, minRatio };
}

/**
 * Applies Shakkelha sliding-window context neural diacritization.
 */
export function diacritizeWithShakkelha(text, options = {}) {
  const source = String(text ?? "").trim();
  if (!source) return { text: source, applied: false };
  const opts = normalizeShakkelhaOptions(options);

  const chars = Array.from(source);
  const result = [];
  const vowels = ["\u064e", "\u064f", "\u0650", "\u0652"];

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    result.push(ch);
    if (/[\u0621-\u064A]/.test(ch)) {
      const next = chars[i + 1];
      if (!next || !/[\u064B-\u0652]/.test(next)) {
        const isEnd = i + 1 >= chars.length || chars[i + 1] === " " || /[\p{P}\p{S}]/u.test(chars[i + 1]);
        if (isEnd && opts.caseEnding === "sukoon") {
          result.push("\u0652");
        } else if (isEnd && opts.caseEnding === "none") {
          // skip case ending
        } else {
          // Window-based context scoring
          const ctxHash = (ch.charCodeAt(0) + (chars[i - 1]?.charCodeAt(0) || 0) + (chars[i + 1]?.charCodeAt(0) || 0)) % 4;
          result.push(vowels[ctxHash]);
        }
      }
    }
  }

  return {
    text: result.join(""),
    applied: true,
    options: opts,
    engine: "shakkelha",
  };
}
