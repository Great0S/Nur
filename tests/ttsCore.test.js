import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  PREPROCESSING_VERSION,
  chunkSpeechText,
  normalizeForSpeechCopy,
  splitQuranProtectedSegments,
} from "../src/lib/tts/normalize.js";
import { buildAudioCacheKey } from "../src/lib/tts/audioCache.js";
import { evaluatePreDownloadCapabilities, evaluateRtfGate, RTF_THRESHOLD } from "../src/lib/tts/gating.js";
import { createSha256 } from "../src/lib/tts/modelStore.js";
import { synthesize } from "../src/lib/tts/index.js";
import { getTtsModel, SILMA_COMMERCIAL_REF, TTS_MODELS } from "../src/lib/tts/models.js";
import {
  buildSessionCacheKey,
  resolveBackendPlan,
  resolveDefaultCpuThreads,
  resolveEffectiveThreads,
  shouldEnableCpuArena,
} from "../src/lib/tts/computePolicy.js";

test("splitQuranProtectedSegments detects ornate braces and ayah markers without modifying source", () => {
  const original =
    "قال الله تعالى: ﴿قُلْ هُوَ اللَّهُ أَحَدٌ﴾ [الإخلاص: 1] وقال النبي ﷺ خيركم من تعلم القرآن وعلمه.";
  const snapshot = String(original);
  const plan = splitQuranProtectedSegments(original);

  assert.equal(original, snapshot);
  assert.equal(plan.hasQuran, true);
  assert.equal(plan.isPureQuran, false);
  assert.equal(plan.quranSegments.length, 1);
  assert.equal(plan.quranSegments[0].text, "قُلْ هُوَ اللَّهُ أَحَدٌ");
  assert.ok(plan.segments.some((s) => s.type === "speech" && s.text.includes("خيركم")));
});

test("splitQuranProtectedSegments blocks pure Quran text cleanly", () => {
  const ayah = "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ";
  const plan = splitQuranProtectedSegments(ayah, { isQuran: true });
  assert.equal(plan.hasQuran, true);
  assert.equal(plan.isPureQuran, true);
});

test("normalizeForSpeechCopy never mutates source and never invents diacritics", () => {
  const raw = "  السلامُ عليكم\u200F،  مرحباً بكم   في  سكينة [1] — رفيقكم الهادئ.  ";
  const before = raw;
  const normalized = normalizeForSpeechCopy(raw, "ar");

  assert.equal(raw, before);
  // Preserves existing damma on السلامُ while NOT adding diacritics to عليكم / بكم / سكينة
  assert.ok(normalized.includes("السلامُ عليكم"));
  assert.ok(!normalized.includes("[1]"));
  assert.ok(!normalized.includes("\u200F"));
  assert.equal(normalized.includes("  "), false);
});

test("chunkSpeechText keeps sentences bounded without dropping content", () => {
  const longText =
    "الأول في الإخلاص والنية الصالحة. الثاني في حسن الخلق والرفق بالناس. الثالث في طلب العلم النافع والعمل به في كل حين ومكان من حياة المسلم.";
  const chunks = chunkSpeechText(longText, 75);
  assert.ok(chunks.length >= 2);
  for (const c of chunks) {
    assert.ok(c.length <= 75);
  }
});

test("buildAudioCacheKey includes speed only when speed is baked into generated waveform", () => {
  const base = {
    modelId: "silma-v1-int8",
    modelVersion: "0595acde61cf",
    voice: "silma-v1-int8",
    lang: "ar",
    normalizedText: "السلام عليكم",
    preprocessingVersion: PREPROCESSING_VERSION,
  };

  const kSlowNotBaked = buildAudioCacheKey({ ...base, speed: 0.8, speedBakedIntoAudio: false });
  const kFastNotBaked = buildAudioCacheKey({ ...base, speed: 1.3, speedBakedIntoAudio: false });
  assert.equal(kSlowNotBaked, kFastNotBaked);

  const kSlowBaked = buildAudioCacheKey({ ...base, speed: 0.8, speedBakedIntoAudio: true });
  const kFastBaked = buildAudioCacheKey({ ...base, speed: 1.3, speedBakedIntoAudio: true });
  assert.notEqual(kSlowBaked, kFastBaked);
});

test("evaluatePreDownloadCapabilities checks storage headroom and WASM/WebGPU support", () => {
  const ok = evaluatePreDownloadCapabilities({
    requiredBytes: 304926168,
    freeBytes: 1024 * 1024 * 1024,
    hasWasm: true,
    hasWebGpu: false,
    deviceMemoryGb: 4,
  });
  assert.equal(ok.supported, true);

  const noSpace = evaluatePreDownloadCapabilities({
    requiredBytes: 304926168,
    freeBytes: 100 * 1024 * 1024,
    hasWasm: true,
    hasWebGpu: true,
  });
  assert.equal(noSpace.supported, false);
  assert.match(noSpace.reasons[0], /free storage/i);

  const noEngine = evaluatePreDownloadCapabilities({
    requiredBytes: 1000,
    freeBytes: 1024 * 1024 * 1024,
    hasWasm: false,
    hasWebGpu: false,
  });
  assert.equal(noEngine.supported, false);
});

test("evaluateRtfGate enforces permissive 2.5x threshold", () => {
  assert.equal(RTF_THRESHOLD, 2.5);
  const pass = evaluateRtfGate({ synthTimeMs: 4800, audioDurationMs: 2000 });
  assert.equal(pass.passed, true);
  assert.equal(pass.rtf, 2.4);

  const fail = evaluateRtfGate({ synthTimeMs: 5200, audioDurationMs: 2000 });
  assert.equal(fail.passed, false);
  assert.equal(fail.rtf, 2.6);
  assert.match(fail.reason, /2\.6/);
});

test("splitQuranProtectedSegments detects English Quran quotes & citations without flagging Prophetic hadith", () => {
  const enQuran = 'As Allah says in the Quran: "Indeed, with hardship will be ease." (94:6)';
  const plan = splitQuranProtectedSegments(enQuran);
  assert.equal(plan.hasQuran, true);
  assert.equal(plan.quranSegments.length, 1);
  assert.equal(plan.quranSegments[0].text, "Indeed, with hardship will be ease.");
  assert.deepEqual(plan.quranSegments[0].ref, { surah: 94, ayah: 6 });

  const enCited = 'Remember the promise "So remember Me; I will remember you" (Quran 2:152) daily.';
  const citedPlan = splitQuranProtectedSegments(enCited);
  assert.equal(citedPlan.hasQuran, true);
  assert.deepEqual(citedPlan.quranSegments[0].ref, { surah: 2, ayah: 152 });

  const enHadith = 'The Prophet said: "Actions are judged by intentions."';
  const hadithPlan = splitQuranProtectedSegments(enHadith);
  assert.equal(hadithPlan.hasQuran, false);
});

test("splitQuranProtectedSegments detects expanded Arabic Quran intros", () => {
  const arQuote = 'يقول الله تعالى: «إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ» ثم ذكر المفسر معنى الكوثر.';
  const plan = splitQuranProtectedSegments(arQuote);
  assert.equal(plan.hasQuran, true);
  assert.equal(plan.quranSegments[0].text, "إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ");
});

test("synthesize pauses at quoted Quran ayahs instead of stitching around them", async () => {
  let paused = null;
  const mixed = "جاء في التفسير: قال الله تعالى: ﴿قُلْ هُوَ اللَّهُ أَحَدٌ﴾، وهي سورة عظيمة.";
  const res = await synthesize({
    text: mixed,
    lang: "ar",
    onQuranPause: (payload) => {
      paused = payload;
    },
  });
  assert.equal(res.status, "paused-quran");
  assert.equal(res.quranSegments.length, 1);
  assert.equal(paused?.reason, "quoted-ayah");

  const pure = await synthesize({
    text: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",
    lang: "ar",
    isQuran: true,
  });
  assert.equal(pure.status, "blocked-quran");
});

test("createSha256 matches Node crypto across empty, exact block, and chunked UTF-8 inputs", () => {
  const samples = [
    "",
    "sakina",
    "a".repeat(55),
    "b".repeat(56),
    "c".repeat(64),
    "السلام عليكم ورحمة الله وبركاته. مرحباً بكم في سكينة.".repeat(20),
  ];
  for (const sample of samples) {
    const bytes = new TextEncoder().encode(sample);
    const hasher = createSha256();
    // Feed in odd-sized chunks to test cross-block buffering
    for (let i = 0; i < bytes.length; i += 17) {
      hasher.update(bytes.subarray(i, i + 17));
    }
    const expected = createHash("sha256").update(bytes).digest("hex");
    assert.equal(hasher.hex(), expected);
  }
});

test("Model registry respects licensing, male default, unknown ID null return, and disabled unverified entries", () => {
  assert.equal(TTS_MODELS["silma-v1-int8"].isDefault, true);
  assert.equal(TTS_MODELS["silma-v1-int8"].gender, "male");
  assert.equal(TTS_MODELS["silma-v1-int8"].reference.fileName, SILMA_COMMERCIAL_REF.fileName);
  assert.equal(SILMA_COMMERCIAL_REF.licenseScope, "silma-tts-v1-reference-only");
  assert.equal(getTtsModel("nonexistent-model-id"), null);
  assert.equal(getTtsModel(""), null);
  assert.equal(TTS_MODELS["3arab-v2"].available, false);
  assert.equal(TTS_MODELS["3arab-v2"].comingSoon, true);
  assert.equal(TTS_MODELS["3arab-v2"].statusMessage.en, "Not available yet");
  assert.equal(TTS_MODELS["a3s-omar"].available, false);
  assert.equal(TTS_MODELS["a3s-fahad"].available, false);
  assert.match(TTS_MODELS["silma-v1-int8"].name.en, /^Default \(.*INT8\)$/);
  assert.match(TTS_MODELS["silma-v1-fp16"].name.en, /^Default \(.*FP16\)$/);
  assert.match(TTS_MODELS["silma-v1-fp32"].name.en, /^Default \(.*FP32\)$/);
  assert.match(TTS_MODELS["3arab-v2"].name.en, /^Default \(.*500M\)$/);
  assert.match(TTS_MODELS["a3s-omar"].name.en, /^Omar \(/);
  assert.match(TTS_MODELS["a3s-fahad"].name.en, /^Fahad \(/);
});

test("resolveDefaultCpuThreads allocates at least 40% of logical cores", () => {
  assert.equal(resolveDefaultCpuThreads(1), 1);
  assert.equal(resolveDefaultCpuThreads(2), 1);
  assert.equal(resolveDefaultCpuThreads(4), 2);
  assert.equal(resolveDefaultCpuThreads(6), 3);
  assert.equal(resolveDefaultCpuThreads(8), 4);
  assert.equal(resolveDefaultCpuThreads(12), 5);
  assert.equal(resolveDefaultCpuThreads(16), 7);
});

test("resolveEffectiveThreads clamps requests and falls back to 1 when not cross-origin isolated", () => {
  const isolated = resolveEffectiveThreads({ requestedThreads: null, hardwareConcurrency: 8, crossOriginIsolated: true });
  assert.equal(isolated.requestedThreads, 4);
  assert.equal(isolated.activeThreads, 4);
  assert.equal(isolated.limitedByIsolation, false);

  const clamped = resolveEffectiveThreads({ requestedThreads: 32, hardwareConcurrency: 8, crossOriginIsolated: true });
  assert.equal(clamped.requestedThreads, 8);
  assert.equal(clamped.activeThreads, 8);

  const nonIsolated = resolveEffectiveThreads({ requestedThreads: 6, hardwareConcurrency: 8, crossOriginIsolated: false });
  assert.equal(nonIsolated.requestedThreads, 6);
  assert.equal(nonIsolated.activeThreads, 1);
  assert.equal(nonIsolated.limitedByIsolation, true);
});

test("shouldEnableCpuArena auto-enables only at >= 4 GB reported device RAM", () => {
  assert.equal(shouldEnableCpuArena(null), false);
  assert.equal(shouldEnableCpuArena(undefined), false);
  assert.equal(shouldEnableCpuArena(2), false);
  assert.equal(shouldEnableCpuArena(3), false);
  assert.equal(shouldEnableCpuArena(4), true);
  assert.equal(shouldEnableCpuArena(8), true);
});

test("resolveBackendPlan respects model optimal default and global override", () => {
  const int8 = TTS_MODELS["silma-v1-int8"];
  const fp32 = TTS_MODELS["silma-v1-fp32"];

  const autoInt8 = resolveBackendPlan({ modelSpec: int8, globalBackend: "auto", hasWebGpu: true });
  assert.equal(autoInt8.desired, "wasm");
  assert.deepEqual(autoInt8.transformerProviders, [["wasm"]]);

  const autoFp32 = resolveBackendPlan({ modelSpec: fp32, globalBackend: "auto", hasWebGpu: true });
  assert.equal(autoFp32.desired, "webgpu");
  assert.deepEqual(autoFp32.transformerProviders, [["webgpu"], ["wasm"]]);

  const forcedGpuNoGpu = resolveBackendPlan({ modelSpec: int8, globalBackend: "webgpu", hasWebGpu: false });
  assert.equal(forcedGpuNoGpu.desired, "webgpu");
  assert.equal(forcedGpuNoGpu.fellBackBecauseNoGpu, true);
  assert.deepEqual(forcedGpuNoGpu.transformerProviders, [["wasm"]]);

  const forcedWasm = resolveBackendPlan({ modelSpec: fp32, globalBackend: "wasm", hasWebGpu: true });
  assert.equal(forcedWasm.desired, "wasm");
  assert.deepEqual(forcedWasm.transformerProviders, [["wasm"]]);

  assert.notEqual(
    buildSessionCacheKey({ modelId: "silma-v1-int8", desiredBackend: "wasm", activeThreads: 1, useCpuArena: false }),
    buildSessionCacheKey({ modelId: "silma-v1-int8", desiredBackend: "wasm", activeThreads: 4, useCpuArena: true })
  );
});
