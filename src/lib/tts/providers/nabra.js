// Nabra-7M-Distill ONNX provider (`oddadmix/Nabra-7M-Distill-ONNX`, Apache 2.0).
// 7.48M-param Kokoro-style Arabic MSA model at 24 kHz.
// Only includes `af_msa` (Arabic Female MSA), so in male-first Sakina it is registered
// strictly as an optional secondary female voice (never primary, never default).
import { phonemizeWithEspeakWasm } from "./piperPhonemizer.js";

export const NABRA_MAX_PHONEMES = 510;
export const NABRA_STYLE_DIM = 256;

export const NABRA_EXTRA_SYMBOLS = {
  "ʕ": 7,
  "ħ": 8,
};

// Default Kokoro 178-token table from `oddadmix/Nabra-7M-Distill-ONNX/config.json`
export const NABRA_DEFAULT_VOCAB = {
  ";": 1, ":": 2, ",": 3, ".": 4, "!": 5, "?": 6, "—": 9, "…": 10, "\"": 11,
  "(": 12, ")": 13, "“": 14, "”": 15, " ": 16, "̃": 17, "ʣ": 18, "ʥ": 19,
  "ʦ": 20, "ʨ": 21, "ᵝ": 22, "ꭧ": 23, A: 24, I: 25, O: 31, Q: 33, S: 35,
  T: 36, W: 39, Y: 41, "ᵊ": 42, a: 43, b: 44, c: 45, d: 46, e: 47, f: 48,
  h: 50, i: 51, j: 52, k: 53, l: 54, m: 55, n: 56, o: 57, p: 58, q: 59,
  r: 60, s: 61, t: 62, u: 63, v: 64, w: 65, x: 66, y: 67, z: 68, "ɑ": 69,
  "ɐ": 70, "ɒ": 71, "æ": 72, "β": 75, "ɔ": 76, "ɕ": 77, "ç": 78, "ɖ": 80,
  "ð": 81, "ʤ": 82, "ə": 83, "ɚ": 85, "ɛ": 86, "ɜ": 87, "ɟ": 90, "ɡ": 92,
  "ɥ": 99, "ɨ": 101, "ɪ": 102, "ʝ": 103, "ɯ": 110, "ɰ": 111, "ŋ": 112,
  "ɳ": 113, "ɲ": 114, "ɴ": 115, "ø": 116, "ɸ": 118, "θ": 119, "œ": 120,
  "ɹ": 123, "ɾ": 125, "ɻ": 126, "ʁ": 128, "ɽ": 129, "ʂ": 130, "ʃ": 131,
  "ʈ": 132, "ʧ": 133, "ʊ": 135, "ʋ": 136, "ʌ": 138, "ɣ": 139, "ɤ": 140,
  "χ": 142, "ʎ": 143, "ʒ": 147, "ʔ": 148, "ˈ": 156, "ˌ": 157, "ː": 158,
  "ʰ": 162, "ʲ": 164, "↓": 169, "→": 171, "↗": 172, "↘": 173, "ᵻ": 177,
};

const NABRA_PHONEME_FIXUPS = [
  ["\u032A", ""], // combining bridge below (dental)
  ["\u02E4", ""], // pharyngealization marker ˤ
  ["\u0361", ""], // combining double inverted breve tie bar
  ["[", ""],
  ["]", ""],
  ["{", ""],
  ["}", ""],
  // E2M diphthongs / affricates folded to single Kokoro IPA tokens
  ["dʒ", "ʤ"],
  ["tʃ", "ʧ"],
  ["dz", "ʣ"],
  ["ts", "ʦ"],
  ["aɪ", "I"],
  ["aʊ", "W"],
  ["eɪ", "A"],
  ["oʊ", "O"],
  ["əʊ", "Q"],
  ["ɔɪ", "Y"],
];

const SYLLABLE_DOT_RE = /(?<=\S)\.(?=\S)/g;

/**
 * Normalizes eSpeak-NG Arabic IPA output to Nabra-7M-Distill vocab symbols.
 */
export function cleanNabraPhonemes(rawPhonemes) {
  let ps = String(rawPhonemes ?? "").replace(SYLLABLE_DOT_RE, "");
  for (const [from, to] of NABRA_PHONEME_FIXUPS) {
    ps = ps.split(from).join(to);
  }
  return ps.trim();
}

/**
 * Encodes Nabra phoneme string with leading and trailing `0` pad tokens.
 */
export function tokenizeNabraPhonemes(cleanedPhonemes, vocab = NABRA_DEFAULT_VOCAB) {
  const table = { ...vocab, ...NABRA_EXTRA_SYMBOLS };
  const cps = Array.from(String(cleanedPhonemes ?? "")).slice(0, NABRA_MAX_PHONEMES);
  const ids = [0];
  let phonemeCount = 0;
  for (const ch of cps) {
    const id = table[ch];
    if (id !== undefined) {
      ids.push(id);
      phonemeCount += 1;
    }
  }
  ids.push(0);
  return { ids, phonemeCount, rawCharCount: cps.length };
}

export async function synthesizeNabraChunk({
  ort,
  model,
  text,
  speed = 1,
  requestId,
  chunkIndex,
  totalChunks,
  onProgress,
}) {
  const clean = String(text ?? "").trim();
  if (!clean) return new Float32Array(0);

  onProgress?.({
    type: "progress",
    requestId,
    phase: "phonemize",
    chunkIndex,
    totalChunks,
  });

  const ph = await phonemizeWithEspeakWasm({
    text: clean,
    voice: "ar",
    allowMissingPhonemes: true,
  });

  const cleaned = cleanNabraPhonemes(ph.phonemeString);
  const vocab = model.config?.vocab || NABRA_DEFAULT_VOCAB;
  const tokenized = tokenizeNabraPhonemes(cleaned, vocab);
  if (tokenized.ids.length <= 2) {
    return new Float32Array(0);
  }

  onProgress?.({
    type: "progress",
    requestId,
    phase: "synthesize",
    chunkIndex,
    totalChunks,
  });

  const voicePack = model.voicePack;
  const totalRows = Math.max(1, Math.floor(voicePack.length / NABRA_STYLE_DIM));
  const rowIndex = Math.min(Math.max(0, tokenized.rawCharCount - 1), totalRows - 1);
  const styleSlice = voicePack.subarray(
    rowIndex * NABRA_STYLE_DIM,
    (rowIndex + 1) * NABRA_STYLE_DIM
  );

  const clampedSpeed = Math.max(0.5, Math.min(2.0, Number(speed) || 1));
  const feeds = {
    input_ids: new ort.Tensor(
      "int64",
      BigInt64Array.from(tokenized.ids, (v) => BigInt(v)),
      [1, tokenized.ids.length]
    ),
    style: new ort.Tensor("float32", new Float32Array(styleSlice), [1, NABRA_STYLE_DIM]),
    speed: new ort.Tensor("float32", new Float32Array([clampedSpeed]), [1]),
  };

  const out = await model.session.run(feeds);
  const waveTensor = out.waveform || Object.values(out)[0];
  const pcm = waveTensor?.data ? new Float32Array(waveTensor.data) : new Float32Array(0);
  for (const t of Object.values(out)) t?.dispose?.();
  return pcm;
}
