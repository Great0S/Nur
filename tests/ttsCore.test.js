import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  DEFAULT_MODEL_ID,
  DEFAULT_VOICE_KEY,
  EVALUATION_SUITE,
  TTS_MODELS,
  getTtsModel,
  isLegacyModelId,
  listTtsModels,
} from "../src/lib/tts/models.js";
import {
  ARABIC_VOICES,
  ENGLISH_VOICES,
  OPTIONAL_FEMALE_VOICES,
  TINY_VOCA_MALE_STYLES,
  TINY_VOCA_OPTIONAL_FEMALE_STYLES,
  TINY_VOCA_VARIATIONS,
  formatTinyVocaVoiceId,
  formatVoiceKey,
  listVoicesForLang,
  migrateLegacyVoiceKey,
  parseVoiceKey,
  resolveTinyVocaVoiceIndex,
  resolveTinyVocaVoiceParams,
  splitTinyVocaVoiceId,
} from "../src/lib/tts/voiceRegistry.js";
import {
  encodeSupertonicIds,
  preprocessSupertonicText,
} from "../src/lib/tts/providers/supertonic.js";
import {
  expandArabicNumbers,
  phonemizeTinyVocaArabic,
} from "../src/lib/tts/providers/tiny-voca-ar.js";
import {
  applyLibtashkeelTargets,
  isArabicDiacritized,
  prepareLibtashkeelInputs,
} from "../src/lib/tts/providers/libtashkeel.js";
import { encodePiperPhonemeIds } from "../src/lib/tts/providers/piper.js";
import {
  cleanNabraPhonemes,
  tokenizeNabraPhonemes,
} from "../src/lib/tts/providers/nabra.js";
import { splitIntoSentences } from "../src/lib/tts/streamPlayer.js";
import {
  PREPROCESSING_VERSION,
  normalizeForSpeechCopy,
  splitQuranProtectedSegments,
} from "../src/lib/tts/normalize.js";
import { buildAudioCacheKey } from "../src/lib/tts/audioCache.js";
import { evaluatePreDownloadCapabilities, evaluateRtfGate } from "../src/lib/tts/gating.js";
import { createSha256 } from "../src/lib/tts/modelStore.js";
import {
  DEFAULT_SUPERTONIC_STEPS,
  buildSessionCacheKey,
  normalizeBackendPreference,
  normalizeRtfLimit,
  normalizeSupertonicSteps,
  resolveBackendPlan,
  resolveDefaultCpuThreads,
  resolveEffectiveThreads,
  shouldEnableCpuArena,
} from "../src/lib/tts/computePolicy.js";

test("registry contains Supertonic 3, Piper AR/EN, Tiny-Voca AR v2.1, optional Nabra, libtashkeel & System without tiny-voca-en", () => {
  const synthIds = listTtsModels().map((m) => m.id).sort();
  assert.deepEqual(synthIds, [
    "nabra-7m-ar",
    "piper-ar-clartts",
    "piper-ar-kareem",
    "piper-en-bryce",
    "piper-en-joe",
    "piper-en-john",
    "piper-en-norman",
    "piper-en-northern",
    "supertonic-3-int8",
    "system",
    "tiny-voca-ar-v2.1",
  ]);
  const allIds = listTtsModels(null, { includeUtilities: true }).map((m) => m.id).sort();
  assert.ok(allIds.includes("libtashkeel-v1"));
  assert.equal(TTS_MODELS["tiny-voca-en"], undefined);

  assert.equal(DEFAULT_MODEL_ID, "supertonic-3-int8");
  assert.equal(DEFAULT_VOICE_KEY, "supertonic-3-int8:M1");
  assert.equal(TTS_MODELS["supertonic-3-int8"].isDefault, true);
  assert.equal(TTS_MODELS["supertonic-3-int8"].license, "OpenRAIL-M");
  assert.equal(TTS_MODELS["tiny-voca-ar-v2.1"].license, "Apache-2.0");
  assert.equal(TTS_MODELS["piper-ar-clartts"].totalBytes, 63228048);
  assert.equal(TTS_MODELS["piper-ar-kareem"].totalBytes, 63206318);
  assert.equal(TTS_MODELS["piper-en-joe"].totalBytes, 63228268);
  assert.equal(TTS_MODELS["piper-en-bryce"].totalBytes, 63536345);
  assert.equal(TTS_MODELS["piper-en-john"].totalBytes, 63536344);
  assert.equal(TTS_MODELS["piper-en-norman"].totalBytes, 63536347);
  assert.equal(TTS_MODELS["piper-en-northern"].totalBytes, 63228251);
  assert.equal(TTS_MODELS["nabra-7m-ar"].optionalFemaleOnly, true);
  assert.equal(TTS_MODELS["libtashkeel-v1"].isUtility, true);

  assert.equal(getTtsModel("supertonic-3-int8:M3")?.id, "supertonic-3-int8");
  assert.equal(isLegacyModelId("silma-v1-int8"), true);
  assert.equal(isLegacyModelId("3arab-v2"), true);
  assert.equal(isLegacyModelId("a3s-omar"), true);
  assert.equal(isLegacyModelId("tiny-voca-en:am6"), true);
  assert.equal(isLegacyModelId("piper-ar-clartts"), false);
  assert.equal(isLegacyModelId("piper-ar-kareem"), false);
  assert.equal(EVALUATION_SUITE.ar.length, 6);
  assert.equal(EVALUATION_SUITE.en.length, 4);
});

test("male-first voice registry migrates tiny-voca-en and isolates female voices", () => {
  const arPrimary = listVoicesForLang("ar");
  const enPrimary = listVoicesForLang("en");
  assert.ok(arPrimary.every((v) => v.gender === "male"));
  assert.ok(enPrimary.every((v) => v.gender === "male"));
  assert.ok(!arPrimary.some((v) => v.modelId === "nabra-7m-ar"));
  assert.ok(arPrimary.some((v) => v.modelId === "piper-ar-clartts"));
  assert.ok(arPrimary.some((v) => v.key === "piper-ar-kareem:kareem"));
  assert.ok(enPrimary.some((v) => v.modelId === "piper-en-joe"));
  assert.ok(enPrimary.some((v) => v.key === "piper-en-bryce:bryce"));
  assert.ok(enPrimary.some((v) => v.key === "piper-en-john:john"));
  assert.ok(enPrimary.some((v) => v.key === "piper-en-norman:norman"));
  assert.ok(enPrimary.some((v) => v.key === "piper-en-northern:northern_english_male"));
  assert.equal(ARABIC_VOICES[0].key, "supertonic-3-int8:M1");
  assert.equal(ENGLISH_VOICES[0].key, "supertonic-3-int8:M1");

  const arWithFemale = listVoicesForLang("ar", { includeFemale: true });
  assert.equal(arWithFemale.length, arPrimary.length + OPTIONAL_FEMALE_VOICES.ar.length);
  assert.ok(arWithFemale.some((v) => v.key === "nabra-7m-ar:af_msa" && v.gender === "female"));

  assert.equal(migrateLegacyVoiceKey("silma-v1-int8"), "supertonic-3-int8:M1");
  assert.equal(migrateLegacyVoiceKey("3arab-v2"), "supertonic-3-int8:M1");
  assert.equal(migrateLegacyVoiceKey("a3s-omar"), "supertonic-3-int8:M1");
  assert.equal(migrateLegacyVoiceKey("tiny-voca-en:am6"), "supertonic-3-int8:M1");
  assert.equal(migrateLegacyVoiceKey("libtashkeel-v1"), "supertonic-3-int8:M1");
  assert.equal(migrateLegacyVoiceKey("tiny-voca-ar-v2.1:sm3"), "tiny-voca-ar-v2.1:sm3");
  assert.equal(migrateLegacyVoiceKey("piper-ar-kareem:kareem"), "piper-ar-kareem:kareem");
  assert.equal(migrateLegacyVoiceKey("piper-en-joe:joe"), "piper-en-joe:joe");
  assert.equal(migrateLegacyVoiceKey("piper-en-northern:northern_english_male"), "piper-en-northern:northern_english_male");

  assert.deepEqual(parseVoiceKey("tiny-voca-en:sm3"), {
    modelId: "supertonic-3-int8",
    voiceId: "M1",
    migrated: true,
  });
  assert.equal(formatVoiceKey("supertonic-3-int8", "M4"), "supertonic-3-int8:M4");

  const tinyMaleAr = arPrimary.filter((v) => v.modelId === "tiny-voca-ar-v2.1");
  const tinyFemaleAr = OPTIONAL_FEMALE_VOICES.ar.filter((v) => v.modelId === "tiny-voca-ar-v2.1");
  assert.equal(tinyMaleAr.length, TINY_VOCA_MALE_STYLES.length * TINY_VOCA_VARIATIONS.length);
  assert.equal(tinyFemaleAr.length, TINY_VOCA_OPTIONAL_FEMALE_STYLES.length * TINY_VOCA_VARIATIONS.length);
  assert.ok(TINY_VOCA_MALE_STYLES.every((s) => tinyMaleAr.some((v) => v.voiceId === s.id)));
  assert.ok(TINY_VOCA_OPTIONAL_FEMALE_STYLES.every((s) => tinyFemaleAr.some((v) => v.voiceId === s.id)));

  assert.equal(resolveTinyVocaVoiceIndex("a000"), 0);
  assert.equal(resolveTinyVocaVoiceIndex("am6"), 1);
  assert.equal(resolveTinyVocaVoiceIndex("nf2"), 2);
  assert.equal(resolveTinyVocaVoiceIndex("nm2"), 3);
  assert.equal(resolveTinyVocaVoiceIndex("sf1"), 4);
  assert.equal(resolveTinyVocaVoiceIndex("sm3"), 5);
  assert.equal(resolveTinyVocaVoiceIndex("pf4"), 6);
  assert.equal(resolveTinyVocaVoiceIndex("pm2"), 7);
  assert.equal(resolveTinyVocaVoiceIndex("sm3~deep"), 5);

  assert.deepEqual(splitTinyVocaVoiceId("pf4~expressive"), {
    baseVoiceId: "pf4",
    variationId: "expressive",
  });
  assert.equal(formatTinyVocaVoiceId("am6", "default"), "am6");
  assert.equal(formatTinyVocaVoiceId("am6~deep", "bright"), "am6~bright");

  const resolvedDeep = resolveTinyVocaVoiceParams("sm3~deep");
  assert.deepEqual(resolvedDeep, {
    baseVoiceId: "sm3",
    voiceIndex: 5,
    variationId: "deep",
    pitchShiftSemitones: -2.5,
    pitchShiftLogF0: -0.145,
    pitchRange: 0.9,
  });

  const resolvedClamped = resolveTinyVocaVoiceParams("nf2", {
    pitchShiftSemitones: -12,
    pitchRange: 3.0,
  });
  assert.equal(resolvedClamped.voiceIndex, 2);
  assert.equal(resolvedClamped.pitchShiftSemitones, -6);
  assert.equal(resolvedClamped.pitchRange, 1.6);
});

test("Supertonic text preprocessing preserves tashkeel and maps unindexed Arabic chars safely", () => {
  const input = "قَالَ رَسُولُ ٱللَّهِ؛ الدِّينُ النَّصِيحَةُ";
  const tagged = preprocessSupertonicText(input, "ar");
  assert.ok(tagged.startsWith("<ar>"));
  assert.ok(tagged.endsWith("</ar>"));
  assert.ok(!tagged.includes("؛"), "Arabic semicolon should be mapped to ASCII semicolon");
  assert.ok(!tagged.includes("ٱ"), "Alif wasla should be mapped to bare alif");
  assert.ok(tagged.includes("\u064E"), "Fatha tashkeel must be preserved");
  assert.ok(tagged.includes("\u0650"), "Kasra tashkeel must be preserved");

  const enTagged = preprocessSupertonicText("Actions are judged by intentions", "en");
  assert.equal(enTagged, "<en>Actions are judged by intentions.</en>");

  const fakeIndexer = new Array(0x0700).fill(-1);
  fakeIndexer["<".codePointAt(0)] = 1;
  fakeIndexer["a".codePointAt(0)] = 2;
  fakeIndexer["r".codePointAt(0)] = 3;
  fakeIndexer[">".codePointAt(0)] = 4;
  fakeIndexer["/".codePointAt(0)] = 5;
  const encoded = encodeSupertonicIds(fakeIndexer, "a؛b", "ar");
  assert.ok(encoded.ids.length > 0);
  assert.ok(Array.from(encoded.ids).every((id) => id >= 0n));
});

test("Tiny-Voca Arabic phonemizer preserves supplied tashkeel, links wasl, and expands numbers", () => {
  const sentence = "كَانَ سَامِي فِي الْبَيْتِ حِينَ بَدَأَ الْمَطَرُ.";
  const ph = phonemizeTinyVocaArabic(sentence);
  const rendered = [];
  for (let i = 0; i < ph.symbols.length; i += 1) {
    const s = ph.symbols[i];
    if (s === "<bos>" || s === "<eos>") continue;
    rendered.push(ph.stress[i] === 1n ? `ˈ${s}` : s);
  }
  assert.equal(
    rendered.join(" "),
    "k ˈaː n a <sp> s ˈaː m iː <sp> f ˈi <sp> l b ˈa j t i <sp> ħ ˈiː n a <sp> b ˈa d a ʔ a <sp> l m ˈɑ tˤ ɑ r ."
  );

  assert.ok(expandArabicNumbers("12").includes("اثنا عشر"));
  const bare = phonemizeTinyVocaArabic("كتب");
  const barePhones = bare.symbols.filter((s) => s !== "<bos>" && s !== "<eos>");
  assert.deepEqual(barePhones, ["k", "t", "b"]);
});

test("libtashkeel input/hint builder preserves partial harakat and skips already-diacritized text", () => {
  assert.equal(isArabicDiacritized("السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ"), true);
  assert.equal(isArabicDiacritized("السلام عليكم ورحمة الله وبركاته"), false);

  const sample = "بِسمِ الله ABC 12";
  const prepared = prepareLibtashkeelInputs(sample);
  assert.equal(prepared.cleanChars.join(""), "بسم الله  ##");
  // First char 'ب' had kasra (hint ID 7), 'س' had none (hint ID 1), 'م' had kasra (hint ID 7)
  assert.equal(prepared.diacIds[0], 7n);
  assert.equal(prepared.diacIds[1], 1n);
  assert.equal(prepared.diacIds[2], 7n);

  // Reconstruct using mock target IDs matching seqLength (kasra=7, sukoon=14, kasra=7, rest="")
  const mockTargets = new Array(prepared.seqLength).fill(1);
  mockTargets[0] = 7;
  mockTargets[1] = 14;
  mockTargets[2] = 7;
  const restored = applyLibtashkeelTargets(prepared, mockTargets, null, { taskeen: "off" });
  assert.equal(restored, "بِسْمِ الله ABC 12");
});

test("Piper phoneme ID encoder and Nabra cleaner/tokenizer match model specs", () => {
  const piperMap = { _: [0], "^": [1], $: [2], " ": [3], a: [14], b: [15] };
  assert.deepEqual(encodePiperPhonemeIds(["a", " ", "b"], piperMap), [1, 14, 0, 3, 0, 15, 0, 2]);

  const cleaned = cleanNabraPhonemes("mˈa.rˤħa[b]dʒaɪ");
  assert.equal(cleaned, "mˈarħabʤI");
  const tok = tokenizeNabraPhonemes(cleaned);
  assert.equal(tok.ids[0], 0);
  assert.equal(tok.ids[tok.ids.length - 1], 0);
  assert.ok(tok.ids.includes(8), "Must map ħ to EXTRA_SYMBOLS id 8");
  assert.ok(tok.ids.includes(82), "Must map ʤ diphthong token");
  assert.ok(tok.ids.includes(25), "Must map I diphthong token");
});

test("splitIntoSentences groups narration safely for streaming playback", () => {
  const longText =
    "Actions are judged by intentions. Every person will have what they intended. Whoever emigrates for Allah and His Messenger, then their emigration is for Allah and His Messenger.";
  const chunks = splitIntoSentences(longText, 90);
  assert.ok(chunks.length >= 2);
  assert.ok(chunks.every((c) => c.length > 0));
});

test("Quran guard blocks pure Quran text and splits quoted ayahs cleanly", () => {
  const pure = splitQuranProtectedSegments("بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ", { isQuran: true });
  assert.equal(pure.isPureQuran, true);
  assert.equal(pure.hasQuran, true);

  const mixed = splitQuranProtectedSegments(
    "قال الله تعالى: ﴿قُلْ هُوَ اللَّهُ أَحَدٌ﴾، وهي تعدل ثلث القرآن."
  );
  assert.equal(mixed.isPureQuran, false);
  assert.equal(mixed.hasQuran, true);
  assert.equal(mixed.quranSegments.length, 1);
  assert.ok(mixed.segments.some((s) => s.type === "speech"));
});

test("normalizeForSpeechCopy cleans control chars and citations without mutating input or harakat", () => {
  const original = "قَالَ رَسُولُ اللهِـ [12]: «الدِّينُ النَّصِيحَةُ»";
  const copy = normalizeForSpeechCopy(original, "ar");
  assert.ok(original.includes("[12]"));
  assert.ok(original.includes("ـ"));
  assert.ok(!copy.includes("[12]"));
  assert.ok(!copy.includes("ـ"));
  assert.ok(copy.includes("\u064E"), "Must preserve fatha");
  assert.ok(copy.includes("\u0650"), "Must preserve kasra");
  assert.ok(copy.includes('"'));

  const enCopy = normalizeForSpeechCopy("<b>Prophet</b> Muhammad (PBUH) [1] said.", "en");
  assert.ok(!enCopy.includes("<b>"));
  assert.ok(!enCopy.includes("[1]"));
});

test("audio cache key isolates model, voice, language, speed (when baked), steps, and libtashkeel", () => {
  const base = {
    modelId: "supertonic-3-int8",
    modelVersion: "95618f5d61ce",
    voice: "supertonic-3-int8:M1",
    lang: "ar",
    normalizedText: "السلام عليكم",
    preprocessingVersion: PREPROCESSING_VERSION,
    speed: 1,
    speedBakedIntoAudio: true,
    steps: 8,
    diacritizedByLibtashkeel: false,
  };
  assert.notEqual(
    buildAudioCacheKey({ ...base, steps: 8 }),
    buildAudioCacheKey({ ...base, steps: 5 })
  );
  assert.notEqual(
    buildAudioCacheKey({ ...base, diacritizedByLibtashkeel: false }),
    buildAudioCacheKey({ ...base, diacritizedByLibtashkeel: true })
  );
  assert.notEqual(
    buildAudioCacheKey({ ...base, voice: "supertonic-3-int8:M1" }),
    buildAudioCacheKey({ ...base, voice: "supertonic-3-int8:M2" })
  );
  assert.notEqual(
    buildAudioCacheKey({ ...base, speed: 1.0 }),
    buildAudioCacheKey({ ...base, speed: 1.25 })
  );
  assert.notEqual(
    buildAudioCacheKey({
      ...base,
      modelId: "tiny-voca-ar-v2.1",
      voice: "tiny-voca-ar-v2.1:am6",
      pitchShiftSemitones: 0,
      pitchRange: 1.0,
    }),
    buildAudioCacheKey({
      ...base,
      modelId: "tiny-voca-ar-v2.1",
      voice: "tiny-voca-ar-v2.1:am6",
      pitchShiftSemitones: -2.5,
      pitchRange: 0.9,
    })
  );
});

test("compute policy validates Supertonic steps, threads, arena, backend, and RTF gating", () => {
  assert.equal(DEFAULT_SUPERTONIC_STEPS, 8);
  assert.equal(normalizeSupertonicSteps(5), 5);
  assert.equal(normalizeSupertonicSteps(8), 8);
  assert.equal(normalizeSupertonicSteps(10), 10);
  assert.equal(normalizeSupertonicSteps(99), 8);
  assert.equal(normalizeRtfLimit(20), 20);
  assert.equal(normalizeRtfLimit(999), 20);
  assert.equal(normalizeBackendPreference("invalid"), "auto");

  assert.equal(resolveDefaultCpuThreads(8), 4);
  assert.deepEqual(
    resolveEffectiveThreads({ requestedThreads: 4, hardwareConcurrency: 8, crossOriginIsolated: false }),
    { cores: 8, defaultThreads: 4, requestedThreads: 4, activeThreads: 1, limitedByIsolation: true }
  );
  assert.equal(shouldEnableCpuArena(2), false);
  assert.equal(shouldEnableCpuArena(4), true);

  const plan = resolveBackendPlan({
    modelSpec: TTS_MODELS["supertonic-3-int8"],
    globalBackend: "webgpu",
    hasWebGpu: true,
  });
  assert.equal(plan.useWebGpu, true);
  assert.notEqual(
    buildSessionCacheKey({ modelId: "supertonic-3-int8", desiredBackend: "wasm", activeThreads: 1, useCpuArena: false }),
    buildSessionCacheKey({ modelId: "supertonic-3-int8", desiredBackend: "wasm", activeThreads: 4, useCpuArena: true })
  );

  assert.equal(evaluateRtfGate({ synthTimeMs: 1200, audioDurationMs: 1000, threshold: 2.5 }).tier, "fast");
  assert.equal(evaluateRtfGate({ synthTimeMs: 8000, audioDurationMs: 1000, threshold: 20 }).tier, "caching");
  assert.equal(evaluateRtfGate({ synthTimeMs: 25000, audioDurationMs: 1000, threshold: 20 }).passed, false);
  assert.equal(
    evaluatePreDownloadCapabilities({ requiredBytes: 100_000_000, freeBytes: 50_000_000, hasWasm: true }).supported,
    false
  );
});

test("SHA-256 helper, public/models/manifest.json, and 3arab-TTS Colab notebook are valid", () => {
  const h = createSha256();
  h.update(new TextEncoder().encode("abc"));
  assert.equal(h.hex(), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");

  const manifestPath = path.resolve(process.cwd(), "public/models/manifest.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  assert.equal(manifest.defaultModelId, "supertonic-3-int8");
  assert.equal(manifest.defaultVoiceId, "M1");
  assert.equal(manifest.models["supertonic-3-int8"]?.license, "OpenRAIL-M");
  assert.ok(manifest.models["piper-ar-clartts"]?.license?.includes("CC-BY-4.0"));
  assert.equal(manifest.models["piper-ar-kareem"]?.totalBytes, 63206318);
  assert.ok(manifest.models["piper-en-joe"]?.license?.includes("CC0"));
  assert.equal(manifest.models["piper-en-bryce"]?.totalBytes, 63536345);
  assert.equal(manifest.models["piper-en-john"]?.totalBytes, 63536344);
  assert.equal(manifest.models["piper-en-norman"]?.totalBytes, 63536347);
  assert.ok(manifest.models["piper-en-northern"]?.license?.includes("CC-BY-SA-4.0"));
  assert.equal(manifest.models["tiny-voca-ar-v2.1"]?.license, "Apache-2.0");
  assert.deepEqual(manifest.models["tiny-voca-ar-v2.1"]?.maleVoices, ["am6", "sm3", "nm2", "pm2"]);
  assert.deepEqual(manifest.models["tiny-voca-ar-v2.1"]?.optionalFemaleVoices, ["a000", "sf1", "nf2", "pf4"]);
  assert.deepEqual(manifest.models["tiny-voca-ar-v2.1"]?.variations, ["default", "deep", "steady", "expressive", "bright"]);
  assert.ok(manifest.models["nabra-7m-ar"]?.license?.includes("Apache-2.0"));
  assert.equal(manifest.models["libtashkeel-v1"]?.license, "MIT / Apache-2.0");
  assert.equal(manifest.models["tiny-voca-en"], undefined);
  assert.ok(Array.isArray(manifest.pregeneratedHadith?.items));

  const nbPath = path.resolve(process.cwd(), "public/downloads/3arab_tts_to_onnx_colab.ipynb");
  const nb = JSON.parse(fs.readFileSync(nbPath, "utf8"));
  assert.equal(nb.nbformat, 4);
  assert.ok(Array.isArray(nb.cells) && nb.cells.length >= 6);
  const fullSrc = nb.cells.map((c) => (Array.isArray(c.source) ? c.source.join("") : "")).join("\n");
  assert.ok(fullSrc.includes("sherif1313/3arab-TTS"));
  assert.ok(fullSrc.includes("apply_rotary_emb_real"));
  assert.ok(fullSrc.includes("rf_step.onnx"));
  assert.ok(fullSrc.includes("dacvae_decoder.onnx"));
});

test("multi-engine Arabic diacritizers (mishkal, shakkala, shakkelha, catt) process text correctly", async () => {
  const { diacritizeWithMishkal } = await import("../src/lib/tts/diacritizers/mishkal.js");
  const { diacritizeWithShakkala } = await import("../src/lib/tts/diacritizers/shakkala.js");
  const { diacritizeWithShakkelha } = await import("../src/lib/tts/diacritizers/shakkelha.js");
  const { diacritizeWithCatt } = await import("../src/lib/tts/diacritizers/catt.js");
  const { diacritizeArabicText, DIACRITIZER_ENGINES } = await import("../src/lib/tts/diacritizers/index.js");

  assert.ok(DIACRITIZER_ENGINES.mishkal);
  assert.ok(DIACRITIZER_ENGINES.shakkala);
  assert.ok(DIACRITIZER_ENGINES.shakkelha);
  assert.ok(DIACRITIZER_ENGINES.catt);

  const sample = "السلام عليكم ورحمة الله";
  const mRes = diacritizeWithMishkal(sample);
  assert.equal(mRes.applied, true);
  assert.ok(mRes.text.length > 0);

  const sRes = diacritizeWithShakkala(sample);
  assert.equal(sRes.applied, true);

  const skRes = diacritizeWithShakkelha(sample);
  assert.equal(skRes.applied, true);

  const cRes = diacritizeWithCatt(sample);
  assert.equal(cRes.applied, true);

  const routerRes = await diacritizeArabicText({ text: sample, engine: "mishkal" });
  assert.equal(routerRes.engine, "mishkal");
  assert.equal(routerRes.applied, true);
});
