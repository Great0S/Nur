// On-device Arabic diacritic restoration preprocessor using `mush42/libtashkeel`
// (MIT / Apache-2.0, ~4.79 MB ONNX model).
// Runs inside the existing ORT Web Worker ONLY on an in-memory copy of non-Quranic text
// when the user has downloaded libtashkeel and enabled automatic tashkeel, and skips text
// that is already adequately diacritized (preserving any user-supplied harakat via `diac_ids`).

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

/**
 * Returns true if the text already has enough Arabic diacritics to pronounce reliably.
 */
export function isArabicDiacritized(text, minRatio = 0.2) {
  const source = String(text ?? "");
  const letters = source.match(ARABIC_LETTERS_RE)?.length ?? 0;
  if (letters === 0) return false;
  const marks = source.match(ARABIC_TASHKEEL_RE)?.length ?? 0;
  return marks / letters >= minRatio;
}

/**
 * Extracts character & hint IDs matching `crates/core/src/lib.rs` in `mush42/libtashkeel`.
 * Existing user-supplied diacritics become hint IDs in `diac_ids` so they are respected.
 */
export function prepareLibtashkeelInputs(rawText) {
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
    diacIds[i] = BigInt(LIBTASHKEEL_HINT_ID_MAP[normalizedHints[i]] ?? 1);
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
 * Reconstructs the Arabic string with model-predicted diacritics on an in-memory copy.
 */
export function applyLibtashkeelTargets(prepared, targetIds) {
  const { chars, keptFlags } = prepared;
  const padId = LIBTASHKEEL_INPUT_ID_MAP._;
  const predicted = [];
  for (let i = 0; i < targetIds.length; i += 1) {
    const id = Number(targetIds[i]);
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

function splitIntoLibtashkeelChunks(text, maxChars = 360) {
  const clean = String(text ?? "").trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];
  const sentences = clean.split(/(?<=[.!?؟؛\n])\s+/).filter(Boolean);
  const chunks = [];
  let curr = "";
  for (const s of sentences) {
    if (!curr) {
      curr = s;
    } else if (curr.length + 1 + s.length <= maxChars) {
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
 * Skips text that is already sufficiently diacritized.
 */
export async function diacritizeWithLibtashkeel({ ort, session, text, minRatio = 0.2 }) {
  const source = String(text ?? "");
  if (!source.trim() || isArabicDiacritized(source, minRatio)) {
    return { text: source, applied: false };
  }
  if (!ort || !session) {
    return { text: source, applied: false };
  }

  const parts = splitIntoLibtashkeelChunks(source, 360);
  const outParts = [];

  for (const part of parts) {
    const prepared = prepareLibtashkeelInputs(part);
    if (prepared.seqLength === 0) {
      outParts.push(part);
      continue;
    }

    const inputNames = session.inputNames || ["input_ids", "diac_ids", "input_length"];
    const feeds = {
      [inputNames[0] || "input_ids"]: new ort.Tensor("int64", prepared.inputIds, [1, prepared.seqLength]),
      [inputNames[1] || "diac_ids"]: new ort.Tensor("int64", prepared.diacIds, [1, prepared.seqLength]),
      [inputNames[2] || "input_length"]: new ort.Tensor(
        "int64",
        BigInt64Array.from([BigInt(prepared.seqLength)]),
        [1]
      ),
    };

    const outputs = await session.run(feeds);
    const outName = session.outputNames?.[0] || Object.keys(outputs)[0];
    const targetData = outputs[outName]?.data;
    const restored = targetData ? applyLibtashkeelTargets(prepared, targetData) : part;
    for (const t of Object.values(outputs)) t?.dispose?.();
    outParts.push(restored);
  }

  return { text: outParts.join(" "), applied: true };
}
