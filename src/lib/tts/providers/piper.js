// Piper Voices VITS ONNX provider (`rhasspy/piper-voices`, MIT model weights).
// Supports:
//   - Classical Arabic male: `ar/ar_JO/clartts/medium/ar_JO-clartts-medium.onnx` (63.2 MB, CC-BY 4.0 dataset, 22.05 kHz)
//   - US English male:       `en/en_US/joe/medium/en_US-joe-medium.onnx` (63.2 MB, CC0 OHF dataset, 22.05 kHz)
import { phonemizeWithEspeakWasm } from "./piperPhonemizer.js";

const DEFAULT_PAD_SYMBOL = "_";
const DEFAULT_BOS_SYMBOL = "^";
const DEFAULT_EOS_SYMBOL = "$";

/**
 * Pure phoneme-to-ID encoder matching Piper's `phonemes_to_ids` C++ rules:
 * BOS (`^`) -> every phoneme ID followed by PAD (`_`) -> EOS (`$`).
 */
export function encodePiperPhonemeIds(phonemes, phonemeIdMap) {
  if (!phonemeIdMap || typeof phonemeIdMap !== "object") return [];
  const padId = phonemeIdMap[DEFAULT_PAD_SYMBOL]?.[0] ?? 0;
  const bosId = phonemeIdMap[DEFAULT_BOS_SYMBOL]?.[0] ?? 1;
  const eosId = phonemeIdMap[DEFAULT_EOS_SYMBOL]?.[0] ?? 2;

  const ids = [bosId];
  const tokens = Array.isArray(phonemes) ? phonemes : Array.from(String(phonemes ?? ""));
  for (const symbol of tokens) {
    const mapped = phonemeIdMap[symbol];
    if (!Array.isArray(mapped) || !mapped.length) continue;
    for (const id of mapped) {
      ids.push(id, padId);
    }
  }
  ids.push(eosId);
  return ids;
}

export async function synthesizePiperChunk({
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

  const espeakVoice = model.config?.espeak?.voice || "ar";
  const ph = await phonemizeWithEspeakWasm({
    text: clean,
    voice: espeakVoice,
    allowMissingPhonemes: true,
  });

  let ids = ph.phonemeIds;
  if ((!ids || ids.length <= 2) && ph.phonemes?.length && model.config?.phoneme_id_map) {
    ids = encodePiperPhonemeIds(ph.phonemes, model.config.phoneme_id_map);
  }
  if (!ids || !ids.length) {
    return new Float32Array(0);
  }

  onProgress?.({
    type: "progress",
    requestId,
    phase: "synthesize",
    chunkIndex,
    totalChunks,
  });

  const noiseScale = Number(model.config?.inference?.noise_scale ?? 0.667);
  const baseLengthScale = Number(model.config?.inference?.length_scale ?? 1.0);
  const clampedSpeed = Math.max(0.5, Math.min(2.0, Number(speed) || 1));
  // In VITS/Piper, smaller length_scale produces faster narration.
  const lengthScale = baseLengthScale / clampedSpeed;
  const noiseW = Number(model.config?.inference?.noise_w ?? 0.8);

  const inputTensor = new ort.Tensor(
    "int64",
    BigInt64Array.from(ids, (v) => BigInt(v)),
    [1, ids.length]
  );
  const lengthTensor = new ort.Tensor("int64", BigInt64Array.from([BigInt(ids.length)]), [1]);
  const scalesTensor = new ort.Tensor(
    "float32",
    new Float32Array([noiseScale, lengthScale, noiseW]),
    [3]
  );

  const feeds = {
    input: inputTensor,
    input_lengths: lengthTensor,
    scales: scalesTensor,
  };

  if (
    model.config?.speaker_id_map &&
    Object.keys(model.config.speaker_id_map).length > 0
  ) {
    feeds.sid = new ort.Tensor("int64", BigInt64Array.from([0n]), [1]);
  }

  const out = await model.session.run(feeds);
  const audioTensor = out.output || Object.values(out)[0];
  const pcm = audioTensor?.data ? new Float32Array(audioTensor.data) : new Float32Array(0);
  for (const t of Object.values(out)) t?.dispose?.();
  return pcm;
}
