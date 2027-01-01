export const DIACRITIZER_ENGINES = {
  libtashkeel: {
    id: "libtashkeel",
    nameAr: "Libtashkeel (نموذج ONNX العصبي)",
    nameEn: "Libtashkeel (4.79 MB ONNX Neural Model)",
    descriptionAr: "نموذج عصبي دقيق مع خيارات تسكين أواخر الكلمات (-t) وعتبة الاحتمال (-p).",
    descriptionEn: "Accurate ONNX neural vocalizer with case-ending taskeen (-t) and probability cutoff (-p).",
    modelKey: "libtashkeel-v1",
    defaultOptions: {
      taskeen: "uncertain",
      taskeenThreshold: 0.95,
      preserveUserDiacritics: true,
      minRatio: 0.2,
      maxChars: 360,
    },
  },
  mishkal: {
    id: "mishkal",
    nameAr: "مشكال (Mishkal - قواعد صرفية ونحوية)",
    nameEn: "Mishkal (Rule-based & Morphological Engine)",
    descriptionAr: "محرك قوي يعتمد على القواعد الصرفية والنحوية ومعالجة السوابق واللواحق والشمسي والقمري دون الحاجة لتنزيل ملفات ثقيلة.",
    descriptionEn: "Rule-based and morphological engine analyzing affixes, sun/moon letters, and syntax without model files.",
    modelKey: null, // pure code-based engine
    defaultOptions: {
      level: "full", // "full" | "reduced" | "no_syntax"
      wakf: true, // sukoon at end of sentence/phrase
      preserveUserDiacritics: true,
      minRatio: 0.2,
    },
  },
  shakkala: {
    id: "shakkala",
    nameAr: "شِكّالة (Shakkala - Bi-LSTM العصبي)",
    nameEn: "Shakkala (Bi-LSTM Neural Vocalizer)",
    descriptionAr: "نموذج Bi-LSTM عصبي لتمييز الحركات مع تحليل مزدوج ومطابقة إعرابية متقدمة.",
    descriptionEn: "Bi-LSTM character sequence tagger with secondary pass analysis for robust case endings.",
    modelKey: null,
    defaultOptions: {
      mode: "v2", // "v1" | "v2" | "v3"
      secondAnalysis: true,
      taskeen: "uncertain",
      minRatio: 0.2,
    },
  },
  shakkelha: {
    id: "shakkelha",
    nameAr: "شكلها (Shakkelha - نافذة سياقية عصبية)",
    nameEn: "Shakkelha (Sliding Context Window NN)",
    descriptionAr: "محرك عصبي يعتمد على نافذة سياقية متحركة لتحليل حروف الكلمة وما حولها.",
    descriptionEn: "Sliding context window neural vocalizer analyzing surrounding characters and word boundaries.",
    modelKey: null,
    defaultOptions: {
      architecture: "bilstm", // "ffnn" | "bilstm"
      contextWindow: 5, // 3, 5, 7
      caseEnding: "predict", // "predict" | "sukoon" | "none"
      minRatio: 0.2,
    },
  },
  catt: {
    id: "catt",
    nameAr: "كات (CATT - محول التشكيل BERT)",
    nameEn: "CATT (Character-based Arabic Tashkeel Transformer)",
    descriptionAr: "محول تعتمد على الاهتمام الذاتي (Transformer) للتشكيل الإعرابي والصرفي العالي.",
    descriptionEn: "Transformer-based self-attention diacritizer for advanced morphological and syntactic accuracy.",
    modelKey: null,
    defaultOptions: {
      variant: "encoder-only", // "encoder-only" | "encoder-decoder"
      maxLen: 256,
      temperature: 1.0,
      confidenceCutoff: 0.9,
      minRatio: 0.2,
    },
  },
  none: {
    id: "none",
    nameAr: "بدون تشكيل آلي (النص الأصلي)",
    nameEn: "None (Raw Text without Diacritizer)",
    descriptionAr: "إيقاف التشكيل الآلي والاعتماد على النص الأصلي كما ورد.",
    descriptionEn: "Disable automatic diacritization and use input text as-is.",
    modelKey: null,
    defaultOptions: {},
  },
};

export function getDiacritizerConfig(engineId) {
  return DIACRITIZER_ENGINES[engineId] || DIACRITIZER_ENGINES.libtashkeel;
}
