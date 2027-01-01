// Male-first voice registry for Sakina local neural narration.
// No subjective voice descriptions are invented prior to actual listening evaluation.
// Female voices (Nabra `af_msa` and Tiny-Voca Arabic female styles) are strictly optional
// secondary choices — never primary and never default.
import { DEFAULT_MODEL_ID, DEFAULT_VOICE_ID, DEFAULT_VOICE_KEY, getTtsModel, isLegacyModelId } from "./models.js";

const SUPERTONIC_MALE_VOICES = [
  { id: "M1", label: { ar: "M1", en: "M1" }, style: "neutral", gender: "male", isDefault: true },
  { id: "M2", label: { ar: "M2", en: "M2" }, style: "neutral", gender: "male", isDefault: false },
  { id: "M3", label: { ar: "M3", en: "M3" }, style: "neutral", gender: "male", isDefault: false },
  { id: "M4", label: { ar: "M4", en: "M4" }, style: "neutral", gender: "male", isDefault: false },
  { id: "M5", label: { ar: "M5", en: "M5" }, style: "neutral", gender: "male", isDefault: false },
];

export const TINY_VOCA_MALE_STYLES = [
  { id: "am6", voiceIndex: 1, style: "assistant", label: { ar: "المساعد (am6)", en: "Assistant (am6)" }, gender: "male", isDefault: true },
  { id: "sm3", voiceIndex: 5, style: "story", label: { ar: "القصصي (sm3)", en: "Story (sm3)" }, gender: "male", isDefault: false },
  { id: "nm2", voiceIndex: 3, style: "news", label: { ar: "الإخباري (nm2)", en: "News (nm2)" }, gender: "male", isDefault: false },
  { id: "pm2", voiceIndex: 7, style: "promo", label: { ar: "الترويجي (pm2)", en: "Promotional (pm2)" }, gender: "male", isDefault: false },
];

// Optional secondary female voices (never default, never primary).
export const TINY_VOCA_OPTIONAL_FEMALE_STYLES = [
  { id: "a000", voiceIndex: 0, style: "assistant", label: { ar: "المساعدة (a000)", en: "Assistant (a000)" }, gender: "female", isDefault: false },
  { id: "sf1", voiceIndex: 4, style: "story", label: { ar: "القصصية (sf1)", en: "Story (sf1)" }, gender: "female", isDefault: false },
  { id: "nf2", voiceIndex: 2, style: "news", label: { ar: "الإخبارية (nf2)", en: "News (nf2)" }, gender: "female", isDefault: false },
  { id: "pf4", voiceIndex: 6, style: "promo", label: { ar: "الترويجية (pf4)", en: "Promotional (pf4)" }, gender: "female", isDefault: false },
];

// Real acoustic variations backed by Tiny-Voca Arabic v2.1 ONNX inputs
// (`pitch_shift` in log-F0 where 0.058 ≈ 1 semitone, and `pitch_range` intonation scaling).
export const TINY_VOCA_SEMITONE_TO_LOG_F0 = 0.058;

export const TINY_VOCA_VARIATIONS = [
  {
    id: "default",
    pitchShiftSemitones: 0,
    pitchRange: 1.0,
    label: { ar: "طبيعي (0 st · 1.00×)", en: "Natural (0 st · 1.00×)" },
  },
  {
    id: "deep",
    pitchShiftSemitones: -2.5,
    pitchRange: 0.9,
    label: { ar: "طبقة أعمق (-2.5 st · 0.90×)", en: "Lower Pitch (-2.5 st · 0.90×)" },
  },
  {
    id: "steady",
    pitchShiftSemitones: -1.0,
    pitchRange: 0.72,
    label: { ar: "تنغيم هادئ (-1.0 st · 0.72×)", en: "Steady Intonation (-1.0 st · 0.72×)" },
  },
  {
    id: "expressive",
    pitchShiftSemitones: 0,
    pitchRange: 1.25,
    label: { ar: "تنغيم أوسع (0 st · 1.25×)", en: "Wider Intonation (0 st · 1.25×)" },
  },
  {
    id: "bright",
    pitchShiftSemitones: 2.0,
    pitchRange: 1.1,
    label: { ar: "طبقة أعلى (+2.0 st · 1.10×)", en: "Higher Pitch (+2.0 st · 1.10×)" },
  },
];

function buildVoiceEntry(
  modelId,
  lang,
  entry,
  { recommendedOrder = 10, sampleUrl = null, baseVoiceId = null, variationId = null } = {}
) {
  const model = getTtsModel(modelId);
  const key = `${modelId}:${entry.id}`;
  return {
    key,
    modelId,
    voiceId: entry.id,
    baseVoiceId: baseVoiceId || entry.id,
    variationId: variationId || "default",
    voiceIndex: entry.voiceIndex ?? null,
    lang,
    gender: entry.gender,
    style: entry.style,
    isDefault: Boolean(entry.isDefault && modelId === DEFAULT_MODEL_ID),
    recommendedOrder,
    evaluationStatus: "pending-listening-check",
    label: entry.label,
    modelName: model?.name || { ar: modelId, en: modelId },
    license: model?.license || "",
    totalBytes: model?.totalBytes || 0,
    sampleUrl,
  };
}

const TINY_AR_SAMPLE_BASE =
  "https://huggingface.co/oddadmix/tiny-voca-arabic-v2.1/resolve/4f367b2eaa60e9c6670cbd808b931d793bbcc983/samples";

function buildTinyVocaEntries(styles, orderBase) {
  const entries = [];
  styles.forEach((speaker, sIdx) => {
    TINY_VOCA_VARIATIONS.forEach((variation, vIdx) => {
      const isBase = variation.id === "default";
      const voiceId = isBase ? speaker.id : `${speaker.id}~${variation.id}`;
      const label = isBase
        ? speaker.label
        : {
            ar: `${speaker.label.ar} · ${variation.label.ar}`,
            en: `${speaker.label.en} · ${variation.label.en}`,
          };
      entries.push(
        buildVoiceEntry(
          "tiny-voca-ar-v2.1",
          "ar",
          { ...speaker, id: voiceId, label, isDefault: false },
          {
            recommendedOrder: orderBase + sIdx * TINY_VOCA_VARIATIONS.length + vIdx,
            sampleUrl: isBase ? `${TINY_AR_SAMPLE_BASE}/${speaker.id}-0.wav` : null,
            baseVoiceId: speaker.id,
            variationId: variation.id,
          }
        )
      );
    });
  });
  return entries;
}

export const ARABIC_VOICES = [
  ...SUPERTONIC_MALE_VOICES.map((v, i) =>
    buildVoiceEntry("supertonic-3-int8", "ar", v, { recommendedOrder: i })
  ),
  buildVoiceEntry(
    "piper-ar-clartts",
    "ar",
    {
      id: "clartts",
      style: "classical",
      label: { ar: "فصحى كلاسيكية (Clartts)", en: "Classical MSA (Clartts)" },
      gender: "male",
    },
    { recommendedOrder: 6 }
  ),
  buildVoiceEntry(
    "piper-ar-kareem",
    "ar",
    {
      id: "kareem",
      style: "msa",
      label: { ar: "كريم العربية (Kareem)", en: "Arabic (Kareem)" },
      gender: "male",
    },
    { recommendedOrder: 7 }
  ),
  ...buildTinyVocaEntries(TINY_VOCA_MALE_STYLES, 10),
  buildVoiceEntry(
    "system",
    "ar",
    { id: "default", style: "system", label: { ar: "صوت الجهاز", en: "System voice" }, gender: "male" },
    { recommendedOrder: 90 }
  ),
];

export const ENGLISH_VOICES = [
  ...SUPERTONIC_MALE_VOICES.map((v, i) =>
    buildVoiceEntry("supertonic-3-int8", "en", v, { recommendedOrder: i })
  ),
  buildVoiceEntry(
    "piper-en-joe",
    "en",
    {
      id: "joe",
      style: "neutral",
      label: { ar: "أمريكي (Joe)", en: "US English (Joe)" },
      gender: "male",
    },
    { recommendedOrder: 6 }
  ),
  buildVoiceEntry(
    "piper-en-bryce",
    "en",
    {
      id: "bryce",
      style: "neutral",
      label: { ar: "أمريكي (Bryce)", en: "US English (Bryce)" },
      gender: "male",
    },
    { recommendedOrder: 7 }
  ),
  buildVoiceEntry(
    "piper-en-john",
    "en",
    {
      id: "john",
      style: "neutral",
      label: { ar: "أمريكي (John)", en: "US English (John)" },
      gender: "male",
    },
    { recommendedOrder: 8 }
  ),
  buildVoiceEntry(
    "piper-en-norman",
    "en",
    {
      id: "norman",
      style: "neutral",
      label: { ar: "أمريكي (Norman)", en: "US English (Norman)" },
      gender: "male",
    },
    { recommendedOrder: 9 }
  ),
  buildVoiceEntry(
    "piper-en-northern",
    "en",
    {
      id: "northern_english_male",
      style: "british",
      label: { ar: "بريطاني (شمال إنجلترا)", en: "UK English (Northern)" },
      gender: "male",
    },
    { recommendedOrder: 10 }
  ),
  buildVoiceEntry(
    "system",
    "en",
    { id: "default", style: "system", label: { ar: "صوت الجهاز", en: "System voice" }, gender: "male" },
    { recommendedOrder: 90 }
  ),
];

export const OPTIONAL_FEMALE_VOICES = {
  ar: [
    buildVoiceEntry(
      "nabra-7m-ar",
      "ar",
      {
        id: "af_msa",
        style: "msa",
        label: { ar: "نبرة MSA (af_msa)", en: "Nabra MSA (af_msa)" },
        gender: "female",
      },
      { recommendedOrder: 98 }
    ),
    ...buildTinyVocaEntries(TINY_VOCA_OPTIONAL_FEMALE_STYLES, 100),
  ],
  en: [],
};

export function listVoicesForLang(lang = "ar", { includeFemale = false } = {}) {
  const short = String(lang || "ar").toLowerCase().startsWith("en") ? "en" : "ar";
  const primary = short === "en" ? ENGLISH_VOICES : ARABIC_VOICES;
  if (!includeFemale) return primary;
  return [...primary, ...OPTIONAL_FEMALE_VOICES[short]];
}

export function getVoiceEntry(voiceKey, lang = "ar") {
  const { modelId, voiceId } = parseVoiceKey(voiceKey);
  const short = String(lang || "ar").toLowerCase().startsWith("en") ? "en" : "ar";
  const list = listVoicesForLang(short, { includeFemale: true });
  return list.find((v) => v.modelId === modelId && v.voiceId === voiceId) || null;
}

export function splitTinyVocaVoiceId(voiceId) {
  const raw = String(voiceId || "am6");
  const [baseVoiceId, rawVar] = raw.split("~");
  return {
    baseVoiceId: baseVoiceId || "am6",
    variationId: rawVar || "default",
  };
}

export function formatTinyVocaVoiceId(baseVoiceId, variationId = "default") {
  const base = String(baseVoiceId || "am6").split("~")[0] || "am6";
  if (!variationId || variationId === "default") return base;
  return `${base}~${variationId}`;
}

/**
 * Splits a stored voice selector ("modelId:voiceId" or bare "modelId")
 * and automatically migrates removed legacy models (SILMA, 3arab, A3S, tiny-voca-en).
 */
export function parseVoiceKey(raw) {
  if (!raw || typeof raw !== "string" || isLegacyModelId(raw)) {
    return { modelId: DEFAULT_MODEL_ID, voiceId: DEFAULT_VOICE_ID, migrated: isLegacyModelId(raw) };
  }
  const [rawModel, rawVoice] = raw.split(":");
  const model = getTtsModel(rawModel);
  if (!model || model.isUtility) {
    return { modelId: DEFAULT_MODEL_ID, voiceId: DEFAULT_VOICE_ID, migrated: true };
  }
  const voiceId = rawVoice || model.defaultVoiceId || DEFAULT_VOICE_ID;
  return { modelId: model.id, voiceId, migrated: false };
}

export function formatVoiceKey(modelId, voiceId) {
  const model = getTtsModel(modelId);
  if (!model || model.isUtility) return DEFAULT_VOICE_KEY;
  return `${model.id}:${voiceId || model.defaultVoiceId || "default"}`;
}

export function migrateLegacyVoiceKey(raw) {
  const parsed = parseVoiceKey(raw);
  return formatVoiceKey(parsed.modelId, parsed.voiceId);
}

export function resolveTinyVocaVoiceIndex(voiceId) {
  const { baseVoiceId } = splitTinyVocaVoiceId(voiceId);
  const all = [...TINY_VOCA_MALE_STYLES, ...TINY_VOCA_OPTIONAL_FEMALE_STYLES];
  const found = all.find((v) => v.id === baseVoiceId);
  return found ? found.voiceIndex : 1; // Default to am6 (Assistant male)
}

export function clampTinyVocaPitchShiftSemitones(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.max(-6, Math.min(6, Math.round(num * 2) / 2));
}

export function clampTinyVocaPitchRange(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 1.0;
  return Math.max(0.5, Math.min(1.6, Number(num.toFixed(2))));
}

export function resolveTinyVocaVoiceParams(voiceId, { pitchShiftSemitones = null, pitchRange = null } = {}) {
  const { baseVoiceId, variationId } = splitTinyVocaVoiceId(voiceId);
  const variation =
    TINY_VOCA_VARIATIONS.find((v) => v.id === variationId) || TINY_VOCA_VARIATIONS[0];
  const resolvedSemitones =
    pitchShiftSemitones !== null && pitchShiftSemitones !== undefined
      ? clampTinyVocaPitchShiftSemitones(pitchShiftSemitones)
      : variation.pitchShiftSemitones;
  const resolvedRange =
    pitchRange !== null && pitchRange !== undefined
      ? clampTinyVocaPitchRange(pitchRange)
      : variation.pitchRange;

  return {
    baseVoiceId,
    voiceIndex: resolveTinyVocaVoiceIndex(baseVoiceId),
    variationId: variation.id,
    pitchShiftSemitones: resolvedSemitones,
    pitchShiftLogF0: Number((resolvedSemitones * TINY_VOCA_SEMITONE_TO_LOG_F0).toFixed(5)),
    pitchRange: resolvedRange,
  };
}
