export const LIBTASHKEEL_DEFAULT_OPTIONS = {
  taskeen: "uncertain", // "off" | "uncertain" | "always"
  taskeenThreshold: 0.95, // 0.50 to 0.99 (matches CLI -p 0.95)
  preserveUserDiacritics: true, // respects existing diacritics via diac_inputs hints
  minRatio: 0.2, // threshold to skip already-vocalized text
  maxChars: 360, // chunk split boundary
};

export const LIBTASHKEEL_INPUT_ID_MAP = {
  _: 0,
  " ": 1,
  "#": 2,
  "!": 3,
  '"': 4,
  "(": 5,
  ")": 6,
  "-": 7,
  ".": 8,
  "/": 9,
  ":": 10,
  "[": 11,
  "]": 12,
  "«": 13,
  "»": 14,
  "،": 15,
  "؛": 16,
  "؟": 17,
  "ء": 18,
  "آ": 19,
  "أ": 20,
  "ؤ": 21,
  "إ": 22,
  "ئ": 23,
  "ا": 24,
  "ب": 25,
  "ة": 26,
  "ت": 27,
  "ث": 28,
  "ج": 29,
  "ح": 30,
  "خ": 31,
  "د": 32,
  "ذ": 33,
  "ر": 34,
  "ز": 35,
  "س": 36,
  "ش": 37,
  "ص": 38,
  "ض": 39,
  "ط": 40,
  "ظ": 41,
  "ع": 42,
  "غ": 43,
  "ف": 44,
  "ق": 45,
  "ك": 46,
  "ل": 47,
  "م": 48,
  "ن": 49,
  "ه": 50,
  "و": 51,
  "ى": 52,
  "ي": 53,
};

export const LIBTASHKEEL_HINT_ID_MAP = {
  _: 0,
  "": 1,
  "\u064B": 2,
  "\u064C": 3,
  "\u064D": 4,
  "\u064E": 5,
  "\u064F": 6,
  "\u0650": 7,
  "\u0651\u064B": 8,
  "\u0651\u064C": 9,
  "\u0651\u064D": 10,
  "\u0651\u064E": 11,
  "\u0651\u064F": 12,
  "\u0651\u0650": 13,
  "\u0652": 14,
  "\u0651": 15,
};

export const LIBTASHKEEL_TARGET_ID_MAP = {
  0: "_",
  1: "",
  2: "\u064B",
  3: "\u064C",
  4: "\u064D",
  5: "\u064E",
  6: "\u064F",
  7: "\u0650",
  8: "\u0651\u064B",
  9: "\u0651\u064C",
  10: "\u0651\u064D",
  11: "\u0651\u064E",
  12: "\u0651\u064F",
  13: "\u0651\u0650",
  14: "\u0652",
};

const DIACRITIC_SET = new Set([
  "\u064B",
  "\u064C",
  "\u064D",
  "\u064E",
  "\u064F",
  "\u0650",
  "\u0651",
  "\u0652",
]);

const NORMALIZED_SHADDA_MAP = {
  "\u064E\u0651": "\u0651\u064E",
  "\u064B\u0651": "\u0651\u064B",
  "\u064F\u0651": "\u0651\u064F",
  "\u064C\u0651": "\u0651\u064C",
  "\u0650\u0651": "\u0651\u0650",
  "\u064D\u0651": "\u0651\u064D",
};

const NUMERALS = new Set([
  "0", "1", "2", "3", "4", "5", "6", "7", "8", "9",
  "٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩",
]);

const ARABIC_LETTERS_RE = /[\u0621-\u064A]/g;
const ARABIC_TASHKEEL_RE = /[\u064B-\u0652\u0670]/g;

export function isArabicDiacritized(text, minRatio = 0.2) {
  const source = String(text ?? "");
  const letters = source.match(ARABIC_LETTERS_RE)?.length ?? 0;
  if (letters === 0) return false;
  const marks = source.match(ARABIC_TASHKEEL_RE)?.length ?? 0;
  return marks / letters >= minRatio;
}

export function normalizeLibtashkeelOptions(raw = {}) {
  const taskeen =
    raw.taskeen === "off" || raw.taskeen === false
      ? "off"
      : raw.taskeen === "always"
        ? "always"
        : "uncertain";
  const numThresh = Number(raw.taskeenThreshold ?? raw.prob);
  const taskeenThreshold =
    Number.isFinite(numThresh) && numThresh >= 0.5 && numThresh <= 0.99
      ? Number(numThresh.toFixed(2))
      : 0.95;
  const preserveUserDiacritics = raw.preserveUserDiacritics !== false;
  const numRatio = Number(raw.minRatio);
  const minRatio =
    Number.isFinite(numRatio) && numRatio >= 0 && numRatio <= 0.9
      ? Number(numRatio.toFixed(2))
      : 0.2;
  const numChars = Number(raw.maxChars);
  const maxChars =
    Number.isFinite(numChars) && numChars >= 100 && numChars <= 1000
      ? Math.round(numChars)
      : 360;

  return {
    taskeen,
    taskeenThreshold,
    preserveUserDiacritics,
    minRatio,
    maxChars,
  };
}

/**
 * Returns true if cleanChars[index] is the last Arabic letter of a word
 * (i.e. followed by whitespace, punctuation, numeral marker, or end of text).
 */
export function isCaseEndingLetter(cleanChars, index) {
  const c = cleanChars[index];
  if (!c || !ARABIC_LETTERS_RE.test(c)) return false;
  if (index + 1 >= cleanChars.length) return true;
  const next = cleanChars[index + 1];
  if (next === " " || next === "\n" || next === "\t" || next === "#") return true;
  if (/^[\p{P}\p{S}]$/u.test(next)) return true;
  return false;
}

/**
 * Applies libtashkeel Taskeen (Sukoon on case endings) logic.
 * - "always": all word endings receive a Sukoon (14: \u0652).
 * - "uncertain": word endings receive a Sukoon if the model's confidence is below threshold.
 * - "off": leaves predicted grammatical case endings untouched.
 */
export function applyTaskeenToTargets(cleanChars, targetIds, logits = null, options = {}) {
  const opts = normalizeLibtashkeelOptions(options);
  if (opts.taskeen === "off") {
    return targetIds;
  }

  const resolved = Array.from(targetIds);
  const seqLength = cleanChars.length;
  const sukoonId = 14; // Sukoon \u0652

  for (let i = 0; i < seqLength; i += 1) {
    if (!isCaseEndingLetter(cleanChars, i)) continue;

    const char = cleanChars[i];
    // Alif and Alif Maqsura (ا, ى) do not take sukoon
    if (char === "ا" || char === "ى") continue;

    if (opts.taskeen === "always") {
      resolved[i] = sukoonId;
      continue;
    }

    if (opts.taskeen === "uncertain") {
      let isUncertain = true;
      if (logits && logits.length >= (i + 1) * 15) {
        const offset = i * 15;
        let maxLogit = -Infinity;
        for (let c = 0; c < 15; c += 1) {
          const val = logits[offset + c];
          if (val > maxLogit) maxLogit = val;
        }
        let sumExp = 0;
        for (let c = 0; c < 15; c += 1) {
          sumExp += Math.exp(logits[offset + c] - maxLogit);
        }
        const predClass = Number(targetIds[i]);
        const predLogit = logits[offset + predClass] !== undefined ? logits[offset + predClass] : maxLogit;
        const prob = Math.exp(predLogit - maxLogit) / (sumExp || 1);
        isUncertain = prob < opts.taskeenThreshold;
      }
      if (isUncertain) {
        resolved[i] = sukoonId;
      }
    }
  }

  return resolved;
}

/**
 * Extracts character & hint IDs matching `crates/core/src/lib.rs` in `mush42/libtashkeel`.
 * When `preserveUserDiacritics` is true (default), existing user harakat become hint IDs.
 * When false, hints are cleared (hint ID 1: "") so the model diacritizes from scratch.
 */
export function prepareLibtashkeelInputs(rawText, { preserveUserDiacritics = true } = {}) {
  const source = String(rawText ?? "");
  const chars = Array.from(source);
  const validChars = [];
  const keptFlags = [];

  for (const c of chars) {
    if (DIACRITIC_SET.has(c)) {
      validChars.push(c);
      keptFlags.push("diac");
    } else if (Object.hasOwn(LIBTASHKEEL_INPUT_ID_MAP, c)) {
      validChars.push(c);
      keptFlags.push("keep");
    } else if (NUMERALS.has(c)) {
      validChars.push("#");
      keptFlags.push("keep");
    } else {
      keptFlags.push("pass");
    }
  }

  // Strip leading diacritic chars from validChars stream
  while (validChars.length && DIACRITIC_SET.has(validChars[0])) {
    validChars.shift();
  }

  const cleanChars = [];
  const hints = [];
  let pendingDiac = "";

  for (const c of validChars) {
    if (DIACRITIC_SET.has(c)) {
      pendingDiac += c;
    } else {
      cleanChars.push(c);
      hints.push(pendingDiac);
      pendingDiac = "";
    }
  }
  if (hints.length) {
    hints.shift();
    hints.push(pendingDiac);
  }

  const normalizedHints = hints.map((d) => {
    if (Object.hasOwn(LIBTASHKEEL_HINT_ID_MAP, d)) return d;
    return NORMALIZED_SHADDA_MAP[d] ?? "";
  });

  const seqLength = cleanChars.length;
  const inputIds = new BigInt64Array(seqLength);
  const diacIds = new BigInt64Array(seqLength);
  for (let i = 0; i < seqLength; i += 1) {
    inputIds[i] = BigInt(LIBTASHKEEL_INPUT_ID_MAP[cleanChars[i]] ?? 0);
    diacIds[i] = preserveUserDiacritics
      ? BigInt(LIBTASHKEEL_HINT_ID_MAP[normalizedHints[i]] ?? 1)
      : 1n; // hint ID 1 is empty (no user hint)
  }

  return {
    source,
    chars,
    keptFlags,
    cleanChars,
    normalizedHints,
    inputIds,
    diacIds,
    seqLength,
  };
}

/**
 * Reconstructs the Arabic string with model-predicted diacritics on an in-memory copy,
 * optionally applying Taskeen rules to case endings.
 */
export function applyLibtashkeelTargets(prepared, targetIds, logits = null, options = {}) {
  const processedTargets = applyTaskeenToTargets(prepared.cleanChars, targetIds, logits, options);
  const { chars, keptFlags } = prepared;
  const padId = LIBTASHKEEL_INPUT_ID_MAP._;
  const predicted = [];
  for (let i = 0; i < processedTargets.length; i += 1) {
    const id = Number(processedTargets[i]);
    if (id === padId) continue;
    predicted.push(LIBTASHKEEL_TARGET_ID_MAP[id] ?? "");
  }

  let out = "";
  let pIdx = 0;
  for (let i = 0; i < chars.length; i += 1) {
    const flag = keptFlags[i];
    if (flag === "diac") continue;
    out += chars[i];
    if (flag === "keep") {
      out += predicted[pIdx] ?? "";
      pIdx += 1;
    }
  }
  return out;
}

export function splitIntoLibtashkeelChunks(text, maxChars = 360) {
  const clean = String(text ?? "").trim();
  if (!clean) return [];
  const limit = Math.max(100, Math.min(1000, Number(maxChars) || 360));
  if (clean.length <= limit) return [clean];
  const sentences = clean.split(/(?<=[.!?؟؛\n])\s+/).filter(Boolean);
  const chunks = [];
  let curr = "";
  for (const s of sentences) {
    if (!curr) {
      curr = s;
    } else if (curr.length + 1 + s.length <= limit) {
      curr = `${curr} ${s}`;
    } else {
      chunks.push(curr);
      curr = s;
    }
  }
  if (curr) chunks.push(curr);
  return chunks;
}

/**
 * Restores Arabic tashkeel using the downloaded `libtashkeel` ONNX session.
 * Skips text that is already sufficiently diacritized according to `minRatio`.
 * Supports full taskeen mode (-t), probability threshold (-p), and harakat preservation.
 */
export async function diacritizeWithLibtashkeel({
  ort,
  session,
  text,
  options = {},
  minRatio = null,
}) {
  const opts = normalizeLibtashkeelOptions({
    ...options,
    ...(minRatio !== null && minRatio !== undefined ? { minRatio } : {}),
  });
  const source = String(text ?? "");
  if (!source.trim() || isArabicDiacritized(source, opts.minRatio)) {
    return { text: source, applied: false, options: opts };
  }
  if (!ort || !session) {
    return { text: source, applied: false, options: opts };
  }

  const parts = splitIntoLibtashkeelChunks(source, opts.maxChars);
  const outParts = [];

  for (const part of parts) {
    const prepared = prepareLibtashkeelInputs(part, {
      preserveUserDiacritics: opts.preserveUserDiacritics,
    });
    if (prepared.seqLength === 0) {
      outParts.push(part);
      continue;
    }

    const inputNames = session.inputNames || ["char_inputs", "diac_inputs", "input_lengths"];
    const feeds = {
      [inputNames[0] || "char_inputs"]: new ort.Tensor("int64", prepared.inputIds, [1, prepared.seqLength]),
      [inputNames[1] || "diac_inputs"]: new ort.Tensor("int64", prepared.diacIds, [1, prepared.seqLength]),
      [inputNames[2] || "input_lengths"]: new ort.Tensor(
        "int64",
        BigInt64Array.from([BigInt(prepared.seqLength)]),
        [1]
      ),
    };

    const outputs = await session.run(feeds);
    const predTensor =
      outputs.predictions || outputs[session.outputNames?.[0]] || Object.values(outputs)[0];
    const logitsTensor = outputs.logits || outputs[session.outputNames?.[1]];
    const targetData = predTensor?.data;
    const logitsData = logitsTensor?.data;

    const restored = targetData
      ? applyLibtashkeelTargets(prepared, targetData, logitsData, opts)
      : part;

    for (const t of Object.values(outputs)) t?.dispose?.();
    outParts.push(restored);
  }

  return {
    text: outParts.join(" "),
    applied: true,
    options: opts,
    chunkCount: parts.length,
  };
}