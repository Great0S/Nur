// Pinned Hugging Face model & male voice registry for Sakina on-device TTS.
// Every URL is pinned to an immutable commit SHA; sizes & SHA-256 hashes are
// verified directly from Hugging Face metadata. Never bundle weights in app build.

export const TEST_PASSAGES = {
  ar: "السلام عليكم ورحمة الله وبركاته. مرحباً بكم في سكينة، رفيقكم الهادئ لقراءة القرآن الكريم والاستماع إلى الحديث النبوي.",
  en: "Peace be upon you and the mercy and blessings of Allah. Welcome to Sakina, your quiet companion for reading the Quran and listening to the Prophetic Hadith.",
};

export const BENCHMARK_PASSAGES = {
  ar: "السلام عليكم ورحمة الله وبركاته.",
  en: "Peace be upon you and the mercy of Allah.",
};

// Official SILMA commercial-safe male reference voice from SILMA-AI/silma-tts.
// Upstream license note: usable for commercial use cases strictly as a reference
// voice for SILMA TTS v1 (not a general-purpose CC0/Apache voice clip).
export const SILMA_COMMERCIAL_REF = {
  fileName: "silma-ref-voice-commercial.wav",
  licenseScope: "silma-tts-v1-reference-only",
  url: "https://huggingface.co/spaces/silma-ai/silma-tts-v1-demo/resolve/fa37bc0dd1e7320cd19776278f78b9beebeebf41/silma-ref-voice-commercial.wav",
  fallbackUrl:
    "https://raw.githubusercontent.com/SILMA-AI/silma-tts/2d9ee870b14da9a049fa19391a15296fcb29c5f8/src/silma_tts/infer/ref_audio_samples/silma-ref-voice-commercial.wav",
  sizeBytes: 407084,
  sha256: "1c2e349fe42bf562932c00a51001e94970d3c210128e6a1ade89bb18148bd6ec",
  sampleRate: 24000,
  durationSec: 8.48,
  transcript:
    "ويدقق النظر في القرآن الكريم وسائر الكتب السماوية ويتبع مسالك الرسل العظام عليهم الصلاة والسلام.",
};

const OVOS_SILMA_REPO = "OpenVoiceOS-Model-Exports/f5tts-multi-silma_ai-v1-graphemes";
const OVOS_SILMA_REV = "0595acde61cf1a0a6f2445bba5a5ecc29fe9d552";
const hfResolve = (repo, rev, file) => `https://huggingface.co/${repo}/resolve/${rev}/${file}`;

export const TTS_MODELS = {
  "silma-v1-int8": {
    id: "silma-v1-int8",
    family: "silma-v1",
    version: OVOS_SILMA_REV.slice(0, 12),
    engine: "f5tts",
    precision: "int8",
    recommendedBackend: "wasm",
    available: true,
    gender: "male",
    isDefault: true,
    langs: ["ar", "en"],
    dialectLabel: { ar: "العربية الفصحى والإنجليزية", en: "MSA Arabic & English" },
    name: {
      ar: "الافتراضي (خفيف · INT8)",
      en: "Default (Light · INT8)",
    },
    description: {
      ar: "نموذج ثنائي اللغة (العربية الفصحى والإنجليزية) بصوت ذكوري مرجعي مرخّص تجاريًا.",
      en: "150M bilingual F5-TTS (MSA Arabic & English) with commercially licensed male reference voice.",
    },
    repo: OVOS_SILMA_REPO,
    revision: OVOS_SILMA_REV,
    license: "Apache-2.0",
    speedBakedIntoAudio: true,
    reference: SILMA_COMMERCIAL_REF,
    files: [
      {
        name: "config.json",
        url: hfResolve(OVOS_SILMA_REPO, OVOS_SILMA_REV, "config.json"),
        sizeBytes: 156395,
        sha256: "018819876327b43fcc20b2457dd17d666665ebb49a1dfeef256997ea07e91c3b",
      },
      {
        name: "F5_Preprocess_int8.onnx",
        role: "preprocess",
        url: hfResolve(OVOS_SILMA_REPO, OVOS_SILMA_REV, "F5_Preprocess_int8.onnx"),
        sizeBytes: 78134701,
        sha256: "d5e10ad86ca6f0b059c5aa1094baf6efda71fd8d4dc053e1105c0dc59c41991a",
      },
      {
        name: "model_int8.onnx",
        role: "transformer",
        url: hfResolve(OVOS_SILMA_REPO, OVOS_SILMA_REV, "model_int8.onnx"),
        sizeBytes: 163663894,
        sha256: "bdee6cc5a5e6d536b30fa921382e8569fdb1128f78f5dbeb7b23c70fee64aaa9",
      },
      {
        name: "F5_Decode_int8.onnx",
        role: "decode",
        url: hfResolve(OVOS_SILMA_REPO, OVOS_SILMA_REV, "F5_Decode_int8.onnx"),
        sizeBytes: 62564094,
        sha256: "a0ea746b14eefc75bbe4a3ee73ba5e25c70b8aae21bd2caaa81c9cbe954be6d1",
      },
      {
        name: SILMA_COMMERCIAL_REF.fileName,
        role: "reference",
        url: SILMA_COMMERCIAL_REF.url,
        fallbackUrl: SILMA_COMMERCIAL_REF.fallbackUrl,
        sizeBytes: SILMA_COMMERCIAL_REF.sizeBytes,
        sha256: SILMA_COMMERCIAL_REF.sha256,
      },
    ],
    totalBytes: 304926168,
  },

  "silma-v1-fp32": {
    id: "silma-v1-fp32",
    family: "silma-v1",
    version: OVOS_SILMA_REV.slice(0, 12),
    engine: "f5tts",
    precision: "fp32",
    recommendedBackend: "webgpu",
    available: true,
    gender: "male",
    isDefault: false,
    langs: ["ar", "en"],
    dialectLabel: { ar: "العربية الفصحى والإنجليزية", en: "MSA Arabic & English" },
    name: {
      ar: "الافتراضي (دقة كاملة · FP32)",
      en: "Default (Full · FP32)",
    },
    description: {
      ar: "نسخة FP32 الكاملة لتجارب WebGPU على الحواسيب ذات الذاكرة الكبيرة.",
      en: "Full FP32 F5-TTS ONNX graphs for desktop WebGPU evaluation (~749 MB).",
    },
    repo: OVOS_SILMA_REPO,
    revision: OVOS_SILMA_REV,
    license: "Apache-2.0",
    speedBakedIntoAudio: true,
    reference: SILMA_COMMERCIAL_REF,
    files: [
      {
        name: "config.json",
        url: hfResolve(OVOS_SILMA_REPO, OVOS_SILMA_REV, "config.json"),
        sizeBytes: 156395,
        sha256: "018819876327b43fcc20b2457dd17d666665ebb49a1dfeef256997ea07e91c3b",
      },
      {
        name: "F5_Preprocess.onnx",
        role: "preprocess",
        url: hfResolve(OVOS_SILMA_REPO, OVOS_SILMA_REV, "F5_Preprocess.onnx"),
        sizeBytes: 73904440,
        sha256: "8d7a43fbd05dc3176f171436e36d9832610fbb811cd7cdc2bcbd19c8d56fdf87",
      },
      {
        name: "model.onnx",
        role: "transformer",
        url: hfResolve(OVOS_SILMA_REPO, OVOS_SILMA_REV, "model.onnx"),
        sizeBytes: 612437669,
        sha256: "6b253b3512a7f9974089ca1231aff08537db44d51a6cb0a0fb89d562c624c888",
      },
      {
        name: "F5_Decode.onnx",
        role: "decode",
        url: hfResolve(OVOS_SILMA_REPO, OVOS_SILMA_REV, "F5_Decode.onnx"),
        sizeBytes: 62546929,
        sha256: "4fd5ab10d6edf0e6882252c30857dadbf01d4f2b233f9163ed7522d5184a50e8",
      },
      {
        name: SILMA_COMMERCIAL_REF.fileName,
        role: "reference",
        url: SILMA_COMMERCIAL_REF.url,
        fallbackUrl: SILMA_COMMERCIAL_REF.fallbackUrl,
        sizeBytes: SILMA_COMMERCIAL_REF.sizeBytes,
        sha256: SILMA_COMMERCIAL_REF.sha256,
      },
    ],
    totalBytes: 749452517,
  },

  "silma-v1-fp16": {
    id: "silma-v1-fp16",
    family: "silma-v1",
    version: "fp16-colab-v1",
    engine: "f5tts",
    precision: "fp16",
    recommendedBackend: "webgpu",
    available: true,
    importOnly: true,
    gender: "male",
    isDefault: false,
    langs: ["ar", "en"],
    dialectLabel: { ar: "العربية الفصحى والإنجليزية", en: "MSA Arabic & English" },
    name: {
      ar: "الافتراضي (متوازن · FP16)",
      en: "Default (Balanced · FP16)",
    },
    description: {
      ar: "شغّل دفتر Google Colab المرفق لتحويل النموذج إلى FP16 ثم استورد الملفات هنا.",
      en: "Convert to FP16 using the free Colab notebook and import the ONNX files locally for WebGPU.",
    },
    repo: "silma-ai/silma-tts",
    revision: "226dd7a65cadf51f9a6dbe3953fc89003b3844d5",
    license: "Apache-2.0",
    speedBakedIntoAudio: true,
    reference: SILMA_COMMERCIAL_REF,
    files: [
      { name: "config.json", role: "config", required: true },
      { name: "F5_Preprocess_fp16.onnx", role: "preprocess", required: true },
      { name: "model_fp16.onnx", role: "transformer", required: true },
      { name: "F5_Decode_fp16.onnx", role: "decode", required: true },
      {
        name: SILMA_COMMERCIAL_REF.fileName,
        role: "reference",
        url: SILMA_COMMERCIAL_REF.url,
        fallbackUrl: SILMA_COMMERCIAL_REF.fallbackUrl,
        sizeBytes: SILMA_COMMERCIAL_REF.sizeBytes,
        sha256: SILMA_COMMERCIAL_REF.sha256,
      },
    ],
    totalBytes: 380000000, // estimated until local FP16 export is imported
    sizeIsEstimate: true,
  },

  "a3s-omar": {
    id: "a3s-omar",
    family: "a3s",
    version: "b6eb8229a94f",
    engine: "qwen3tts",
    speakerId: 3000,
    speakerName: "omar",
    available: false,
    pendingStep: "A3S ONNX export & PyTorch parity verification",
    gender: "male",
    isDefault: false,
    langs: ["ar", "en"],
    dialectLabel: { ar: "عمر · اختبار الفصحى جارٍ", en: "Omar · MSA parity pending" },
    name: {
      ar: "عمر (عالي الدقة · 0.6B)",
      en: "Omar (High · 0.6B)",
    },
    description: {
      ar: "Qwen3-TTS 0.6B — بانتظار التصدير إلى ONNX والتحقق من مطابقة PyTorch.",
      en: "Qwen3-TTS 0.6B custom voice — pending quick-inf ONNX export & PyTorch parity check.",
    },
    repo: "MahmoudIbrahim/A3S",
    revision: "b6eb8229a94feb68887cb0ba926292921216cbd5",
    license: "Apache-2.0",
    speedBakedIntoAudio: false,
    files: [],
    totalBytes: 1811626544,
    sizeIsEstimate: true,
  },

  "a3s-fahad": {
    id: "a3s-fahad",
    family: "a3s",
    version: "b6eb8229a94f",
    engine: "qwen3tts",
    speakerId: 3001,
    speakerName: "fahad",
    available: false,
    pendingStep: "A3S ONNX export & PyTorch parity verification",
    gender: "male",
    isDefault: false,
    langs: ["ar", "en"],
    dialectLabel: { ar: "فهد · اختبار الفصحى جارٍ", en: "Fahad · MSA parity pending" },
    name: {
      ar: "فهد (عالي الدقة · 0.6B)",
      en: "Fahad (High · 0.6B)",
    },
    description: {
      ar: "Qwen3-TTS 0.6B — بانتظار التصدير إلى ONNX والتحقق من مطابقة PyTorch.",
      en: "Qwen3-TTS 0.6B custom voice — pending quick-inf ONNX export & PyTorch parity check.",
    },
    repo: "MahmoudIbrahim/A3S",
    revision: "b6eb8229a94feb68887cb0ba926292921216cbd5",
    license: "Apache-2.0",
    speedBakedIntoAudio: false,
    files: [],
    totalBytes: 1811626544,
    sizeIsEstimate: true,
  },

  "3arab-v2": {
    id: "3arab-v2",
    family: "3arab",
    version: "05dd0eb7c93a",
    engine: "3arab",
    available: false,
    comingSoon: true,
    statusMessage: { ar: "غير متاح بعد", en: "Not available yet" },
    gender: "male",
    isDefault: false,
    langs: ["ar"],
    dialectLabel: { ar: "غير متاح بعد", en: "Not available yet" },
    name: {
      ar: "الافتراضي (عالي الدقة · 500M)",
      en: "Default (High · 500M)",
    },
    description: {
      ar: "غير متاح بعد · 1.04 غيغابايت + حزمة الترميز الصوتي.",
      en: "Not available yet · 1.04 GB + DACVAE codec.",
    },
    repo: "sherif1313/3arab-TTS-500M-v2-VoiceDesign",
    revision: "05dd0eb7c93a49dcdeca5645e90c6a7ebcbef34f",
    license: "Apache-2.0",
    speedBakedIntoAudio: false,
    files: [],
    totalBytes: 1044987060,
  },

  system: {
    id: "system",
    family: "system",
    version: "os-native",
    engine: "system",
    available: true,
    gender: "male",
    isDefault: false,
    langs: ["ar", "en"],
    dialectLabel: { ar: "صوت النظام الاحتياطي", en: "System TTS fallback" },
    name: {
      ar: "صوت النظام الافتراضي",
      en: "Device / System Voice",
    },
    description: {
      ar: "يستخدم محرك النظام المثبّت (المتصفح على الويب أو صوت Android الأصلي).",
      en: "Uses Web Speech API in browsers or native Android TextToSpeech via Capacitor.",
    },
    license: "OS Built-in",
    speedBakedIntoAudio: false,
    files: [],
    totalBytes: 0,
  },
};

export function listTtsModels(lang = null) {
  const all = Object.values(TTS_MODELS);
  if (!lang) return all;
  const short = String(lang).toLowerCase().startsWith("ar") ? "ar" : "en";
  return all.filter((m) => m.langs.includes(short));
}

export function getTtsModel(id) {
  if (!id || typeof id !== "string") return null;
  return TTS_MODELS[id] || null;
}
