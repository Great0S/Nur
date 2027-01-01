import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  HardDrive,
  Play,
  RefreshCw,
  Square,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Slider } from "@/components/ui/slider";
import SelectSheet from "@/components/ui/SelectSheet";
import { usePrefs } from "@/lib/prefs";
import { formatBytes } from "@/lib/storageSchema";
import { digits } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  DEFAULT_MODEL_ID,
  DEFAULT_VOICE_KEY,
  TEST_PASSAGES,
  TTS_MODELS,
  listTtsModels,
} from "@/lib/tts/models";
import {
  formatVoiceKey,
  getVoiceEntry,
  listVoicesForLang,
  parseVoiceKey,
} from "@/lib/tts/voiceRegistry";
import {
  deleteModel,
  downloadModel,
  getModelDownloadState,
  getModelsStorageBytes,
  isStoragePersisted,
  requestPersistentStorage,
} from "@/lib/tts/modelStore";
import {
  clearAudioCache,
  clearModelAudioCache,
  getAudioCacheStats,
} from "@/lib/tts/audioCache";
import {
  RTF_THRESHOLD,
  evaluatePreDownloadCapabilities,
  getAllGatingRecords,
  probeDeviceCapabilities,
  resetModelGating,
} from "@/lib/tts/gating";
import { benchmarkVoice } from "@/lib/tts/workerClient";
import { listSystemVoices } from "@/lib/tts/systemFallback";
import { speak, stopSpeaking } from "@/lib/speech";
import {
  normalizeBackendPreference,
  normalizeRtfLimit,
  normalizeSupertonicSteps,
  resolveDefaultCpuThreads,
  resolveEffectiveThreads,
} from "@/lib/tts/computePolicy";

function formatShortSize(bytes, lang) {
  if (!bytes) return lang !== "en" ? "مدمج في النظام" : "Built-in";
  return formatBytes(bytes, lang);
}

export default function HadithVoiceSection() {
  const { prefs, update } = usePrefs();
  const isAr = prefs.language !== "en";

  const [dlStates, setDlStates] = useState({});
  const [gatingMap, setGatingMap] = useState({});
  const [capabilities, setCapabilities] = useState(null);
  const [cacheStats, setCacheStats] = useState({ count: 0, bytes: 0 });
  const [modelsBytes, setModelsBytes] = useState(0);
  const [persisted, setPersisted] = useState(false);
  const [systemVoices, setSystemVoices] = useState([]);
  const [showOptionalFemale, setShowOptionalFemale] = useState(false);
  const [activeDl, setActiveDl] = useState(null);
  const [testingLang, setTestingLang] = useState(null);
  const [benchModelId, setBenchModelId] = useState(null);
  const [computeChanged, setComputeChanged] = useState(false);

  const abortRef = useRef(null);
  const previewAudioRef = useRef(null);

  const stopPreviewAudio = useCallback(() => {
    if (previewAudioRef.current) {
      try {
        previewAudioRef.current.pause();
        previewAudioRef.current.src = "";
      } catch {
        /* ignore */
      }
      previewAudioRef.current = null;
    }
  }, []);

  const refreshState = useCallback(async () => {
    const allModels = listTtsModels();
    const stateEntries = await Promise.all(
      allModels.map(async (m) => [m.id, await getModelDownloadState(m.id)])
    );
    setDlStates(Object.fromEntries(stateEntries));
    setGatingMap(getAllGatingRecords());
    const [audioStats, modSize, caps, sysVoices, isPersisted] = await Promise.all([
      getAudioCacheStats(),
      getModelsStorageBytes(),
      probeDeviceCapabilities(TTS_MODELS[DEFAULT_MODEL_ID].totalBytes),
      listSystemVoices(),
      isStoragePersisted(),
    ]);
    setCacheStats(audioStats);
    setModelsBytes(modSize);
    setCapabilities(caps);
    setSystemVoices(sysVoices);
    setPersisted(isPersisted);
  }, []);

  useEffect(() => {
    refreshState();
    const onVoicesChanged = () => listSystemVoices().then(setSystemVoices).catch(() => {});
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.addEventListener?.("voiceschanged", onVoicesChanged);
    }
    return () => {
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.removeEventListener?.("voiceschanged", onVoicesChanged);
      }
      stopPreviewAudio();
      stopSpeaking();
    };
  }, [refreshState, stopPreviewAudio]);

  const speed = Number(prefs.ttsSpeed || prefs.hadithSpeechRate || 1);
  const parsedAr = parseVoiceKey(prefs.ttsVoiceAr || DEFAULT_VOICE_KEY);
  const parsedEn = parseVoiceKey(prefs.ttsVoiceEn || DEFAULT_VOICE_KEY);
  const selectedAr = formatVoiceKey(parsedAr.modelId, parsedAr.voiceId);
  const selectedEn = formatVoiceKey(parsedEn.modelId, parsedEn.voiceId);
  const selectedBackend = normalizeBackendPreference(prefs.ttsBackend);
  const selectedSteps = normalizeSupertonicSteps(prefs.ttsSupertonicSteps);
  const selectedRtfLimit = normalizeRtfLimit(prefs.ttsRtfLimit);
  const detectedCores = capabilities?.hardwareConcurrency || 1;
  const threadPlan = resolveEffectiveThreads({
    requestedThreads: prefs.ttsCpuThreads ?? null,
    hardwareConcurrency: detectedCores,
    crossOriginIsolated: Boolean(capabilities?.crossOriginIsolated),
  });
  const defaultThreads = resolveDefaultCpuThreads(detectedCores);

  const neuralModels = listTtsModels(null, { includeUtilities: true }).filter(
    (m) =>
      m.engine !== "system" &&
      (!m.optionalFemaleOnly ||
        showOptionalFemale ||
        dlStates[m.id]?.status === "ready" ||
        parsedAr.modelId === m.id)
  );
  const hasUnsupportedDownloaded = neuralModels.some(
    (m) => !m.isUtility && dlStates[m.id]?.status === "ready" && gatingMap[m.id]?.status === "unsupported"
  );

  const buildVoiceOptions = (lang) =>
    listVoicesForLang(lang, { includeFemale: showOptionalFemale }).map((v) => {
      const model = TTS_MODELS[v.modelId];
      const gate = gatingMap[v.modelId];
      const dl = dlStates[v.modelId];
      const unsupported = v.modelId !== "system" && gate?.status === "unsupported";
      const offlineReady =
        v.modelId !== "system" && dl?.status === "ready" && gate?.status === "passed";
      const modelTag =
        v.modelId === "supertonic-3-int8"
          ? "Supertonic 3"
          : v.modelId.startsWith("piper-")
            ? "Piper"
            : v.modelId === "tiny-voca-ar-v2.1"
              ? "Tiny-Voca v2.1"
              : v.modelId === "nabra-7m-ar"
                ? "Nabra-7M"
                : isAr
                  ? "النظام"
                  : "System";
      const genderTag =
        v.gender === "female" ? (isAr ? " · أنثى اختياري" : " · female option") : "";
      const stateTag = unsupported
        ? isAr
          ? " · غير مدعوم"
          : " · Unsupported"
        : offlineReady
          ? isAr
            ? " · جاهز دون إنترنت"
            : " · Offline ready"
          : v.modelId !== "system" && model?.totalBytes
            ? ` · ${formatShortSize(model.totalBytes, prefs.language)}`
            : "";
      return {
        value: v.key,
        disabled: unsupported,
        label: `${modelTag} — ${isAr ? v.label.ar : v.label.en}${genderTag}${stateTag}`,
      };
    });

  const arOptions = buildVoiceOptions("ar");
  const enOptions = buildVoiceOptions("en");

  const runPostDownloadBenchmark = async (modelId, lang) => {
    const model = TTS_MODELS[modelId];
    const benchLang = lang || (model?.langs?.includes("ar") ? "ar" : "en");
    const controller = new AbortController();
    abortRef.current = controller;
    setBenchModelId(modelId);
    const outcome = await benchmarkVoice({
      modelId,
      lang: benchLang,
      preferredBackend: selectedBackend,
      requestedThreads: prefs.ttsCpuThreads ?? null,
      steps: model?.engine === "supertonic" ? selectedSteps : null,
      rtfLimit: selectedRtfLimit,
      signal: controller.signal,
      onProgress: (prog) => {
        if (prog?.phase === "loading-model" || prog?.phase === "ode") {
          setActiveDl({
            modelId,
            phase: prog.phase,
            step: prog.step || 0,
            totalSteps: prog.totalSteps || 0,
            loadedBytes: 0,
            totalBytes: 0,
            fileName: prog.fileName || "",
          });
        }
      },
    });
    abortRef.current = null;
    setActiveDl(null);
    setBenchModelId(null);
    setComputeChanged(false);
    await refreshState();
    if (outcome.aborted) {
      toast(isAr ? "تم إلغاء اختبار الجهاز" : "Device benchmark cancelled.");
    } else if (outcome.gating?.status === "passed") {
      toast.success(
        isAr
          ? `نجح الاختبار (${outcome.gating.rtf}× عبر ${String(outcome.gating.backend || "wasm").toUpperCase()})`
          : `Voice verified (${outcome.gating.rtf}× real-time on ${String(outcome.gating.backend || "wasm").toUpperCase()})`
      );
    } else {
      toast.error(
        outcome.gating?.reason ||
          (isAr ? "تعذّر اجتياز اختبار الجهاز" : "Device benchmark failed.")
      );
    }
  };

  const handleDownload = async (modelId) => {
    const model = TTS_MODELS[modelId];
    if (!model) return;
    const preCheck = await probeDeviceCapabilities(model.totalBytes);
    if (!preCheck.supported) {
      toast.error(
        preCheck.reasons[0] ||
          (isAr ? "الجهاز لا يستوفي متطلبات التنزيل" : "Device pre-check failed.")
      );
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setActiveDl({
      modelId,
      phase: "downloading",
      loadedBytes: 0,
      totalBytes: model.totalBytes,
      fileName: "",
    });

    try {
      await downloadModel(modelId, {
        signal: controller.signal,
        onProgress: (prog) => setActiveDl(prog),
      });
      setActiveDl(null);
      abortRef.current = null;
      await refreshState();
      if (model.isUtility) {
        toast.success(
          isAr
            ? "تم تنزيل مُشكِّل libtashkeel وتفعيله للنصوص العربية غير المشكّلة."
            : "libtashkeel downloaded and verified for automatic non-Quran diacritization."
        );
        return;
      }
      toast.success(
        isAr
          ? "اكتمل التنزيل والتحقق؛ جارٍ اختبار سرعة الجهاز…"
          : "Download verified; running device benchmark…"
      );
      const benchLang = model.langs.includes(isAr ? "ar" : "en")
        ? isAr
          ? "ar"
          : "en"
        : model.langs[0];
      await runPostDownloadBenchmark(modelId, benchLang);
    } catch (err) {
      setActiveDl(null);
      abortRef.current = null;
      await refreshState();
      if (err?.name === "AbortError") {
        toast(isAr ? "تم إيقاف التنزيل مؤقتًا" : "Download paused.");
      } else {
        toast.error(err?.message || (isAr ? "فشل تنزيل النموذج" : "Model download failed."));
      }
    }
  };

  const handleCancelDownload = () => {
    abortRef.current?.abort();
  };

  const handleDeleteModel = async (modelId) => {
    await deleteModel(modelId);
    await clearModelAudioCache(modelId);
    resetModelGating(modelId);
    await refreshState();
    toast.success(
      isAr ? "تم حذف ملفات النموذج ومقاطعه المخزنة" : "Model weights and cached clips deleted."
    );
  };

  const handleRequestPersist = async () => {
    const result = await requestPersistentStorage();
    setPersisted(result.persisted);
    if (!result.supported) {
      toast(
        isAr
          ? "ميزة التخزين الدائم غير مدعومة في هذا المتصفح"
          : "Persistent storage is not supported by this browser."
      );
    } else if (result.persisted) {
      toast.success(
        isAr
          ? "تم تثبيت التخزين المحلي لحماية النماذج من الحذف التلقائي"
          : "Persistent storage granted — models are protected from auto-eviction."
      );
    } else {
      toast(
        isAr
          ? "لم يمنح المتصفح التخزين الدائم؛ قد يُمسح عند امتلاء المساحة"
          : "Browser did not grant persistent storage yet."
      );
    }
  };

  const playSample = (sampleLang) => {
    if (testingLang === sampleLang) {
      stopPreviewAudio();
      stopSpeaking();
      setTestingLang(null);
      return;
    }
    stopPreviewAudio();
    stopSpeaking();

    const chosenKey = sampleLang === "ar" ? selectedAr : selectedEn;
    const { modelId } = parseVoiceKey(chosenKey);
    const entry = getVoiceEntry(chosenKey, sampleLang);
    const readyForLive =
      modelId === "system" ||
      (dlStates[modelId]?.status === "ready" && gatingMap[modelId]?.status === "passed");

    if (!readyForLive && entry?.sampleUrl) {
      const audio = new Audio(entry.sampleUrl);
      previewAudioRef.current = audio;
      setTestingLang(sampleLang);
      audio.onended = () => {
        previewAudioRef.current = null;
        setTestingLang(null);
      };
      audio.onerror = () => {
        previewAudioRef.current = null;
        setTestingLang(null);
        toast.error(
          isAr ? "تعذّر تشغيل العيّنة المنشورة" : "Could not load published sample preview."
        );
      };
      audio.play().catch(() => {
        previewAudioRef.current = null;
        setTestingLang(null);
        toast.error(
          isAr ? "تعذّر تشغيل العيّنة المنشورة" : "Could not play sample preview."
        );
      });
      return;
    }

    if (!readyForLive && prefs.ttsAutoFallback === false) {
      toast.info(
        isAr
          ? "نزّل حزمة الصوت أولًا لسماع العيّنة المحلية."
          : "Download this voice pack first to preview it on-device."
      );
      return;
    }

    setTestingLang(sampleLang);
    const text = TEST_PASSAGES[sampleLang];
    const ok = speak(text, sampleLang === "ar" ? "ar-SA" : "en-US", () => setTestingLang(null), {
      voice: chosenKey,
      rate: speed,
      steps: selectedSteps,
      pitch: Number(prefs.hadithSpeechPitch) || 1,
      voiceURI: prefs.hadithVoiceURI || "",
      allowSystemFallback: prefs.ttsAutoFallback !== false,
      onError: (err) => {
        setTestingLang(null);
        toast.error(err?.message || "Sample synthesis failed.");
      },
    });
    if (!ok) {
      setTestingLang(null);
      toast.error(isAr ? "تعذّر تشغيل العيّنة" : "Sample playback unavailable.");
    }
  };

  return (
    <section id="hadith-voice" className="scroll-mt-24 border-b border-border/70 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Volume2 className="h-[18px] w-[18px] text-gold" strokeWidth={1.7} />
          <div>
            <h2 className="font-display text-[21px] font-normal text-foreground">
              {isAr ? "صوت الراوي" : "Narrator's Voice"}
            </h2>
            <p className="mt-0.5 text-[12px] text-muted-foreground">
              {isAr
                ? "قراءة محلية مجانية بالكامل للأحاديث والتفسير. الآيات القرآنية تتوقف لتشغيل القارئ."
                : "100% on-device male narration for Hadith & non-Quran text. Quoted Quran ayahs always pause for a reciter."}
            </p>
          </div>
        </div>

        <Link
          to="/tts-test"
          className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-border/80 bg-card px-3.5 text-[12.5px] font-medium text-foreground transition hover:border-gold/60"
        >
          <Cpu className="h-3.5 w-3.5 text-gold-ink" />
          {isAr ? "مختبر التقييم" : "Evaluation Lab"}
        </Link>
      </div>

      {/* Separate Arabic and English male-first narrator selectors */}
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <p className="text-[13.5px] font-medium text-foreground">
              {isAr ? "الراوي العربي (الفصحى)" : "Arabic narrator (MSA)"}
            </p>
            <button
              type="button"
              onClick={() => playSample("ar")}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-gold/45 bg-gold-soft/30 px-2.5 text-[11.5px] font-medium text-foreground transition hover:bg-gold-soft/55"
            >
              {testingLang === "ar" ? <Square className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              {testingLang === "ar" ? (isAr ? "إيقاف" : "Stop") : isAr ? "عيّنة عربية" : "Preview AR"}
            </button>
          </div>
          <SelectSheet
            value={selectedAr}
            onChange={(next) => {
              const { modelId } = parseVoiceKey(next);
              if (modelId !== "system" && gatingMap[modelId]?.status === "unsupported") return;
              update({ ttsVoiceAr: next });
            }}
            title={isAr ? "اختر الراوي العربي" : "Choose Arabic narrator"}
            options={arOptions}
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <p className="text-[13.5px] font-medium text-foreground">
              {isAr ? "الراوي الإنجليزي" : "English narrator"}
            </p>
            <button
              type="button"
              onClick={() => playSample("en")}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-gold/45 bg-gold-soft/30 px-2.5 text-[11.5px] font-medium text-foreground transition hover:bg-gold-soft/55"
            >
              {testingLang === "en" ? <Square className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              {testingLang === "en" ? (isAr ? "إيقاف" : "Stop") : isAr ? "عيّنة إنجليزية" : "Preview EN"}
            </button>
          </div>
          <SelectSheet
            value={selectedEn}
            onChange={(next) => {
              const { modelId } = parseVoiceKey(next);
              if (modelId !== "system" && gatingMap[modelId]?.status === "unsupported") return;
              update({ ttsVoiceEn: next });
            }}
            title={isAr ? "اختر الراوي الإنجليزي" : "Choose English narrator"}
            options={enOptions}
          />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-muted-foreground">
        <label className="inline-flex cursor-pointer items-center gap-2 text-foreground">
          <input
            type="checkbox"
            checked={prefs.ttsAutoTashkeel !== false}
            onChange={(e) => update({ ttsAutoTashkeel: e.target.checked })}
            className="h-3.5 w-3.5 accent-primary"
          />
          <span>
            {isAr
              ? "ضبط التشكيل آليًا (libtashkeel · 4.8 MB) للنصوص العربية غير المشكّلة (دون القرآن)"
              : "Auto-restore Arabic tashkeel in-memory via libtashkeel (4.8 MB pack, non-Quran only)"}
          </span>
        </label>
        <label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap text-foreground">
          <input
            type="checkbox"
            checked={showOptionalFemale}
            onChange={(e) => setShowOptionalFemale(e.target.checked)}
            className="h-3.5 w-3.5 accent-primary"
          />
          <span>
            {isAr
              ? "إظهار خيارات أنثوية ثانوية (Nabra · Tiny-Voca)"
              : "Show optional female voices (Nabra af_msa · Tiny-Voca)"}
          </span>
        </label>
      </div>

      {/* Speech speed & fallback preferences */}
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <div>
          <div className="flex items-baseline justify-between">
            <p className="text-[13.5px] font-medium text-foreground">
              {isAr ? "سرعة السرد" : "Narration speed"}
            </p>
            <span className="text-[12px] tabular-nums text-muted-foreground">
              {digits(speed.toFixed(2), prefs.language)}×
            </span>
          </div>
          <div className="mt-3 px-0.5">
            <Slider
              value={[speed]}
              min={0.6}
              max={1.6}
              step={0.05}
              onValueChange={([val]) => {
                const rounded = Number(val.toFixed(2));
                update({ ttsSpeed: rounded, hadithSpeechRate: rounded });
              }}
              aria-label={isAr ? "سرعة السرد" : "Narration speed"}
            />
          </div>
          <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-[12.5px] text-foreground">
            <input
              type="checkbox"
              checked={prefs.ttsAutoFallback !== false}
              onChange={(e) => update({ ttsAutoFallback: e.target.checked })}
              className="h-4 w-4 accent-primary"
            />
            <span>
              {isAr
                ? "استخدام صوت النظام تلقائيًا عند عدم جاهزية الصوت العصبي"
                : "Automatically fall back to system voice when neural voice isn't ready"}
            </span>
          </label>
        </div>

        <div>
          <p className="mb-1.5 text-[13.5px] font-medium text-foreground">
            {isAr ? "صوت النظام الاحتياطي" : "Device system voice fallback"}
          </p>
          <SelectSheet
            value={prefs.hadithVoiceURI || ""}
            onChange={(next) => update({ hadithVoiceURI: next })}
            title={isAr ? "صوت النظام الاحتياطي" : "System fallback voice"}
            searchable
            options={[
              {
                value: "",
                label: isAr
                  ? `تلقائي (${digits(systemVoices.length, "ar")} صوت متاح)`
                  : `Auto (${systemVoices.length} voices detected)`,
              },
              ...systemVoices.map((v) => ({
                value: v.voiceURI,
                label: `${v.name} · ${v.lang}`,
              })),
            ]}
          />
        </div>
      </div>

      {/* Compute backend, threads, Supertonic steps, speed gate */}
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div>
          <p className="mb-1.5 text-[13.5px] font-medium text-foreground">
            {isAr ? "محرك المعالجة" : "Compute backend"}
          </p>
          <SelectSheet
            value={selectedBackend}
            onChange={(next) => {
              update({ ttsBackend: normalizeBackendPreference(next) });
              if (hasUnsupportedDownloaded) setComputeChanged(true);
            }}
            title={isAr ? "اختر محرك المعالجة" : "Choose compute backend"}
            options={[
              {
                value: "auto",
                label: isAr ? "تلقائي (الأنسب لكل نموذج)" : "Auto (Best for each model)",
              },
              {
                value: "webgpu",
                label: isAr ? "WebGPU (مع بديل WASM)" : "WebGPU (with WASM fallback)",
              },
              {
                value: "wasm",
                label: isAr ? "المعالج (WASM CPU)" : "WASM CPU",
              },
            ]}
          />
        </div>

        <div>
          <p className="mb-1.5 text-[13.5px] font-medium text-foreground">
            {isAr ? "أنوية المعالج (الخيوط)" : "CPU threads"}
          </p>
          <SelectSheet
            value={prefs.ttsCpuThreads ? String(prefs.ttsCpuThreads) : "auto"}
            onChange={(next) => {
              const parsed =
                next === "auto"
                  ? null
                  : Math.max(1, Math.min(detectedCores, Number(next) || defaultThreads));
              update({ ttsCpuThreads: parsed });
              if (hasUnsupportedDownloaded) setComputeChanged(true);
            }}
            title={isAr ? "اختر عدد خيوط المعالج" : "Choose CPU thread count"}
            options={[
              {
                value: "auto",
                label: isAr
                  ? `تلقائي (${digits(defaultThreads, "ar")} من ${digits(detectedCores, "ar")} · ${digits(Math.round((defaultThreads / detectedCores) * 100), "ar")}٪)`
                  : `Auto (${defaultThreads} of ${detectedCores} threads · ${Math.round((defaultThreads / detectedCores) * 100)}%)`,
              },
              ...Array.from({ length: detectedCores }, (_, idx) => {
                const count = idx + 1;
                const pct = Math.round((count / detectedCores) * 100);
                return {
                  value: String(count),
                  label: isAr
                    ? `${digits(count, "ar")} من ${digits(detectedCores, "ar")} (${digits(pct, "ar")}٪)`
                    : `${count} thread${count > 1 ? "s" : ""} (${pct}%)`,
                };
              }),
            ]}
          />
        </div>

        <div>
          <p className="mb-1.5 text-[13.5px] font-medium text-foreground">
            {isAr ? "خطوات Supertonic (الجودة / السرعة)" : "Supertonic quality steps"}
          </p>
          <SelectSheet
            value={String(selectedSteps)}
            onChange={(next) => {
              update({ ttsSupertonicSteps: normalizeSupertonicSteps(next) });
              if (hasUnsupportedDownloaded) setComputeChanged(true);
            }}
            title={isAr ? "خطوات توليد Supertonic" : "Choose Supertonic synthesis steps"}
            options={[
              {
                value: "5",
                label: isAr ? "5 خطوات (أسرع)" : "5 steps (Faster)",
              },
              {
                value: "8",
                label: isAr ? "8 خطوات (الافتراضي المتوازن)" : "8 steps (Balanced · Default)",
              },
              {
                value: "10",
                label: isAr ? "10 خطوات (جودة أعلى)" : "10 steps (Higher quality)",
              },
            ]}
          />
        </div>

        <div>
          <p className="mb-1.5 text-[13.5px] font-medium text-foreground">
            {isAr ? "حد قبول سرعة الجهاز" : "Speed gate limit"}
          </p>
          <SelectSheet
            value={String(selectedRtfLimit)}
            onChange={(next) => {
              update({ ttsRtfLimit: normalizeRtfLimit(next) });
              if (hasUnsupportedDownloaded) setComputeChanged(true);
            }}
            title={isAr ? "اختر حد قبول السرعة" : "Choose speed gate limit"}
            options={[
              {
                value: "2.5",
                label: isAr ? "2.5× (الزمن الحقيقي فقط)" : "2.5× (Real-time only)",
              },
              {
                value: "10",
                label: isAr ? "10× (تخزين مؤقت سريع)" : "10× (Fast offline caching)",
              },
              {
                value: "20",
                label: isAr ? "20× (تخزين الأجهزة البطيئة · افتراضي)" : "20× (Slow-device caching · Default)",
              },
              {
                value: "75",
                label: isAr ? "75× (السماح بالاختبار البطيء)" : "75× (Allow slow testing)",
              },
            ]}
          />
        </div>
      </div>

      {/* Hardware & storage readiness bar */}
      {capabilities ? (
        <div className="mt-5 rounded-xl border border-border/75 bg-card/70 px-4 py-3 text-[12px] text-muted-foreground">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              WebGPU:{" "}
              <strong className="font-medium text-foreground">
                {capabilities.hasWebGpu ? capabilities.gpuAdapterName || "Ready" : "Unavailable"}
              </strong>{" "}
              · WASM SIMD:{" "}
              <strong className="font-medium text-foreground">
                {capabilities.hasWasmSimd ? "Ready" : capabilities.hasWasm ? "Basic" : "Unavailable"}
              </strong>
              {" · "}
              {isAr ? "الخيوط:" : "Threads:"}{" "}
              <strong className="font-medium tabular-nums text-foreground">
                {threadPlan.activeThreads}/{threadPlan.cores}
              </strong>
              {threadPlan.limitedByIsolation
                ? isAr
                  ? " (يتطلب عزل الصفحة)"
                  : " (1 active — open in own tab)"
                : ""}
              {" · "}
              {isAr ? "ذاكرة ORT:" : "Arena:"}{" "}
              <strong className="font-medium text-foreground">
                {capabilities.cpuArenaAutoEnabled ? (isAr ? "مفعّلة" : "On") : isAr ? "موقوفة" : "Off"}
              </strong>
              {capabilities.deviceMemoryGb ? ` (~${capabilities.deviceMemoryGb} GB)` : ""}
            </span>
            <span className="tabular-nums">
              {capabilities.freeBytes !== null
                ? isAr
                  ? `المساحة الحرة: ${formatBytes(capabilities.freeBytes, prefs.language)}`
                  : `Free space: ${formatBytes(capabilities.freeBytes, prefs.language)}`
                : ""}
            </span>
          </div>
          {computeChanged && hasUnsupportedDownloaded ? (
            <p className="mt-1.5 text-gold-ink">
              {isAr
                ? "تم تغيير إعدادات المعالجة — اضغط «اختبر مجددًا» لقياس السرعة الجديدة."
                : "Compute settings updated — click Test again on your downloaded pack to measure the new speed."}
            </p>
          ) : null}
          {threadPlan.limitedByIsolation ? (
            <p className="mt-1 text-amber-700 dark:text-amber-400">
              {isAr
                ? "تشغيل WASM متعدد الخيوط يحتاج عزل COOP/COEP؛ سيعمل المعالج بخيط واحد داخل الإطار المدمج."
                : "Multi-threaded WASM requires cross-origin isolation. Inside an embedded preview iframe, WASM falls back to 1 thread — open Sakina in its own tab for multi-threading."}
            </p>
          ) : null}
          {capabilities.warnings?.length ? (
            <p className="mt-1 text-amber-700 dark:text-amber-400">{capabilities.warnings[0]}</p>
          ) : null}
        </div>
      ) : null}

      {/* Model library cards */}
      <div className="mt-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[13.5px] font-medium text-foreground">
            {isAr ? "حزم الأصوات العصبية المحلية" : "On-device neural voice packs"}
          </p>
          <span className="text-[12px] tabular-nums text-muted-foreground">
            {isAr
              ? `الأوزان: ${formatBytes(modelsBytes, "ar")} · المقاطع: ${formatBytes(cacheStats.bytes, "ar")}`
              : `Weights: ${formatBytes(modelsBytes, "en")} · Clips: ${formatBytes(cacheStats.bytes, "en")}`}
          </span>
        </div>

        {neuralModels.map((model) => {
          const dl = dlStates[model.id] || {
            status: "not-downloaded",
            downloadedBytes: 0,
            totalBytes: model.totalBytes,
          };
          const gate = gatingMap[model.id];
          const isThisDownloading = activeDl?.modelId === model.id && !benchModelId;
          const isThisBenching = benchModelId === model.id;
          const preCheck =
            dl.status !== "ready" && capabilities
              ? evaluatePreDownloadCapabilities({
                  requiredBytes: model.totalBytes,
                  freeBytes: capabilities.freeBytes,
                  hasWasm: capabilities.hasWasm,
                  hasWebGpu: capabilities.hasWebGpu,
                  deviceMemoryGb: capabilities.deviceMemoryGb,
                })
              : { supported: true, reasons: [] };
          const isPreUnsupported = !preCheck.supported;
          const isUnsupported = gate?.status === "unsupported" || isPreUnsupported;
          const unsupportedReason =
            gate?.status === "unsupported" ? gate.reason : preCheck.reasons[0];
          const isPassed = gate?.status === "passed";
          const pct =
            isThisDownloading && activeDl.totalBytes > 0
              ? Math.min(100, Math.round((activeDl.loadedBytes / activeDl.totalBytes) * 100))
              : dl.totalBytes > 0
                ? Math.min(100, Math.round((dl.downloadedBytes / dl.totalBytes) * 100))
                : 0;

          return (
            <div
              key={model.id}
              className={cn(
                "rounded-xl border p-4 transition",
                isUnsupported
                  ? "border-border/55 bg-secondary/30 opacity-85"
                  : model.isDefault
                    ? "border-gold/55 bg-card"
                    : "border-border/80 bg-card"
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[14px] font-medium text-foreground">
                      {isAr ? model.name.ar : model.name.en}
                    </h3>
                    {model.isDefault ? (
                      <span className="text-[11px] font-medium text-gold-ink">
                        {isAr ? "موصى به" : "Recommended"}
                      </span>
                    ) : null}
                    <span className="text-[11.5px] tabular-nums text-muted-foreground">
                      {formatShortSize(model.totalBytes, prefs.language)} · {model.license}
                    </span>
                  </div>

                  <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
                    {isAr ? model.description.ar : model.description.en}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px]">
                    {isThisBenching ? (
                      <span className="font-medium tabular-nums text-gold-ink">
                        {activeDl?.modelId === model.id && activeDl.phase === "loading-model"
                          ? isAr
                            ? `جارٍ تحميل ${activeDl.fileName || "النموذج"} (${activeDl.step}/${activeDl.totalSteps})…`
                            : `Loading ${activeDl.fileName || "ONNX session"} (${activeDl.step}/${activeDl.totalSteps})…`
                          : activeDl?.modelId === model.id && activeDl.phase === "ode"
                            ? isAr
                              ? `جارٍ القياس: خطوة ${activeDl.step}/${activeDl.totalSteps}…`
                              : `Benchmarking step ${activeDl.step}/${activeDl.totalSteps}…`
                            : isAr
                              ? "جارٍ قياس السرعة على الجهاز…"
                              : `Running RTF ≤ ${selectedRtfLimit}× benchmark…`}
                      </span>
                    ) : isUnsupported ? (
                      <span className="inline-flex flex-wrap items-center gap-1 font-medium text-destructive">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>{unsupportedReason}</span>
                        {gate?.synthTimeMs && gate?.audioDurationMs ? (
                          <span className="font-normal tabular-nums text-muted-foreground">
                            ({(gate.synthTimeMs / 1000).toFixed(1)}s / {(gate.audioDurationMs / 1000).toFixed(2)}s{" "}
                            {String(gate.backend || "wasm").toUpperCase()}
                            {typeof gate.activeThreads === "number" ? ` · ${gate.activeThreads}t` : ""}
                            {typeof gate.steps === "number" ? ` · ${gate.steps}st` : ""}
                            {typeof gate.cpuArenaEnabled === "boolean"
                              ? ` · arena ${gate.cpuArenaEnabled ? "on" : "off"}`
                              : ""}
                            )
                          </span>
                        ) : null}
                      </span>
                    ) : dl.status === "ready" ? (
                      model.isUtility ? (
                        <span className="inline-flex items-center gap-1 font-medium text-primary">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {isAr
                            ? "جاهز ومُتحقّق منه (SHA-256) · يعمل تلقائيًا عند النقص في التشكيل"
                            : "Ready & SHA-256 verified · Auto-applied to unvowelized Arabic"}
                        </span>
                      ) : (
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 font-medium",
                          isPassed
                            ? gate?.tier === "caching" || Number(gate?.rtf) > RTF_THRESHOLD
                              ? "text-gold-ink"
                              : "text-primary"
                            : "text-gold-ink"
                        )}
                      >
                        {isPassed ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5" />
                        )}
                        {isPassed
                          ? isAr
                            ? `جاهز دون إنترنت · ${gate?.tier === "caching" || Number(gate?.rtf) > RTF_THRESHOLD ? "تخزين مؤقت" : "سريع"} · ${gate.rtf}× (${String(gate.backend || "wasm").toUpperCase()}${typeof gate.steps === "number" ? ` · ${gate.steps} خ` : ""})`
                            : `Offline ready · ${gate?.tier === "caching" || Number(gate?.rtf) > RTF_THRESHOLD ? "Caching" : "Fast"} · ${gate.rtf}× (${String(gate.backend || "wasm").toUpperCase()}${typeof gate.steps === "number" ? ` · ${gate.steps}st` : ""})`
                          : isAr
                            ? "مُنزّل ومُتحقّق منه (SHA-256) · يلزم تشغيل الاختبار للتفعيل"
                            : "Downloaded & SHA-256 verified · Run test to enable"}
                      </span>
                      )
                    ) : dl.outdatedVersion ? (
                      <span className="text-gold-ink">
                        {isAr
                          ? "يتوفر تحديث لحزمة الأوزان — اضغط تنزيل للتحديث."
                          : "Pack revision updated — download to refresh weights."}
                      </span>
                    ) : dl.status === "paused" ? (
                      <span className="tabular-nums text-gold-ink">
                        {isAr
                          ? `متوقف مؤقتًا · ${formatBytes(dl.downloadedBytes, "ar")} / ${formatBytes(dl.totalBytes, "ar")}`
                          : `Paused · ${formatBytes(dl.downloadedBytes, "en")} / ${formatBytes(dl.totalBytes, "en")}`}
                      </span>
                    ) : dl.status === "error" ? (
                      <span className="text-destructive">{dl.error}</span>
                    ) : (
                      <span className="text-muted-foreground">
                        {isAr
                          ? "غير مُنزّل (يُحمّل مباشرة من Hugging Face مرة واحدة)"
                          : "Not downloaded (one-time fetch from pinned Hugging Face revision)"}
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2">
                  {isThisDownloading ? (
                    <button
                      type="button"
                      onClick={handleCancelDownload}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-border/80 px-3 text-[12px] font-medium text-foreground"
                    >
                      <X className="h-3.5 w-3.5" />
                      {isAr ? "إلغاء" : "Cancel"}
                    </button>
                  ) : isPreUnsupported ? (
                    <button
                      type="button"
                      onClick={refreshState}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-border/80 px-3 text-[12px] font-medium text-foreground transition hover:border-gold/60"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      {isAr ? "تحقق مجددًا" : "Check again"}
                    </button>
                  ) : dl.status !== "ready" ? (
                    <button
                      type="button"
                      disabled={Boolean(activeDl)}
                      onClick={() => handleDownload(model.id)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-primary px-3.5 text-[12px] font-medium text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {dl.status === "paused" || dl.status === "error"
                        ? isAr
                          ? "استئناف / إعادة"
                          : "Resume / Retry"
                        : isAr
                          ? "تنزيل"
                          : "Download"}
                    </button>
                  ) : null}

                  {dl.status === "ready" ? (
                    <>
                      {!model.isUtility ? (
                        isThisBenching ? (
                          <button
                            type="button"
                            onClick={handleCancelDownload}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-border/80 px-3 text-[12px] font-medium text-foreground"
                          >
                            <X className="h-3.5 w-3.5" />
                            {isAr ? "إلغاء الاختبار" : "Cancel test"}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => runPostDownloadBenchmark(model.id)}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-border/80 px-3 text-[12px] font-medium text-foreground transition hover:border-gold/60"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            {isUnsupported
                              ? isAr
                                ? "اختبر مجددًا"
                                : "Test again"
                              : isPassed
                                ? isAr
                                  ? "إعادة القياس"
                                  : "Re-test"
                                : isAr
                                  ? "تشغيل الاختبار"
                                  : "Run test"}
                          </button>
                        )
                      ) : null}
                      <button
                        type="button"
                        onClick={() => handleDeleteModel(model.id)}
                        aria-label={isAr ? `حذف ${model.name.ar}` : `Delete ${model.name.en}`}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-border/80 px-3 text-[12px] text-muted-foreground transition hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {isAr ? "حذف" : "Delete"}
                      </button>
                    </>
                  ) : dl.downloadedBytes > 0 && !isThisDownloading ? (
                    <button
                      type="button"
                      onClick={() => handleDeleteModel(model.id)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-border/80 px-3 text-[12px] text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {isAr ? "مسح الجزئي" : "Discard partial"}
                    </button>
                  ) : null}
                </div>
              </div>

              {isThisDownloading ? (
                <div className="mt-3">
                  <div className="flex items-center justify-between text-[11.5px] tabular-nums text-muted-foreground">
                    <span>
                      {activeDl.phase === "verifying"
                        ? isAr
                          ? `جارٍ التحقق SHA-256: ${activeDl.fileName}`
                          : `Verifying SHA-256: ${activeDl.fileName}`
                        : `${activeDl.fileName || ""} (${pct}%)`}
                    </span>
                    <span>
                      {formatBytes(activeDl.loadedBytes || 0, prefs.language)} /{" "}
                      {formatBytes(activeDl.totalBytes || model.totalBytes, prefs.language)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full bg-primary transition-[width] duration-200"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* Generated Audio Cache & Persistent Storage */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/75 bg-card px-4 py-3.5">
        <div>
          <p className="text-[13px] font-medium text-foreground">
            {isAr
              ? "ذاكرة المقاطع الصوتية المُولّدة (مستقلة عن الأوزان)"
              : "Generated audio clip cache"}
          </p>
          <p className="mt-0.5 text-[12px] tabular-nums text-muted-foreground">
            {isAr
              ? `${digits(cacheStats.count, "ar")} مقطع · ${formatBytes(cacheStats.bytes, "ar")} · ${persisted ? "التخزين مثبّت" : "التخزين غير مثبّت"}`
              : `${cacheStats.count} cached clips · ${formatBytes(cacheStats.bytes, "en")} · ${persisted ? "Persistent storage active" : "Best-effort browser storage"}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!persisted ? (
            <button
              type="button"
              onClick={handleRequestPersist}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-border/80 px-3 text-[12px] text-foreground transition hover:border-gold/60"
            >
              <HardDrive className="h-3.5 w-3.5 text-gold-ink" />
              {isAr ? "تثبيت التخزين" : "Protect offline storage"}
            </button>
          ) : null}
          <button
            type="button"
            onClick={async () => {
              await clearAudioCache();
              await refreshState();
              toast.success(
                isAr ? "تم مسح ذاكرة المقاطع الصوتية" : "Generated TTS audio cache cleared."
              );
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-border/80 px-3.5 text-[12px] text-muted-foreground transition hover:text-foreground"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {isAr ? "مسح المقاطع" : "Clear audio cache"}
          </button>
        </div>
      </div>

      {/* License & Attribution */}
      <p className="mt-4 text-[11.5px] leading-relaxed text-muted-foreground">
        {isAr
          ? "التراخيص: Supertonic 3 (Supertone, Inc.) بموجب OpenRAIL-M. حزم Piper (MIT) مع بيانات Clartts (CC-BY 4.0)، OHF Joe (CC0)، Bryce/John/Norman (ملكية عامة)، Northern Male عبر OpenSLR-83 (CC-BY-SA 4.0)، ومرآة speaches-ai Kareem، وTiny-Voca Arabic v2.1 وNabra-7M (oddadmix) بموجب Apache 2.0، وlibtashkeel (mush42) بموجب MIT/Apache-2.0. المحوّل الصوتي eSpeak-NG WASM يُجلب ديناميكيًا من CDN بموجب GPL-3.0."
          : "Licenses & attribution: Supertonic 3 (Supertone, Inc.) under BigScience OpenRAIL-M; Piper Voices (MIT) with Clartts (CC-BY 4.0), OHF Joe (CC0), Bryce/John/Norman (public domain), OpenSLR-83 Northern Male (CC-BY-SA 4.0), & speaches-ai Kareem mirror; Tiny-Voca Arabic v2.1 & Nabra-7M (oddadmix) under Apache 2.0; libtashkeel (mush42) under MIT / Apache 2.0. Shared eSpeak-NG WASM phonemizer is fetched dynamically via CDN under GPL-3.0."}
      </p>
    </section>
  );
}
