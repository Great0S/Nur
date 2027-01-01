import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  FolderOpen,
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
import { TEST_PASSAGES, TTS_MODELS, listTtsModels } from "@/lib/tts/models";
import {
  deleteModel,
  downloadModel,
  getModelDownloadState,
  getModelsStorageBytes,
  importLocalModelFiles,
} from "@/lib/tts/modelStore";
import { clearAudioCache, getAudioCacheStats } from "@/lib/tts/audioCache";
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
  const [systemVoices, setSystemVoices] = useState([]);
  const [activeDl, setActiveDl] = useState(null); // { modelId, phase, loadedBytes, totalBytes, fileName }
  const [testingLang, setTestingLang] = useState(null); // "ar" | "en" | null
  const [benchModelId, setBenchModelId] = useState(null);
  const [computeChanged, setComputeChanged] = useState(false);

  const abortRef = useRef(null);
  const fileInputRef = useRef(null);

  const refreshState = useCallback(async () => {
    const allModels = listTtsModels();
    const stateEntries = await Promise.all(
      allModels.map(async (m) => [m.id, await getModelDownloadState(m.id)])
    );
    setDlStates(Object.fromEntries(stateEntries));
    setGatingMap(getAllGatingRecords());
    const [audioStats, modSize, caps, sysVoices] = await Promise.all([
      getAudioCacheStats(),
      getModelsStorageBytes(),
      probeDeviceCapabilities(TTS_MODELS["silma-v1-int8"].totalBytes),
      listSystemVoices(),
    ]);
    setCacheStats(audioStats);
    setModelsBytes(modSize);
    setCapabilities(caps);
    setSystemVoices(sysVoices);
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
      stopSpeaking();
    };
  }, [refreshState]);

  const speed = Number(prefs.ttsSpeed || prefs.hadithSpeechRate || 1);
  const selectedAr = prefs.ttsVoiceAr || "silma-v1-int8";
  const selectedEn = prefs.ttsVoiceEn || "silma-v1-int8";
  const selectedBackend = normalizeBackendPreference(prefs.ttsBackend);
  const detectedCores = capabilities?.hardwareConcurrency || 1;
  const threadPlan = resolveEffectiveThreads({
    requestedThreads: prefs.ttsCpuThreads ?? null,
    hardwareConcurrency: detectedCores,
    crossOriginIsolated: Boolean(capabilities?.crossOriginIsolated),
  });
  const defaultThreads = resolveDefaultCpuThreads(detectedCores);
  const hasUnsupportedDownloaded = listTtsModels().some(
    (m) => m.engine !== "system" && dlStates[m.id]?.status === "ready" && gatingMap[m.id]?.status === "unsupported"
  );

  const arOptions = listTtsModels("ar").map((m) => {
    const gate = gatingMap[m.id];
    const disabled = !m.available || gate?.status === "unsupported";
    return {
      value: m.id,
      disabled,
      label: isAr
        ? `${m.name.ar}${m.comingSoon ? " · غير متاح بعد" : !m.available ? " · قيد الاختبار" : gate?.status === "unsupported" ? " · غير مدعوم" : ""}`
        : `${m.name.en}${m.comingSoon ? " · Not available yet" : !m.available ? " · Awaiting verification" : gate?.status === "unsupported" ? " · Unsupported" : ""}`,
    };
  });

  const enOptions = listTtsModels("en").map((m) => {
    const gate = gatingMap[m.id];
    const disabled = !m.available || gate?.status === "unsupported";
    return {
      value: m.id,
      disabled,
      label: isAr
        ? `${m.name.ar}${!m.available ? " · قيد الاختبار" : gate?.status === "unsupported" ? " · غير مدعوم" : ""}`
        : `${m.name.en}${!m.available ? " · Awaiting verification" : gate?.status === "unsupported" ? " · Unsupported" : ""}`,
    };
  });

  const runPostDownloadBenchmark = async (modelId, lang = "ar") => {
    const controller = new AbortController();
    abortRef.current = controller;
    setBenchModelId(modelId);
    const outcome = await benchmarkVoice({
      modelId,
      lang,
      preferredBackend: selectedBackend,
      requestedThreads: prefs.ttsCpuThreads ?? null,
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
          ? `نجح الاختبار (${outcome.gating.rtf}× عبر ${outcome.gating.backend?.toUpperCase()})`
          : `Voice verified (${outcome.gating.rtf}× real-time on ${outcome.gating.backend?.toUpperCase()})`
      );
    } else {
      toast.error(outcome.gating?.reason || (isAr ? "تعذّر اجتياز اختبار الجهاز" : "Device benchmark failed."));
    }
  };

  const handleDownload = async (modelId) => {
    const model = TTS_MODELS[modelId];
    if (!model) return;
    const preCheck = await probeDeviceCapabilities(model.totalBytes);
    if (!preCheck.supported) {
      toast.error(preCheck.reasons[0] || (isAr ? "الجهاز لا يستوفي متطلبات التنزيل" : "Device pre-check failed."));
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setActiveDl({ modelId, phase: "downloading", loadedBytes: 0, totalBytes: model.totalBytes, fileName: "" });

    try {
      await downloadModel(modelId, {
        signal: controller.signal,
        onProgress: (prog) => setActiveDl(prog),
      });
      setActiveDl(null);
      abortRef.current = null;
      await refreshState();
      toast.success(
        isAr ? "اكتمل التنزيل والتحقق؛ جارٍ اختبار سرعة الجهاز…" : "Download verified; running device benchmark…"
      );
      await runPostDownloadBenchmark(modelId, isAr ? "ar" : "en");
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
    resetModelGating(modelId);
    await refreshState();
    toast.success(isAr ? "تم حذف ملفات النموذج" : "Model files deleted.");
  };

  const handleImportFp16 = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length) return;
    setActiveDl({
      modelId: "silma-v1-fp16",
      phase: "verifying",
      loadedBytes: 0,
      totalBytes: files.reduce((s, f) => s + f.size, 0),
      fileName: files[0]?.name || "",
    });
    try {
      await importLocalModelFiles("silma-v1-fp16", files, (p) => setActiveDl(p));
      setActiveDl(null);
      await refreshState();
      await runPostDownloadBenchmark("silma-v1-fp16", isAr ? "ar" : "en");
    } catch (err) {
      setActiveDl(null);
      toast.error(err?.message || "Import failed");
    }
  };

  const playSample = (sampleLang) => {
    if (testingLang === sampleLang) {
      stopSpeaking();
      setTestingLang(null);
      return;
    }
    setTestingLang(sampleLang);
    const chosenVoice = sampleLang === "ar" ? selectedAr : selectedEn;
    const text = TEST_PASSAGES[sampleLang];
    const ok = speak(text, sampleLang === "ar" ? "ar-SA" : "en-US", () => setTestingLang(null), {
      voice: chosenVoice,
      rate: speed,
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

  const neuralModels = listTtsModels().filter((m) => m.engine !== "system");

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
                ? "قراءة الأحاديث والتفسير بالذكور مجانًا دون خادم. الآيات القرآنية تتوقف لتشغيل القارئ."
                : "Zero-cost male neural narration for Hadith & non-Quran text. Quoted Quran ayahs always pause for a reciter."}
            </p>
          </div>
        </div>

        <Link
          to="/tts-test"
          className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-border/80 bg-card px-3.5 text-[12.5px] font-medium text-foreground transition hover:border-gold/60"
        >
          <Cpu className="h-3.5 w-3.5 text-gold-ink" />
          {isAr ? "صوت الراوي" : "Narrator's Voice"}
        </Link>
      </div>

      {/* Separate Arabic (MSA) and English male narrator selectors */}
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
              {testingLang === "ar" ? (isAr ? "إيقاف" : "Stop") : isAr ? "عيّنة عربية" : "Sample AR"}
            </button>
          </div>
          <SelectSheet
            value={selectedAr}
            onChange={(next) => {
              const target = TTS_MODELS[next];
              if (!target?.available || gatingMap[next]?.status === "unsupported") return;
              update({ ttsVoiceAr: next });
            }}
            title={isAr ? "اختر الراوي العربي" : "Choose Arabic male narrator"}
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
              {testingLang === "en" ? (isAr ? "إيقاف" : "Stop") : isAr ? "عيّنة إنجليزية" : "Sample EN"}
            </button>
          </div>
          <SelectSheet
            value={selectedEn}
            onChange={(next) => {
              const target = TTS_MODELS[next];
              if (!target?.available || gatingMap[next]?.status === "unsupported") return;
              update({ ttsVoiceEn: next });
            }}
            title={isAr ? "اختر الراوي الإنجليزي" : "Choose English male narrator"}
            options={enOptions}
          />
        </div>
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

      {/* Global compute backend & CPU thread count picker */}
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
                label: isAr
                  ? "تلقائي (الأنسب لكل نموذج)"
                  : "Auto (Best for each model)",
              },
              {
                value: "webgpu",
                label: isAr
                  ? "WebGPU (الرسوميات مع بديل المعالج)"
                  : "WebGPU (with WASM fallback)",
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
              const parsed = next === "auto" ? null : Math.max(1, Math.min(detectedCores, Number(next) || defaultThreads));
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
      </div>

      {/* Pre-download hardware & storage readiness bar */}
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
              {isAr ? "الخيوط النشطة:" : "Threads:"}{" "}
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
                ? "تم تغيير إعدادات المعالجة — اضغط «اختبر مجددًا» على النموذج المُنزّل لقياس السرعة الجديدة."
                : "Compute settings updated — click Test again on your downloaded voice to measure the new speed."}
            </p>
          ) : null}
          {threadPlan.limitedByIsolation ? (
            <p className="mt-1 text-amber-700 dark:text-amber-400">
              {isAr
                ? "تصفّح متعدد الخيوط غير متاح داخل إطار مدمج أو متصفح بلا عزل COOP/COEP؛ سيعمل المعالج بخيط واحد تلقائيًا."
                : "Multi-threaded WASM requires cross-origin isolation. Inside an embedded preview iframe, WASM falls back to 1 thread — open Sakina in its own tab to use multiple threads."}
            </p>
          ) : null}
          {capabilities.warnings?.length ? (
            <p className="mt-1 text-amber-700 dark:text-amber-400">{capabilities.warnings[0]}</p>
          ) : null}
        </div>
      ) : null}

      {/* Model library cards: download, progress, cancel, resume/retry, benchmark, delete */}
      <div className="mt-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[13.5px] font-medium text-foreground">
            {isAr ? "الأصوات العصبية المحلية" : "On-device neural voice packs"}
          </p>
          <span className="text-[12px] tabular-nums text-muted-foreground">
            {isAr
              ? `الأوزان: ${formatBytes(modelsBytes, "ar")} · المقاطع المخزنة: ${formatBytes(cacheStats.bytes, "ar")}`
              : `Models: ${formatBytes(modelsBytes, "en")} · Generated audio: ${formatBytes(cacheStats.bytes, "en")}`}
          </span>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".onnx,.json,.wav"
          onChange={handleImportFp16}
          className="hidden"
        />

        {neuralModels.map((model) => {
          const dl = dlStates[model.id] || { status: "not-downloaded", downloadedBytes: 0, totalBytes: model.totalBytes };
          const gate = gatingMap[model.id];
          const isThisDownloading = activeDl?.modelId === model.id && !benchModelId;
          const isThisBenching = benchModelId === model.id;
          const preCheck =
            model.available && dl.status !== "ready" && capabilities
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
          const unsupportedReason = gate?.status === "unsupported" ? gate.reason : preCheck.reasons[0];
          const isPassed = gate?.status === "passed";
          const isDisabledCard = !model.available;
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
                isDisabledCard || isUnsupported
                  ? "border-border/55 bg-secondary/30 opacity-75"
                  : "border-border/80 bg-card"
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[14px] font-medium text-foreground">
                      {isAr ? model.name.ar : model.name.en}
                    </h3>
                    <span className="text-[11.5px] tabular-nums text-muted-foreground">
                      {model.sizeIsEstimate ? "~" : ""}
                      {formatShortSize(model.totalBytes, prefs.language)} · {model.license}
                    </span>
                  </div>

                  <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
                    {isAr ? model.description.ar : model.description.en}
                  </p>
                  {model.importOnly ? (
                    <p className="mt-1 text-[11.5px] text-muted-foreground">
                      {isAr
                        ? "ملف الدفتر المجاني: notebooks/silma_fp16_webgpu_export.ipynb"
                        : "Free Colab notebook: notebooks/silma_fp16_webgpu_export.ipynb"}
                    </p>
                  ) : null}

                  {/* Explicit status line */}
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px]">
                    {model.comingSoon ? (
                      <span className="font-medium text-muted-foreground">
                        {isAr ? model.statusMessage?.ar : model.statusMessage?.en}
                      </span>
                    ) : !model.available ? (
                      <span className="text-muted-foreground">
                        {isAr ? "بانتظار مطابقة ONNX مع PyTorch في الخطوة 5" : model.pendingStep}
                      </span>
                    ) : isThisBenching ? (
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
                              : `Running RTF <= ${RTF_THRESHOLD}× benchmark…`}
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
                            {typeof gate.cpuArenaEnabled === "boolean"
                              ? ` · arena ${gate.cpuArenaEnabled ? "on" : "off"}`
                              : ""}
                            )
                          </span>
                        ) : null}
                      </span>
                    ) : dl.status === "ready" ? (
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 font-medium",
                          isPassed ? "text-primary" : "text-gold-ink"
                        )}
                      >
                        {isPassed ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5" />
                        )}
                        {isPassed
                          ? isAr
                            ? `جاهز · ${gate.rtf}× (${String(gate.backend || "wasm").toUpperCase()})${dl.localImport && !dl.verified ? " · استيراد محلي" : ""}`
                            : `Verified · ${gate.rtf}× real-time (${String(gate.backend || "wasm").toUpperCase()})${dl.localImport && !dl.verified ? " · local import (unhashed)" : ""}`
                          : dl.localImport && !dl.verified
                            ? isAr
                              ? "مستورد محليًا (بدون تجزئة SHA-256) · يلزم تشغيل الاختبار للتفعيل"
                              : "Imported locally (unhashed) · Run benchmark to enable"
                            : isAr
                              ? "مُنزّل ومُتحقّق منه · يلزم تشغيل الاختبار للتفعيل"
                              : "Downloaded & SHA-256 verified · Run benchmark to enable"}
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
                        {isAr ? "غير مُنزّل (يُحمّل من Hugging Face)" : "Not downloaded (fetches directly from Hugging Face)"}
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                {model.available ? (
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
                        {isAr ? "اختبر مجددًا" : "Test again"}
                      </button>
                    ) : model.importOnly && dl.status !== "ready" ? (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-gold/55 bg-gold-soft/30 px-3.5 text-[12px] font-medium text-foreground transition hover:bg-gold-soft/55"
                      >
                        <FolderOpen className="h-3.5 w-3.5" />
                        {isAr ? "استيراد ملفات FP16" : "Import FP16 files"}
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
                        {isThisBenching ? (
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
                            onClick={() => runPostDownloadBenchmark(model.id, isAr ? "ar" : "en")}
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
                        )}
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
                ) : null}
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

      {/* Separated Generated Audio Cache card */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/75 bg-card px-4 py-3.5">
        <div>
          <p className="text-[13px] font-medium text-foreground">
            {isAr ? "ذاكرة المقاطع الصوتية المُولّدة (مستقلة عن الأوزان)" : "Generated audio clip cache"}
          </p>
          <p className="mt-0.5 text-[12px] tabular-nums text-muted-foreground">
            {isAr
              ? `${digits(cacheStats.count, "ar")} مقطع · ${formatBytes(cacheStats.bytes, "ar")} (مخزنة بمعزل عن صوت المصحف والأوزان)`
              : `${cacheStats.count} cached clips · ${formatBytes(cacheStats.bytes, "en")} (stored separately from weights & Quran audio)`}
          </p>
        </div>
        <button
          type="button"
          onClick={async () => {
            await clearAudioCache();
            await refreshState();
            toast.success(isAr ? "تم مسح ذاكرة المقاطع الصوتية" : "Generated TTS audio cache cleared.");
          }}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-border/80 px-3.5 text-[12px] text-muted-foreground transition hover:text-foreground"
        >
          <Trash2 className="h-3.5 w-3.5" />
          {isAr ? "مسح المقاطع" : "Clear audio cache"}
        </button>
      </div>
    </section>
  );
}
