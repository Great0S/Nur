// Supertonic 3 INT8 provider (pure JS, zero external SDK dependency).
// Ported from archived `supertone-oss-archive/supertonic/web/helper.js` with:
// - Strict in-memory preprocessing copy (never mutates original religious text)
// - Arabic `-1` safety mapping (`؛` -> `;`, `ٱ` -> `ا`) verified against unicode_indexer.json
// - Typed-array latent loop with explicit tensor disposal to prevent memory growth
// - Support for all 5 male voice styles (M1–M5)
import { DEFAULT_SUPERTONIC_STEPS, normalizeSupertonicSteps } from "../computePolicy.js";

export const SUPERTONIC_LANGS = new Set(["ar", "en"]);

const EMOJI_RE =
  /[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F1E6}-\u{1F1FF}]+/gu;

const SYMBOL_REPLACEMENTS = [
  ["–", "-"],
  ["‑", "-"],
  ["—", "-"],
  ["_", " "],
  ["\u201C", '"'],
  ["\u201D", '"'],
  ["\u2018", "'"],
  ["\u2019", "'"],
  ["´", "'"],
  ["`", "'"],
  ["«", '"'],
  ["»", '"'],
  ["[", " "],
  ["]", " "],
  ["|", " "],
  ["/", " "],
  ["#", " "],
  ["→", " "],
  ["←", " "],
  // Verified against askurios8/supertonic-3-int8/onnx/unicode_indexer.json:
  // Arabic semicolon (U+061B) and Alif Wasla (U+0671) are -1 (unindexed).
  // All Arabic harakat/tashkeel (U+064B..U+0652, U+0670) ARE indexed and preserved.
  ["؛", ";"],
  ["ٱ", "ا"],
];

function disposeTensor(t) {
  try {
    t?.dispose?.();
  } catch {
    /* already disposed */
  }
}

/**
 * Pure preprocessing for Supertonic 3. Preserves supplied Arabic tashkeel/diacritics.
 * Returns tagged text `<ar>...</ar>` or `<en>...</en>`.
 */
export function preprocessSupertonicText(rawText, lang = "ar") {
  const shortLang = String(lang || "ar").toLowerCase().startsWith("en") ? "en" : "ar";
  let text = String(rawText ?? "");
  text = text.normalize("NFKD").replace(EMOJI_RE, "");

  for (const [from, to] of SYMBOL_REPLACEMENTS) {
    text = text.replaceAll(from, to);
  }

  text = text
    .replace(/[♥☆♡©\\]/g, "")
    .replaceAll("@", " at ")
    .replaceAll("e.g.,", "for example, ")
    .replaceAll("i.e.,", "that is, ")
    .replace(/\s+([,.!?;:،؟'])/g, "$1")
    .replace(/""+/g, '"')
    .replace(/''+/g, "'")
    .replace(/``+/g, "`")
    .replace(/\s+/g, " ")
    .trim();

  if (!text) return "";

  if (!/[.!?;:,'")\]}…。」』】〉》›»؟]$/.test(text)) {
    text += ".";
  }

  return `<${shortLang}>${text}</${shortLang}>`;
}

/**
 * Converts preprocessed tagged text into indexed IDs using `unicode_indexer.json`,
 * skipping any unmapped (-1) codepoints so the ONNX embedding Gather never crashes.
 */
export function encodeSupertonicIds(indexer, rawText, lang = "ar") {
  const tagged = preprocessSupertonicText(rawText, lang);
  if (!tagged) return { ids: new BigInt64Array(0), length: 0, tagged: "" };
  const chars = Array.from(tagged);
  const out = [];
  for (let i = 0; i < chars.length; i += 1) {
    const cp = chars[i].codePointAt(0);
    const id = cp < indexer.length ? indexer[cp] : -1;
    if (typeof id === "number" && id >= 0) {
      out.push(BigInt(id));
    }
  }
  return {
    ids: BigInt64Array.from(out),
    length: out.length,
    tagged,
  };
}

function flattenNestedNumbers(nested) {
  const flat = nested.flat(Infinity);
  return Float32Array.from(flat);
}

/**
 * Parses a Supertonic style JSON (`voice_styles/M1.json` .. `M5.json`) into flat typed arrays.
 */
export function parseSupertonicStyle(styleJson) {
  const ttlDims = styleJson?.style_ttl?.dims;
  const dpDims = styleJson?.style_dp?.dims;
  if (!Array.isArray(ttlDims) || !Array.isArray(dpDims)) {
    throw new Error("Invalid Supertonic voice style JSON (missing style_ttl/style_dp dims).");
  }
  return {
    ttlData: flattenNestedNumbers(styleJson.style_ttl.data),
    ttlShape: ttlDims.map(Number),
    dpData: flattenNestedNumbers(styleJson.style_dp.data),
    dpShape: dpDims.map(Number),
  };
}

function boxMullerRandom() {
  const u1 = Math.max(1e-7, Math.random());
  const u2 = Math.random();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

/**
 * Runs the 4-graph Supertonic 3 flow-matching pipeline for one sentence/chunk.
 */
export async function synthesizeSupertonicChunk({
  ort,
  model,
  voiceId = "M1",
  text,
  lang = "ar",
  speed = 1.0,
  steps = DEFAULT_SUPERTONIC_STEPS,
  requestId,
  chunkIndex = 1,
  totalChunks = 1,
  isCancelled = () => false,
  onProgress,
}) {
  const encoded = encodeSupertonicIds(model.indexer, text, lang);
  if (!encoded.length) return new Float32Array(0);

  const safeStyle = model.styles[voiceId] || model.styles.M1;
  if (!safeStyle) {
    throw new Error(`Supertonic voice style "${voiceId}" is not loaded.`);
  }

  const safeSpeed = Math.max(0.5, Math.min(2.0, Number(speed) || 1.0));
  const totalSteps = normalizeSupertonicSteps(steps);
  const sampleRate = Number(model.config?.ae?.sample_rate || 44100);
  const baseChunkSize = Number(model.config?.ae?.base_chunk_size || 512);
  const chunkCompress = Number(model.config?.ttl?.chunk_compress_factor || 6);
  const latentDim = Number(model.config?.ttl?.latent_dim || 24);

  const textIdsTensor = new ort.Tensor("int64", encoded.ids, [1, encoded.length]);
  const textMaskData = new Float32Array(encoded.length).fill(1.0);
  const textMaskTensor = new ort.Tensor("float32", textMaskData, [1, 1, encoded.length]);
  const ttlTensor = new ort.Tensor("float32", safeStyle.ttlData, safeStyle.ttlShape);
  const dpTensor = new ort.Tensor("float32", safeStyle.dpData, safeStyle.dpShape);

  let dpOut = null;
  let encOut = null;
  let latentMaskTensor = null;
  let totalStepTensor = null;
  let currentXtTensor = null;
  let vocOut = null;

  try {
    // 1. Duration predictor (FP32)
    dpOut = await model.durationPredictor.run({
      text_ids: textIdsTensor,
      style_dp: dpTensor,
      text_mask: textMaskTensor,
    });
    const rawDuration = Number(dpOut.duration?.data?.[0] ?? 1.0);
    const durationSec = Math.max(0.25, rawDuration / safeSpeed);

    if (isCancelled()) throw new DOMException("Synthesis cancelled", "AbortError");

    // 2. Text encoder
    encOut = await model.textEncoder.run({
      text_ids: textIdsTensor,
      style_ttl: ttlTensor,
      text_mask: textMaskTensor,
    });
    const textEmb = encOut.text_emb;

    // 3. Initial noisy latent [1, latentDim * chunkCompress, latentLen]
    const wavLen = Math.floor(durationSec * sampleRate);
    const chunkSize = baseChunkSize * chunkCompress;
    const latentLen = Math.max(1, Math.floor((wavLen + chunkSize - 1) / chunkSize));
    const latentDimVal = latentDim * chunkCompress;

    const xtBuffer = new Float32Array(latentDimVal * latentLen);
    for (let i = 0; i < xtBuffer.length; i += 1) {
      xtBuffer[i] = boxMullerRandom();
    }
    const latentMaskData = new Float32Array(latentLen).fill(1.0);
    latentMaskTensor = new ort.Tensor("float32", latentMaskData, [1, 1, latentLen]);
    totalStepTensor = new ort.Tensor("float32", Float32Array.from([totalSteps]), [1]);
    currentXtTensor = new ort.Tensor("float32", xtBuffer, [1, latentDimVal, latentLen]);

    // 4. Flow-matching Euler loop (native 8 steps)
    for (let step = 0; step < totalSteps; step += 1) {
      if (isCancelled()) throw new DOMException("Synthesis cancelled", "AbortError");
      const currentStepTensor = new ort.Tensor("float32", Float32Array.from([step]), [1]);
      const stepOut = await model.vectorEstimator.run({
        noisy_latent: currentXtTensor,
        text_emb: textEmb,
        style_ttl: ttlTensor,
        latent_mask: latentMaskTensor,
        text_mask: textMaskTensor,
        current_step: currentStepTensor,
        total_step: totalStepTensor,
      });
      disposeTensor(currentStepTensor);
      disposeTensor(currentXtTensor);
      currentXtTensor = stepOut.denoised_latent;

      onProgress?.({
        type: "progress",
        requestId,
        phase: "ode",
        step: step + 1,
        totalSteps,
        chunkIndex,
        totalChunks,
      });
    }

    if (isCancelled()) throw new DOMException("Synthesis cancelled", "AbortError");

    // 5. Vocoder -> 44.1 kHz mono Float32 waveform
    vocOut = await model.vocoder.run({
      latent: currentXtTensor,
    });
    const rawWav = vocOut.wav_tts?.data;
    if (!rawWav || !rawWav.length) {
      return new Float32Array(0);
    }
    const targetSamples = Math.min(rawWav.length, Math.max(1, wavLen));
    return new Float32Array(rawWav.subarray(0, targetSamples));
  } finally {
    disposeTensor(textIdsTensor);
    disposeTensor(textMaskTensor);
    disposeTensor(ttlTensor);
    disposeTensor(dpTensor);
    disposeTensor(latentMaskTensor);
    disposeTensor(totalStepTensor);
    disposeTensor(currentXtTensor);
    for (const t of Object.values(dpOut || {})) disposeTensor(t);
    for (const t of Object.values(encOut || {})) disposeTensor(t);
    for (const t of Object.values(vocOut || {})) disposeTensor(t);
  }
}
