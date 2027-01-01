// Portable pinned model registry for Sakina on-device neural TTS & Arabic preprocessing.
// Every model revision, byte size, and SHA-256 digest is verified directly from Hugging Face / GitHub metadata.
// Zero model weights are bundled in the app build.

const hfResolve = (repo, rev, file) => `https://huggingface.co/${repo}/resolve/${rev}/${file}`;
const ghRaw = (repo, rev, file) => `https://raw.githubusercontent.com/${repo}/${rev}/${file}`;

export const SUPERTONIC_REPO = "askurios8/supertonic-3-int8";
export const SUPERTONIC_REV = "95618f5d61cef4923c3b802a332fd603723718f7";
export const SUPERTONIC_UPSTREAM_REPO = "Supertone/supertonic-3";
export const SUPERTONIC_UPSTREAM_REV = "3cadd1ee6394adea1bd021217a0e650ede09a323";

export const PIPER_REPO = "rhasspy/piper-voices";
export const PIPER_REV = "8d2c956a41f53fda9e69322732b123196795ab29";

export const SPEACHES_KAREEM_REPO = "speaches-ai/piper-ar_JO-kareem-medium";
export const SPEACHES_KAREEM_REV = "d6bc65884afe78d4948aab54b3679cc371f608e7";

export const TINY_VOCA_AR_REPO = "oddadmix/tiny-voca-arabic-v2.1";
export const TINY_VOCA_AR_REV = "4f367b2eaa60e9c6670cbd808b931d793bbcc983";

export const NABRA_REPO = "oddadmix/Nabra-7M-Distill-ONNX";
export const NABRA_REV = "bbac0f1e6b001bfae89871be366a4b000180deb2";

export const LIBTASHKEEL_REPO = "mush42/libtashkeel";
export const LIBTASHKEEL_REV = "9b91c2dbc3dc4085dc4f77a9e250e5dd095d7d0c";

export const DEFAULT_MODEL_ID = "supertonic-3-int8";
export const DEFAULT_VOICE_ID = "M1";
export const DEFAULT_VOICE_KEY = `${DEFAULT_MODEL_ID}:${DEFAULT_VOICE_ID}`;

export const TEST_PASSAGES = {
  ar: "السلام عليكم ورحمة الله وبركاته. إنما الأعمال بالنيات، وإنما لكل امرئ ما نوى.",
  en: "Peace be upon you and the mercy and blessings of Allah. Actions are judged by intentions.",
};

export const BENCHMARK_PASSAGES = {
  ar: "السلام عليكم ورحمة الله وبركاته.",
  en: "Peace be upon you and the mercy of Allah.",
};

export const EVALUATION_SUITE = {
  ar: [
    { id: "ar-salam", label: "Greeting", text: "السلام عليكم ورحمة الله وبركاته." },
    { id: "ar-niyyah", label: "Intention hadith", text: "إنما الأعمال بالنيات، وإنما لكل امرئ ما نوى." },
    { id: "ar-salawat", label: "Honorific", text: "قال رسول الله صلى الله عليه وسلم." },
    { id: "ar-husn", label: "Leaving what does not concern", text: "من حسن إسلام المرء تركه ما لا يعنيه." },
    { id: "ar-nasiha", label: "Short statement", text: "الدين النصيحة." },
    {
      id: "ar-long",
      label: "Longer multi-sentence hadith",
      text: "عن أبي هريرة رضي الله عنه، أن رسول الله صلى الله عليه وسلم قال: من كان يؤمن بالله واليوم الآخر فليقل خيرا أو ليصمت. ومن كان يؤمن بالله واليوم الآخر فليكرم جاره. ومن كان يؤمن بالله واليوم الآخر فليكرم ضيفه.",
    },
  ],
  en: [
    { id: "en-salam", label: "Greeting", text: "Peace be upon you and the mercy and blessings of Allah." },
    { id: "en-niyyah", label: "Intention hadith", text: "Actions are judged by intentions." },
    { id: "en-salawat", label: "Honorific", text: "The Prophet Muhammad, peace and blessings be upon him, said." },
    {
      id: "en-long",
      label: "Longer hadith translation",
      text: "On the authority of Abu Hurairah, may Allah be pleased with him, the Messenger of Allah, peace and blessings be upon him, said: Whoever believes in Allah and the Last Day should speak good or remain silent. Whoever believes in Allah and the Last Day should honor his neighbor. Whoever believes in Allah and the Last Day should honor his guest.",
    },
  ],
};

export const TTS_MODELS = {
  "supertonic-3-int8": {
    id: "supertonic-3-int8",
    family: "supertonic-3",
    version: SUPERTONIC_REV.slice(0, 12),
    engine: "supertonic",
    role: "synthesizer",
    precision: "int8-weight-only",
    recommendedBackend: "wasm",
    available: true,
    isDefault: true,
    langs: ["ar", "en"],
    sampleRate: 44100,
    defaultSteps: 8,
    dialectLabel: { ar: "العربية والإنجليزية", en: "Arabic & English" },
    name: {
      ar: "سوبرتونيك 3 (متوازن · INT8)",
      en: "Supertonic 3 (Balanced · INT8)",
    },
    description: {
      ar: "حزمة موحّدة للعربية والإنجليزية مع ٥ أصوات ذكورية (M1–M5)، دون الحاجة لتحويل صوتي خارجي.",
      en: "Unified Arabic & English neural pack with 5 male voices (M1–M5), G2P-free flow matching at 44.1 kHz.",
    },
    repo: SUPERTONIC_REPO,
    revision: SUPERTONIC_REV,
    upstreamRepo: SUPERTONIC_UPSTREAM_REPO,
    upstreamRevision: SUPERTONIC_UPSTREAM_REV,
    license: "OpenRAIL-M",
    licenseNotice: {
      ar: "أوزان Supertonic 3 من Supertone مرخّصة بموجب BigScience OpenRAIL-M (يُشترط ذكر المصدر والالتزام بقيود الاستخدام المسؤول).",
      en: "Supertonic 3 weights by Supertone, Inc. (weight-only INT8 copy) are licensed under BigScience OpenRAIL-M — attribution and Attachment A use restrictions apply.",
    },
    speedBakedIntoAudio: true,
    defaultVoiceId: "M1",
    files: [
      {
        name: "tts.json",
        role: "config",
        url: hfResolve(SUPERTONIC_REPO, SUPERTONIC_REV, "onnx/tts.json"),
        sizeBytes: 8253,
        sha256: "42078d3aef1cd43ab43021f3c54f47d2d75ceb4e75f627f118890128b06a0d09",
      },
      {
        name: "unicode_indexer.json",
        role: "indexer",
        url: hfResolve(SUPERTONIC_REPO, SUPERTONIC_REV, "onnx/unicode_indexer.json"),
        sizeBytes: 277676,
        sha256: "9bf7346e43883a81f8645c81224f786d43c5b57f3641f6e7671a7d6c493cb24f",
      },
      {
        name: "duration_predictor.onnx",
        role: "duration_predictor",
        url: hfResolve(SUPERTONIC_REPO, SUPERTONIC_REV, "onnx/duration_predictor.onnx"),
        sizeBytes: 3700147,
        sha256: "c3eb91414d5ff8a7a239b7fe9e34e7e2bf8a8140d8375ffb14718b1c639325db",
      },
      {
        name: "text_encoder.onnx",
        role: "text_encoder",
        url: hfResolve(SUPERTONIC_REPO, SUPERTONIC_REV, "onnx/text_encoder.onnx"),
        sizeBytes: 9734378,
        sha256: "67b0975e50689f599a7834255d53a7cfd72a9f028b0f56e0040ba7dc5007d9cf",
      },
      {
        name: "vector_estimator.onnx",
        role: "vector_estimator",
        url: hfResolve(SUPERTONIC_REPO, SUPERTONIC_REV, "onnx/vector_estimator.onnx"),
        sizeBytes: 65769855,
        sha256: "f903a5ed046bb92cf1e557393623d7e709b527d338b042cc0bf9bce417185e5a",
      },
      {
        name: "vocoder.onnx",
        role: "vocoder",
        url: hfResolve(SUPERTONIC_REPO, SUPERTONIC_REV, "onnx/vocoder.onnx"),
        sizeBytes: 25820373,
        sha256: "ab337d1a10ed54c24cb42e0ea9be3733603149517fa0a8f54d07ef816cb766df",
      },
      {
        name: "M1.json",
        role: "style",
        voiceId: "M1",
        url: hfResolve(SUPERTONIC_REPO, SUPERTONIC_REV, "voice_styles/M1.json"),
        sizeBytes: 291748,
        sha256: "e35604687f5d23694b8e91593a93eec0e4eca6c0b02bb8ed69139ab2ea6b0a5b",
      },
      {
        name: "M2.json",
        role: "style",
        voiceId: "M2",
        url: hfResolve(SUPERTONIC_REPO, SUPERTONIC_REV, "voice_styles/M2.json"),
        sizeBytes: 292055,
        sha256: "b76cbf62bac707c710cf0ae5aba5e31eea1a6339a9734bfae33ab98499534a50",
      },
      {
        name: "M3.json",
        role: "style",
        voiceId: "M3",
        url: hfResolve(SUPERTONIC_REPO, SUPERTONIC_REV, "voice_styles/M3.json"),
        sizeBytes: 290198,
        sha256: "ea1ac35ccb91b0d7ecad533a2fbd0eec10c91513d8951e3b25fbba99954e159b",
      },
      {
        name: "M4.json",
        role: "style",
        voiceId: "M4",
        url: hfResolve(SUPERTONIC_REPO, SUPERTONIC_REV, "voice_styles/M4.json"),
        sizeBytes: 291522,
        sha256: "ca8eefad4fcd989c9379032ff3e50738adc547eeb5e221b82593a6d7b3bac303",
      },
      {
        name: "M5.json",
        role: "style",
        voiceId: "M5",
        url: hfResolve(SUPERTONIC_REPO, SUPERTONIC_REV, "voice_styles/M5.json"),
        sizeBytes: 291469,
        sha256: "dd22b92740314321f8ae11c5e87f8dd60d060f15dd3a632b5adf77f471f77af2",
      },
    ],
    totalBytes: 106767674,
  },

  "piper-ar-clartts": {
    id: "piper-ar-clartts",
    family: "piper",
    version: PIPER_REV.slice(0, 12),
    engine: "piper",
    role: "synthesizer",
    precision: "fp32-vits",
    recommendedBackend: "wasm",
    available: true,
    isDefault: false,
    langs: ["ar"],
    sampleRate: 22050,
    requiresPhonemizerWasm: true,
    dialectLabel: { ar: "العربية الفصحى الكلاسيكية (ذكر)", en: "Classical Arabic Male" },
    name: {
      ar: "بايبر الفصحى (Clartts · ذكر)",
      en: "Piper Arabic Classical (Clartts · Male)",
    },
    description: {
      ar: "صوت عربي ذكوري فصيح بنظام VITS (63.2 MB) مخصّص للنصوص الكلاسيكية والمُشكّلة، يعمل عبر محوّل eSpeak-NG WASM.",
      en: "63.2 MB VITS Classical Arabic male voice trained on Clartts audiobooks (CC-BY 4.0 dataset, MIT model). Uses cached eSpeak-NG WASM phonemizer.",
    },
    repo: PIPER_REPO,
    revision: PIPER_REV,
    license: "MIT / CC-BY-4.0 (eSpeak-NG GPL-3.0)",
    licenseNotice: {
      ar: "أوزان Piper (MIT) على بيانات Clartts (CC-BY 4.0)؛ يعتمد على مكون eSpeak-NG WASM المجلوب من CDN (GPL-3.0).",
      en: "Piper model weights (MIT), Clartts Classical Arabic dataset (CC-BY 4.0), and dynamic CDN eSpeak-NG WASM phonemizer (GPL-3.0).",
    },
    speedBakedIntoAudio: true,
    defaultVoiceId: "clartts",
    files: [
      {
        name: "model.onnx.json",
        role: "config",
        url: hfResolve(PIPER_REPO, PIPER_REV, "ar/ar_JO/clartts/medium/ar_JO-clartts-medium.onnx.json"),
        sizeBytes: 6064,
        sha256: "45a33261eefcb92547bda8a2dd3b3071dc3be1b55a9bdaed266a0dd2deb189bd",
      },
      {
        name: "model.onnx",
        role: "acoustic",
        url: hfResolve(PIPER_REPO, PIPER_REV, "ar/ar_JO/clartts/medium/ar_JO-clartts-medium.onnx"),
        sizeBytes: 63221984,
        sha256: "51b34b7b88800a6c76ec6e7ea9a6f968b7c8a76803ca7cf4410b0fc801bc8a09",
      },
    ],
    totalBytes: 63228048,
  },

  "piper-en-joe": {
    id: "piper-en-joe",
    family: "piper",
    version: PIPER_REV.slice(0, 12),
    engine: "piper",
    role: "synthesizer",
    precision: "fp32-vits",
    recommendedBackend: "wasm",
    available: true,
    isDefault: false,
    langs: ["en"],
    sampleRate: 22050,
    requiresPhonemizerWasm: true,
    dialectLabel: { ar: "الإنجليزية الأمريكية (ذكر)", en: "US English Male" },
    name: {
      ar: "بايبر الإنجليزية (Joe · ذكر)",
      en: "Piper English (Joe · Male)",
    },
    description: {
      ar: "صوت إنجليزي أمريكي ذكوري طبيعي بنظام VITS (63.2 MB، ملكية عامة CC0) أسرع وأوضح بكثير من النماذج الصغيرة.",
      en: "63.2 MB US English male VITS voice (MIT weights, CC0 OHF dataset) replacing low-quality small English models.",
    },
    repo: PIPER_REPO,
    revision: PIPER_REV,
    license: "MIT / CC0 (eSpeak-NG GPL-3.0)",
    licenseNotice: {
      ar: "أوزان Piper (MIT) على بيانات OHF (CC0)؛ يعتمد على مكون eSpeak-NG WASM المجلوب من CDN (GPL-3.0).",
      en: "Piper model weights (MIT), OHF dataset (CC0), and dynamic CDN eSpeak-NG WASM phonemizer (GPL-3.0).",
    },
    speedBakedIntoAudio: true,
    defaultVoiceId: "joe",
    files: [
      {
        name: "model.onnx.json",
        role: "config",
        url: hfResolve(PIPER_REPO, PIPER_REV, "en/en_US/joe/medium/en_US-joe-medium.onnx.json"),
        sizeBytes: 6284,
        sha256: "9b91a652090ffa8a49e36569afa9acc8ead2b3a22a950e8e6ca11914f3e85d56",
      },
      {
        name: "model.onnx",
        role: "acoustic",
        url: hfResolve(PIPER_REPO, PIPER_REV, "en/en_US/joe/medium/en_US-joe-medium.onnx"),
        sizeBytes: 63221984,
        sha256: "abf4b998e34045cbd00eaf050de2de620f81ded6eb8b85a24b022a1c2b3f08d2",
      },
    ],
    totalBytes: 63228268,
  },

  "piper-ar-kareem": {
    id: "piper-ar-kareem",
    family: "piper",
    version: SPEACHES_KAREEM_REV.slice(0, 12),
    engine: "piper",
    role: "synthesizer",
    precision: "fp32-vits",
    recommendedBackend: "wasm",
    available: true,
    isDefault: false,
    langs: ["ar"],
    sampleRate: 22050,
    requiresPhonemizerWasm: true,
    dialectLabel: { ar: "العربية الفصحى (كريم · ذكر)", en: "Arabic Male (Kareem)" },
    name: {
      ar: "بايبر العربية (كريم · ذكر)",
      en: "Piper Arabic (Kareem · Male)",
    },
    description: {
      ar: "صوت عربي ذكوري متوسط الحجم بنظام VITS (63.2 MB) من مستودع speaches-ai، يقرأ العربية المشكّلة عبر eSpeak-NG WASM.",
      en: "63.2 MB Arabic male VITS voice mirrored at speaches-ai/piper-ar_JO-kareem-medium via cached eSpeak-NG WASM.",
    },
    repo: SPEACHES_KAREEM_REPO,
    revision: SPEACHES_KAREEM_REV,
    license: "Piper / MIT (upstream dataset unverified; eSpeak-NG GPL-3.0)",
    licenseNotice: {
      ar: "نموذج Piper (MIT) مأخوذ من مرآة speaches-ai بدون بطاقة بيانات مُحقّقة للمصدر الأصلي، مع eSpeak-NG WASM (GPL-3.0).",
      en: "Piper VITS model mirrored by speaches-ai (MIT code; upstream dataset card unverified), using dynamic CDN eSpeak-NG WASM (GPL-3.0).",
    },
    speedBakedIntoAudio: true,
    defaultVoiceId: "kareem",
    files: [
      {
        name: "model.onnx.json",
        role: "config",
        url: hfResolve(SPEACHES_KAREEM_REPO, SPEACHES_KAREEM_REV, "config.json"),
        sizeBytes: 5024,
        sha256: "ea6d9b9d9076dbdb6bf5c98c6a141ef154959d2359709b37855727964e7d6c4d",
      },
      {
        name: "model.onnx",
        role: "acoustic",
        url: hfResolve(SPEACHES_KAREEM_REPO, SPEACHES_KAREEM_REV, "model.onnx"),
        sizeBytes: 63201294,
        sha256: "9e95cab07b679da603bba17c4dec7ab3111320571964ee95c0379603c086491e",
      },
    ],
    totalBytes: 63206318,
  },

  "piper-en-bryce": {
    id: "piper-en-bryce",
    family: "piper",
    version: PIPER_REV.slice(0, 12),
    engine: "piper",
    role: "synthesizer",
    precision: "fp32-vits",
    recommendedBackend: "wasm",
    available: true,
    isDefault: false,
    langs: ["en"],
    sampleRate: 22050,
    requiresPhonemizerWasm: true,
    dialectLabel: { ar: "الإنجليزية الأمريكية (Bryce · ذكر)", en: "US English Male (Bryce)" },
    name: {
      ar: "بايبر الإنجليزية (Bryce · ذكر)",
      en: "Piper English (Bryce · Male)",
    },
    description: {
      ar: "صوت إنجليزي أمريكي ذكوري بنظام VITS (63.5 MB، ملكية عامة) مناسب للسرد باللغة الإنجليزية.",
      en: "63.5 MB US English male VITS voice (MIT weights, public-domain dataset) using cached eSpeak-NG WASM.",
    },
    repo: PIPER_REPO,
    revision: PIPER_REV,
    license: "MIT / Public Domain (eSpeak-NG GPL-3.0)",
    licenseNotice: {
      ar: "أوزان Piper (MIT) على بيانات ملكية عامة، مع محوّل eSpeak-NG WASM من CDN (GPL-3.0).",
      en: "Piper model weights (MIT), public-domain speech dataset, and dynamic CDN eSpeak-NG WASM phonemizer (GPL-3.0).",
    },
    speedBakedIntoAudio: true,
    defaultVoiceId: "bryce",
    files: [
      {
        name: "model.onnx.json",
        role: "config",
        url: hfResolve(PIPER_REPO, PIPER_REV, "en/en_US/bryce/medium/en_US-bryce-medium.onnx.json"),
        sizeBytes: 4966,
        sha256: "7ceb1bc4af6d4e41b6d1edbb86c67e91e01eaa71f66db4cd0ae92ac704d415be",
      },
      {
        name: "model.onnx",
        role: "acoustic",
        url: hfResolve(PIPER_REPO, PIPER_REV, "en/en_US/bryce/medium/en_US-bryce-medium.onnx"),
        sizeBytes: 63531379,
        sha256: "dc9caa6c313199ffb5ac698b6e542fa6cba388aeaf2731e25262e33b9810aef1",
      },
    ],
    totalBytes: 63536345,
  },

  "piper-en-john": {
    id: "piper-en-john",
    family: "piper",
    version: PIPER_REV.slice(0, 12),
    engine: "piper",
    role: "synthesizer",
    precision: "fp32-vits",
    recommendedBackend: "wasm",
    available: true,
    isDefault: false,
    langs: ["en"],
    sampleRate: 22050,
    requiresPhonemizerWasm: true,
    dialectLabel: { ar: "الإنجليزية الأمريكية (John · ذكر)", en: "US English Male (John)" },
    name: {
      ar: "بايبر الإنجليزية (John · ذكر)",
      en: "Piper English (John · Male)",
    },
    description: {
      ar: "صوت إنجليزي أمريكي ذكوري بنظام VITS (63.5 MB، LibriVox ملكية عامة) مناسب لقراءة الكتب والترجمات.",
      en: "63.5 MB US English male VITS voice (MIT weights, public-domain LibriVox audio) using cached eSpeak-NG WASM.",
    },
    repo: PIPER_REPO,
    revision: PIPER_REV,
    license: "MIT / Public Domain (eSpeak-NG GPL-3.0)",
    licenseNotice: {
      ar: "أوزان Piper (MIT) على تسجيلات LibriVox (ملكية عامة)، مع محوّل eSpeak-NG WASM من CDN (GPL-3.0).",
      en: "Piper model weights (MIT), public-domain LibriVox audio, and dynamic CDN eSpeak-NG WASM phonemizer (GPL-3.0).",
    },
    speedBakedIntoAudio: true,
    defaultVoiceId: "john",
    files: [
      {
        name: "model.onnx.json",
        role: "config",
        url: hfResolve(PIPER_REPO, PIPER_REV, "en/en_US/john/medium/en_US-john-medium.onnx.json"),
        sizeBytes: 4965,
        sha256: "af60f177b6b550f3d7a302720c0fb89e7f94a82b5dca464775ef63b1c69ba09a",
      },
      {
        name: "model.onnx",
        role: "acoustic",
        url: hfResolve(PIPER_REPO, PIPER_REV, "en/en_US/john/medium/en_US-john-medium.onnx"),
        sizeBytes: 63531379,
        sha256: "789c6c875726e627ddee93d51d8727859abe9c091c3d141591f4b83c2072e988",
      },
    ],
    totalBytes: 63536344,
  },

  "piper-en-norman": {
    id: "piper-en-norman",
    family: "piper",
    version: PIPER_REV.slice(0, 12),
    engine: "piper",
    role: "synthesizer",
    precision: "fp32-vits",
    recommendedBackend: "wasm",
    available: true,
    isDefault: false,
    langs: ["en"],
    sampleRate: 22050,
    requiresPhonemizerWasm: true,
    dialectLabel: { ar: "الإنجليزية الأمريكية (Norman · ذكر)", en: "US English Male (Norman)" },
    name: {
      ar: "بايبر الإنجليزية (Norman · ذكر)",
      en: "Piper English (Norman · Male)",
    },
    description: {
      ar: "صوت إنجليزي أمريكي ذكوري بنظام VITS (63.5 MB، LibriVox ملكية عامة) مناسب للسرد الإنجليزي.",
      en: "63.5 MB US English male VITS voice (MIT weights, public-domain LibriVox audio) using cached eSpeak-NG WASM.",
    },
    repo: PIPER_REPO,
    revision: PIPER_REV,
    license: "MIT / Public Domain (eSpeak-NG GPL-3.0)",
    licenseNotice: {
      ar: "أوزان Piper (MIT) على تسجيلات LibriVox (ملكية عامة)، مع محوّل eSpeak-NG WASM من CDN (GPL-3.0).",
      en: "Piper model weights (MIT), public-domain LibriVox audio, and dynamic CDN eSpeak-NG WASM phonemizer (GPL-3.0).",
    },
    speedBakedIntoAudio: true,
    defaultVoiceId: "norman",
    files: [
      {
        name: "model.onnx.json",
        role: "config",
        url: hfResolve(PIPER_REPO, PIPER_REV, "en/en_US/norman/medium/en_US-norman-medium.onnx.json"),
        sizeBytes: 4968,
        sha256: "6c2db7f558a4a8deb9fe822583c1c5105f6c4e834dd0f9de8ad17a888ee9fe1d",
      },
      {
        name: "model.onnx",
        role: "acoustic",
        url: hfResolve(PIPER_REPO, PIPER_REV, "en/en_US/norman/medium/en_US-norman-medium.onnx"),
        sizeBytes: 63531379,
        sha256: "b9739443232a80a59c7d18810dd856899bf16a7964725f5ab81ea49b1351cb71",
      },
    ],
    totalBytes: 63536347,
  },

  "piper-en-northern": {
    id: "piper-en-northern",
    family: "piper",
    version: PIPER_REV.slice(0, 12),
    engine: "piper",
    role: "synthesizer",
    precision: "fp32-vits",
    recommendedBackend: "wasm",
    available: true,
    isDefault: false,
    langs: ["en"],
    sampleRate: 22050,
    requiresPhonemizerWasm: true,
    dialectLabel: { ar: "الإنجليزية البريطانية (شمال إنجلترا · ذكر)", en: "UK English Male (Northern)" },
    name: {
      ar: "بايبر البريطانية (شمال إنجلترا · ذكر)",
      en: "Piper UK English (Northern Male)",
    },
    description: {
      ar: "صوت إنجليزي بريطاني ذكوري بنظام VITS (63.2 MB، OpenSLR-83 CC-BY-SA 4.0) عبر eSpeak-NG WASM.",
      en: "63.2 MB British Northern English male VITS voice (MIT weights, OpenSLR-83 CC-BY-SA 4.0) using cached eSpeak-NG WASM.",
    },
    repo: PIPER_REPO,
    revision: PIPER_REV,
    license: "MIT / CC-BY-SA-4.0 (eSpeak-NG GPL-3.0)",
    licenseNotice: {
      ar: "أوزان Piper (MIT) على بيانات OpenSLR-83 (CC-BY-SA 4.0)؛ يعتمد على eSpeak-NG WASM من CDN (GPL-3.0).",
      en: "Piper model weights (MIT), OpenSLR-83 dataset (CC-BY-SA 4.0), and dynamic CDN eSpeak-NG WASM phonemizer (GPL-3.0).",
    },
    speedBakedIntoAudio: true,
    defaultVoiceId: "northern_english_male",
    files: [
      {
        name: "model.onnx.json",
        role: "config",
        url: hfResolve(
          PIPER_REPO,
          PIPER_REV,
          "en/en_GB/northern_english_male/medium/en_GB-northern_english_male-medium.onnx.json"
        ),
        sizeBytes: 6267,
        sha256: "0159d481609238e47e31114496d004b86d7b49d1f95a81adfb6e5ff758d99013",
      },
      {
        name: "model.onnx",
        role: "acoustic",
        url: hfResolve(
          PIPER_REPO,
          PIPER_REV,
          "en/en_GB/northern_english_male/medium/en_GB-northern_english_male-medium.onnx"
        ),
        sizeBytes: 63221984,
        sha256: "41199d55776c142c151e018cf77bea80ca5f01b7b834f81cd781df5b751bf2fb",
      },
    ],
    totalBytes: 63228251,
  },

  "tiny-voca-ar-v2.1": {
    id: "tiny-voca-ar-v2.1",
    family: "tiny-voca",
    version: TINY_VOCA_AR_REV.slice(0, 12),
    engine: "tiny-voca-ar",
    role: "synthesizer",
    precision: "fp32-light",
    recommendedBackend: "wasm",
    available: true,
    isDefault: false,
    langs: ["ar"],
    sampleRate: 24000,
    dialectLabel: { ar: "العربية الفصحى v2.1 (8 أصوات + تنويعات)", en: "MSA Arabic v2.1 (8 voices + variations)" },
    name: {
      ar: "تايني فوكا العربية v2.1 (٨ أصوات وتنويعات)",
      en: "Tiny-Voca Arabic v2.1 (8 Voices & Variations)",
    },
    description: {
      ar: "إصدار 2.1 فائق الخفة (~٢١ ميجابايت) بجميع أصواته الثمانية (٤ ذكورية أساسية + ٤ أنثوية ثانوية) مع ٥ تنويعات للنبرة والطبقة الصوتية وتحكم حي بالدرجة والمدى.",
      en: "Ultra-fast ~21 MB v2.1 MSA Arabic ONNX model (Apache 2.0) with all 8 voices (4 primary male + 4 optional female), 5 acoustic variations, and live pitch shift/range control.",
    },
    repo: TINY_VOCA_AR_REPO,
    revision: TINY_VOCA_AR_REV,
    license: "Apache-2.0",
    licenseNotice: {
      ar: "Tiny-Voca Arabic v2.1 (oddadmix / n4ze3m) مرخّص بموجب Apache 2.0.",
      en: "Tiny-Voca Arabic v2.1 (oddadmix, based on n4ze3m/tiny-voca) is licensed under Apache 2.0.",
    },
    speedBakedIntoAudio: true,
    defaultVoiceId: "am6",
    files: [
      {
        name: "model.json",
        role: "config",
        url: hfResolve(TINY_VOCA_AR_REPO, TINY_VOCA_AR_REV, "onnx/model.json"),
        sizeBytes: 871,
        sha256: "e622c35c3a872633b6655da174fd20fc26572816f321678c3c379d9f8031a984",
      },
      {
        name: "model.onnx",
        role: "acoustic",
        url: hfResolve(TINY_VOCA_AR_REPO, TINY_VOCA_AR_REV, "onnx/model.onnx"),
        sizeBytes: 21374796,
        sha256: "5e4d26c9188345142080dd84f1382678e8ec066798bdf36607a42ad23ab2d1ca",
      },
    ],
    totalBytes: 21375667,
  },

  "nabra-7m-ar": {
    id: "nabra-7m-ar",
    family: "nabra",
    version: NABRA_REV.slice(0, 12),
    engine: "nabra",
    role: "synthesizer",
    optionalFemaleOnly: true,
    precision: "fp16",
    recommendedBackend: "wasm",
    available: true,
    isDefault: false,
    langs: ["ar"],
    sampleRate: 24000,
    requiresPhonemizerWasm: true,
    dialectLabel: { ar: "العربية الفصحى (أنثى اختياري)", en: "MSA Arabic (Female option)" },
    name: {
      ar: "نبرة 7M العربية (أنثى اختياري · FP16)",
      en: "Nabra-7M Arabic (Optional Female · FP16)",
    },
    description: {
      ar: "نموذج Kokoro فائق السرعة (16.5 MB فقط). لا يتضمن حاليًا إلا صوتًا أنثويًا (af_msa)، لذا يظهر كخيار ثانوي عند تفعيل الأصوات الأنثوية.",
      en: "16.5 MB Kokoro-distilled Arabic MSA model (Apache 2.0, 24 kHz). Ships female voice `af_msa` only, so hidden unless optional female voices are enabled.",
    },
    repo: NABRA_REPO,
    revision: NABRA_REV,
    license: "Apache-2.0 (eSpeak-NG GPL-3.0)",
    licenseNotice: {
      ar: "Nabra-7M-Distill-ONNX (oddadmix) مرخّص بموجب Apache 2.0 مع eSpeak-NG WASM (GPL-3.0).",
      en: "Nabra-7M-Distill-ONNX (oddadmix) is licensed under Apache 2.0; uses cached CDN eSpeak-NG WASM (GPL-3.0).",
    },
    speedBakedIntoAudio: true,
    defaultVoiceId: "af_msa",
    files: [
      {
        name: "config.json",
        role: "config",
        url: hfResolve(NABRA_REPO, NABRA_REV, "config.json"),
        sizeBytes: 2155,
        sha256: "4e203206481813c0d3cb9e1b8c308d54c10f9e416dd6931036deb2c7e03b241e",
      },
      {
        name: "af_msa.bin",
        role: "voice",
        voiceId: "af_msa",
        url: hfResolve(NABRA_REPO, NABRA_REV, "voices/af_msa.bin"),
        sizeBytes: 522240,
        sha256: "129d447a7c9bdce1d5b6cb5ecb789bbfd9f427b7775131a97dfa5638583b3b92",
      },
      {
        name: "model_fp16.onnx",
        role: "acoustic",
        url: hfResolve(NABRA_REPO, NABRA_REV, "onnx/model_fp16.onnx"),
        sizeBytes: 15969086,
        sha256: "cafb38ee0d39629c1e228fd7f120bb8dbec896342880f3ac8318cfc10e3f19ff",
      },
    ],
    totalBytes: 16493481,
  },

  "libtashkeel-v1": {
    id: "libtashkeel-v1",
    family: "libtashkeel",
    version: LIBTASHKEEL_REV.slice(0, 12),
    engine: "libtashkeel",
    role: "diacritizer",
    isUtility: true,
    precision: "fp32-light",
    recommendedBackend: "wasm",
    available: true,
    isDefault: false,
    langs: ["ar"],
    sampleRate: 0,
    dialectLabel: { ar: "مُشكِّل آلي للعربية (4.8 MB)", en: "Arabic Auto-Tashkeel (4.8 MB)" },
    name: {
      ar: "مُشكِّل العربية الذكي (libtashkeel)",
      en: "libtashkeel Arabic Diacritizer",
    },
    description: {
      ar: "نموذج خفيف جدًا (4.79 MB) يضبط حركات النصوص العربية غير المشكّلة في الذاكرة قبل النطق لتحسين مخارج Piper وTiny-Voca وSupertonic دون المساس بالقرآن.",
      en: "4.79 MB ONNX Arabic diacritic restorer (MIT/Apache-2.0). Improves Piper, Tiny-Voca v2.1, Nabra & Supertonic pronunciation on unvowelized non-Quran text.",
    },
    repo: LIBTASHKEEL_REPO,
    revision: LIBTASHKEEL_REV,
    license: "MIT / Apache-2.0",
    licenseNotice: {
      ar: "libtashkeel (mush42) مرخّص بموجب MIT / Apache 2.0.",
      en: "libtashkeel by mush42 is dual-licensed under MIT / Apache 2.0.",
    },
    files: [
      {
        name: "model.onnx",
        role: "diacritizer",
        url: ghRaw(LIBTASHKEEL_REPO, LIBTASHKEEL_REV, "crates/core/data/ort/model.onnx"),
        sizeBytes: 4788213,
        sha256: "52c40d42ca094ff9ff07a091d0a1eafd7baa5cf2388e60a9cc89bacd8e5e955f",
      },
    ],
    totalBytes: 4788213,
  },

  system: {
    id: "system",
    family: "system",
    version: "os-native",
    engine: "system",
    role: "synthesizer",
    available: true,
    isDefault: false,
    langs: ["ar", "en"],
    sampleRate: 24000,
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
    defaultVoiceId: "default",
    files: [],
    totalBytes: 0,
  },
};

export function listTtsModels(lang = null, { includeUtilities = false } = {}) {
  let all = Object.values(TTS_MODELS);
  if (!includeUtilities) {
    all = all.filter((m) => !m.isUtility);
  }
  if (!lang) return all;
  const short = String(lang).toLowerCase().startsWith("ar") ? "ar" : "en";
  return all.filter((m) => m.langs.includes(short));
}

export function getTtsModel(id) {
  if (!id || typeof id !== "string") return null;
  const modelId = id.includes(":") ? id.split(":")[0] : id;
  return TTS_MODELS[modelId] || null;
}

export function isLegacyModelId(id) {
  const raw = String(id || "").toLowerCase();
  return (
    raw.startsWith("silma-v1") ||
    raw.startsWith("3arab") ||
    raw.startsWith("a3s-") ||
    raw.startsWith("tiny-voca-en")
  );
}
