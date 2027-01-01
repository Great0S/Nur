import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Cpu,
  Download,
  FolderOpen,
  Play,
  RefreshCw,
  ShieldAlert,
  Square,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { usePrefs } from "@/lib/prefs";
import { formatBytes } from "@/lib/storageSchema";
import { cn } from "@/lib/utils";
import { TEST_PASSAGES, TTS_MODELS, listTtsModels } from "@/lib/tts/models";
import {
  normalizeForSpeechCopy,
  splitQuranProtectedSegments,
} from "@/lib/tts/normalize";
import {
  deleteModel,
  downloadModel,
  getModelDownloadState,
  importLocalModelFiles,
} from "@/lib/tts/modelStore";
import {
  RTF_THRESHOLD,
  getAllGatingRecords,
  probeDeviceCapabilities,
  resetModelGating,
} from "@/lib/tts/gating";
import { benchmarkVoice } from "@/lib/tts/workerClient";
import { speakWithSystemFallback, stopSystemFallback } from "@/lib/tts/systemFallback";
import { synthesize } from "@/lib/tts";
import {
  normalizeBackendPreference,
  resolveDefaultCpuThreads,
  resolveEffectiveThreads,
} from "@/lib/tts/computePolicy";

export const Route = createFileRoute("/_site/tts-test")({
  ssr: false,
  head: () => ({ meta: [{ title: "Narrator's Voice — Sakina" }] }),
  component: TtsTestPage,
});

const QURAN_QUOTE_SAMPLE =
  "جاء في التفسير: قال الله تعالى: ﴿قُلْ هُوَ اللَّهُ أَحَدٌ﴾، وهي سورة عظيمة تعدل ثلث القرآن.";

function TtsTestPage() {
  const { prefs, update } = usePrefs();
  const isAr = prefs.language !== "en";

  const [lang, setLang] = useState("ar");
  const [text, setText] = useState(TEST_PASSAGES.ar);
  const [modelId, setModelId] = useState("silma-v1-int8");
  const preferredBackend = normalizeBackendPreference(prefs.ttsBackend);
  const requestedThreads = prefs.ttsCpuThreads ?? null;
  const [speed, setSpeed] = useState(1);
  const [computeChanged, setComputeChanged] = useState(false);

  const [caps, setCaps] = useState(null);
  const [dlStates, setDlStates] = useState({});
  const [gatingMap, setGatingMap] = useState({});
  const [activeDl, setActiveDl] = useState(null);
  const [synthProgress, setSynthProgress] = useState(null);
  const [synthesizing, setSynthesizing] = useState(false);
  const [lastResult, setLastResult] = useState(null);
  const [audioUrl, setAudioUrl] = useState("");
  const [quranAlert, setQuranAlert] = useState(null);

  const dlAbortRef = useRef(null);
  const synthAbortRef = useRef(null);
  const fileInputRef = useRef(null);

  const refresh = useCallback(async () => {
    const models = listTtsModels();
    const entries = await Promise.all(
      models.map(async (m) => [m.id, await getModelDownloadState(m.id)])
    );
    setDlStates(Object.fromEntries(entries));
    setGatingMap(getAllGatingRecords());
    const nextCaps = await probeDeviceCapabilities(TTS_MODELS[modelId]?.totalBytes || 0);
    setCaps(nextCaps);
  }, [modelId]);

  useEffect(() => {
    refresh();
    return () => {
      dlAbortRef.current?.abort();
      synthAbortRef.current?.abort();
      stopSystemFallback();
    };
  }, [refresh]);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const segPlan = splitQuranProtectedSegments(text);
  const speechOnlyPreview = segPlan.segments
    .filter((s) => s.type === "speech")
    .map((s) => s.text)
    .join(" ");
  const normalizedPreview = normalizeForSpeechCopy(speechOnlyPreview, lang);

  const handleLanguageTab = (nextLang) => {
    setLang(nextLang);
    setText(TEST_PASSAGES[nextLang]);
    setQuranAlert(null);
  };

  const handleDownload = async (id) => {
    const spec = TTS_MODELS[id];
    if (!spec) return;
    const pre = await probeDeviceCapabilities(spec.totalBytes);
    if (!pre.supported) {
      toast.error(pre.reasons[0] || "Insufficient storage or runtime support.");
      return;
    }
    const ctrl = new AbortController();
    dlAbortRef.current = ctrl;
    try {
      await downloadModel(id, {
        signal: ctrl.signal,
        onProgress: (p) => setActiveDl(p),
      });
      setActiveDl(null);
      await refresh();
      toast.success("Model downloaded & SHA-256 verified. Running RTF gate benchmark…");
      setSynthProgress({ phase: "initializing", step: 0, totalSteps: 1 });
      const benchCtrl = new AbortController();
      synthAbortRef.current = benchCtrl;
      const out = await benchmarkVoice({
        modelId: id,
        lang,
        preferredBackend,
        requestedThreads,
        signal: benchCtrl.signal,
        onProgress: (p) => setSynthProgress(p),
      });
      synthAbortRef.current = null;
      setSynthProgress(null);
      setComputeChanged(false);
      await refresh();
      if (out.aborted) {
        toast("Benchmark cancelled.");
      } else if (out.gating?.status === "passed") {
        toast.success(`Passed (${out.gating.rtf}× real-time on ${out.gating.backend}).`);
      } else {
        toast.error(out.gating?.reason || "Benchmark failed.");
      }
    } catch (err) {
      setActiveDl(null);
      setSynthProgress(null);
      await refresh();
      if (err?.name !== "AbortError") {
        toast.error(err?.message || "Download error.");
      }
    }
  };

  const handleImportFp16 = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    try {
      await importLocalModelFiles("silma-v1-fp16", files, (p) => setActiveDl(p));
      setActiveDl(null);
      await refresh();
      setSynthProgress({ phase: "initializing", step: 0, totalSteps: 1 });
      const benchCtrl = new AbortController();
      synthAbortRef.current = benchCtrl;
      const out = await benchmarkVoice({
        modelId: "silma-v1-fp16",
        lang,
        preferredBackend: "webgpu",
        requestedThreads,
        signal: benchCtrl.signal,
        onProgress: (p) => setSynthProgress(p),
      });
      synthAbortRef.current = null;
      setSynthProgress(null);
      setComputeChanged(false);
      await refresh();
      if (out.aborted) {
        toast("FP16 benchmark cancelled.");
      } else if (out.gating?.status === "passed") {
        toast.success(`FP16 imported & passed (${out.gating.rtf}× on ${out.gating.backend}).`);
      } else {
        toast.error(out.gating?.reason || "FP16 benchmark failed.");
      }
    } catch (err) {
      setActiveDl(null);
      setSynthProgress(null);
      toast.error(err?.message || "FP16 import failed.");
    }
  };

  const handleSynthesize = async () => {
    if (synthesizing) {
      synthAbortRef.current?.abort();
      stopSystemFallback();
      setSynthesizing(false);
      setSynthProgress(null);
      return;
    }

    setQuranAlert(null);
    if (segPlan.hasQuran) {
      setQuranAlert(
        `Quranic segment detected (${segPlan.quranSegments.length} ayah quote${
          segPlan.quranSegments.length > 1 ? "s" : ""
        }). Narration pauses here so you can play reciter audio; Quran text is never sent to TTS.`
      );
      toast.info(
        segPlan.isPureQuran
          ? "Blocked: pure Quranic text cannot be sent to TTS."
          : "Paused at quoted Quranic ayah. Play reciter audio instead of TTS."
      );
      return;
    }

    if (modelId === "system") {
      setSynthesizing(true);
      const started = speakWithSystemFallback({
        text: normalizedPreview,
        lang: lang === "ar" ? "ar-SA" : "en-US",
        rate: speed,
        onEnd: () => setSynthesizing(false),
        onError: () => setSynthesizing(false),
      });
      if (!started) {
        setSynthesizing(false);
        toast.error("No system speech engine available in this environment.");
      }
      return;
    }

    const ctrl = new AbortController();
    synthAbortRef.current = ctrl;
    setSynthesizing(true);
    setSynthProgress({ phase: "initializing", step: 0, totalSteps: 1 });

    try {
      const res = await synthesize({
        text,
        lang,
        voice: modelId,
        speed,
        preferredBackend,
        requestedThreads,
        signal: ctrl.signal,
        onProgress: (p) => setSynthProgress(p),
      });

      setSynthesizing(false);
      setSynthProgress(null);

      if (res.status === "blocked-quran" || res.status === "paused-quran") {
        setQuranAlert(res.reason);
        toast.info(res.reason);
        return;
      }
      if (res.status !== "ok") {
        toast.error(res.reason || `Synthesis returned status: ${res.status}`);
        return;
      }

      if (audioUrl) URL.revokeObjectURL(audioUrl);
      const blob = new Blob([res.wavBuffer], { type: "audio/wav" });
      const nextUrl = URL.createObjectURL(blob);
      setAudioUrl(nextUrl);
      setLastResult(res);
      toast.success(
        res.cached
          ? "Played from separate TTS audio cache."
          : `Synthesized ${(res.durationMs / 1000).toFixed(2)}s audio in ${(res.synthTimeMs / 1000).toFixed(2)}s (${res.rtf}× RTF).`
      );
    } catch (err) {
      setSynthesizing(false);
      setSynthProgress(null);
      if (err?.name !== "AbortError") {
        toast.error(err?.message || "Synthesis error.");
      }
    }
  };

  const selectedSpec = TTS_MODELS[modelId];
  const selectedDl = dlStates[modelId] || { status: "not-downloaded", downloadedBytes: 0 };
  const selectedGate = gatingMap[modelId];
  const detectedCores = caps?.hardwareConcurrency || 1;
  const defaultThreads = resolveDefaultCpuThreads(detectedCores);
  const threadPlan = resolveEffectiveThreads({
    requestedThreads,
    hardwareConcurrency: detectedCores,
    crossOriginIsolated: Boolean(caps?.crossOriginIsolated),
  });

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-28 pt-6 sm:px-6 lg:px-10">
      <Link
        to="/settings"
        className="inline-flex min-h-[40px] items-center gap-1.5 text-[13px] font-medium text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
        <span>{isAr ? "العودة إلى الإعدادات" : "Back to Settings"}</span>
      </Link>

      <header className="mt-3 border-b border-border/75 pb-5">
        <p className="text-[12px] font-medium text-gold-ink">
          On-Device Neural TTS Diagnostic & Verification
        </p>
        <h1 className="mt-1 font-display text-[30px] font-normal text-foreground">
          {isAr ? "صوت الراوي" : "Narrator's Voice"}
        </h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Real ONNX Runtime Web synthesis in Web Worker (WebGPU + WASM fallback). Gate threshold: RTF &le;{" "}
          {RTF_THRESHOLD}&times;.
        </p>
      </header>

      {/* Capabilities grid */}
      <section className="mt-6 grid gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-border/75 bg-card p-3.5">
          <p className="text-[11.5px] text-muted-foreground">WebGPU</p>
          <p className="mt-1 text-[13.5px] font-medium text-foreground">
            {caps?.hasWebGpu ? caps.gpuAdapterName || "Available" : "Not available"}
          </p>
        </div>
        <div className="rounded-xl border border-border/75 bg-card p-3.5">
          <p className="text-[11.5px] text-muted-foreground">WASM / SIMD</p>
          <p className="mt-1 text-[13.5px] font-medium text-foreground">
            {caps?.hasWasm ? (caps.hasWasmSimd ? "SIMD Supported" : "Basic WASM") : "Unavailable"}
          </p>
        </div>
        <div className="rounded-xl border border-border/75 bg-card p-3.5">
          <p className="text-[11.5px] text-muted-foreground">Free Browser Storage</p>
          <p className="mt-1 text-[13.5px] font-medium tabular-nums text-foreground">
            {caps?.freeBytes !== null && caps?.freeBytes !== undefined
              ? formatBytes(caps.freeBytes, "en")
              : "Unknown"}
          </p>
        </div>
        <div className="rounded-xl border border-border/75 bg-card p-3.5">
          <p className="text-[11.5px] text-muted-foreground">CPU / Device RAM</p>
          <p className="mt-1 text-[13.5px] font-medium tabular-nums text-foreground">
            {caps?.hardwareConcurrency ? `${caps.hardwareConcurrency} cores` : "—"} ·{" "}
            {caps?.deviceMemoryGb ? `${caps.deviceMemoryGb} GB` : "RAM unlisted"}
          </p>
        </div>
      </section>

      {/* Model, Backend & CPU thread selectors */}
      <section className="mt-6 rounded-2xl border border-border/80 bg-card p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="tts-lab-model" className="block text-[12.5px] font-medium text-foreground">
              {isAr ? "نموذج الصوت" : "Narrator Model"}
            </label>
            <select
              id="tts-lab-model"
              value={modelId}
              onChange={(e) => setModelId(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border/80 bg-background px-3 text-[13px]"
            >
              {listTtsModels().map((m) => (
                <option key={m.id} value={m.id} disabled={!m.available}>
                  {isAr ? m.name.ar : m.name.en}
                  {m.comingSoon
                    ? isAr
                      ? " (غير متاح بعد)"
                      : " (Not available yet)"
                    : !m.available
                      ? isAr
                        ? " (قيد التحقق)"
                        : " (Step 5 pending)"
                      : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tts-lab-backend" className="block text-[12.5px] font-medium text-foreground">
              {isAr ? "محرك المعالجة" : "Compute Backend"}
            </label>
            <select
              id="tts-lab-backend"
              value={preferredBackend}
              onChange={(e) => {
                update({ ttsBackend: normalizeBackendPreference(e.target.value) });
                if (selectedDl.status === "ready" && selectedGate?.status === "unsupported") {
                  setComputeChanged(true);
                }
              }}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border/80 bg-background px-3 text-[13px]"
            >
              <option value="auto">
                {isAr
                  ? `تلقائي (${selectedSpec?.recommendedBackend || "wasm"})`
                  : `Auto (${selectedSpec?.recommendedBackend || "wasm"})`}
              </option>
              <option value="webgpu">WebGPU (with WASM fallback)</option>
              <option value="wasm">WASM CPU</option>
            </select>
          </div>

          <div>
            <label htmlFor="tts-lab-threads" className="block text-[12.5px] font-medium text-foreground">
              {isAr ? "خيوط المعالج" : "CPU Threads"}
            </label>
            <select
              id="tts-lab-threads"
              value={requestedThreads ? String(requestedThreads) : "auto"}
              onChange={(e) => {
                const nextVal = e.target.value;
                update({
                  ttsCpuThreads:
                    nextVal === "auto"
                      ? null
                      : Math.max(1, Math.min(detectedCores, Number(nextVal) || defaultThreads)),
                });
                if (selectedDl.status === "ready" && selectedGate?.status === "unsupported") {
                  setComputeChanged(true);
                }
              }}
              className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border/80 bg-background px-3 text-[13px]"
            >
              <option value="auto">
                Auto ({defaultThreads}/{detectedCores} · {Math.round((defaultThreads / detectedCores) * 100)}%)
              </option>
              {Array.from({ length: detectedCores }, (_, idx) => {
                const count = idx + 1;
                return (
                  <option key={count} value={String(count)}>
                    {count} / {detectedCores} ({Math.round((count / detectedCores) * 100)}%)
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label htmlFor="tts-lab-speed" className="block text-[12.5px] font-medium text-foreground">
              Speed ({speed.toFixed(2)}&times;)
            </label>
            <input
              id="tts-lab-speed"
              type="range"
              min="0.6"
              max="1.6"
              step="0.05"
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className="mt-4 h-1.5 w-full cursor-pointer accent-[hsl(var(--primary))]"
            />
          </div>
        </div>

        {caps ? (
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] tabular-nums text-muted-foreground">
            <span>
              Active threads: <strong className="font-medium text-foreground">{threadPlan.activeThreads}/{threadPlan.cores}</strong>
              {threadPlan.limitedByIsolation ? " (1 active — isolation unavailable)" : ""}
            </span>
            <span>
              ORT Arena:{" "}
              <strong className="font-medium text-foreground">
                {caps.cpuArenaAutoEnabled ? "On" : "Off"}
              </strong>
              {caps.deviceMemoryGb ? ` (~${caps.deviceMemoryGb} GB RAM)` : " (RAM unlisted)"}
            </span>
            {threadPlan.limitedByIsolation ? (
              <span className="text-amber-700 dark:text-amber-400">
                Open Sakina in its own tab (outside an iframe) to unlock multi-threaded WASM.
              </span>
            ) : null}
          </div>
        ) : null}
        {computeChanged && selectedDl.status === "ready" && selectedGate?.status === "unsupported" ? (
          <p className="mt-2 text-[12px] text-gold-ink">
            {isAr
              ? "تم تحديث إعدادات المعالجة — اضغط «Test again» لقياس السرعة بالإعدادات الجديدة."
              : "Compute settings changed — click Test again to re-benchmark with the new settings."}
          </p>
        ) : null}

        {/* Model management strip */}
        {selectedSpec?.engine !== "system" ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
            <div className="text-[12.5px]">
              <p className="font-medium text-foreground">
                Status:{" "}
                <span
                  className={cn(
                    selectedGate?.status === "passed"
                      ? "text-primary"
                      : selectedGate?.status === "unsupported"
                        ? "text-destructive"
                        : "text-muted-foreground"
                  )}
                >
                  {selectedGate?.status === "passed"
                    ? `Passed (${selectedGate.rtf}× RTF via ${selectedGate.backend}${
                        typeof selectedGate.activeThreads === "number" ? ` · ${selectedGate.activeThreads}t` : ""
                      })`
                    : selectedGate?.status === "unsupported"
                      ? `Unsupported: ${selectedGate.reason}${
                          selectedGate.synthTimeMs && selectedGate.audioDurationMs
                            ? ` (${(selectedGate.synthTimeMs / 1000).toFixed(1)}s for ${(selectedGate.audioDurationMs / 1000).toFixed(2)}s audio via ${String(selectedGate.backend || "wasm").toUpperCase()}${
                                typeof selectedGate.activeThreads === "number" ? ` · ${selectedGate.activeThreads}t` : ""
                              }${
                                typeof selectedGate.cpuArenaEnabled === "boolean"
                                  ? ` · arena ${selectedGate.cpuArenaEnabled ? "on" : "off"}`
                                  : ""
                              })`
                            : ""
                        }`
                      : selectedDl.status}
                </span>
              </p>
              <p className="text-[11.5px] tabular-nums text-muted-foreground">
                Pinned repo: {selectedSpec?.repo}@{selectedSpec?.revision?.slice(0, 10)} · Size:{" "}
                {formatBytes(selectedSpec?.totalBytes || 0, "en")}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".onnx,.json,.wav"
                onChange={handleImportFp16}
                className="hidden"
              />
              {activeDl?.modelId === modelId ? (
                <button
                  type="button"
                  onClick={() => dlAbortRef.current?.abort()}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-border/80 px-3 text-[12px]"
                >
                  Cancel ({Math.round(((activeDl.loadedBytes || 0) / Math.max(activeDl.totalBytes || 1, 1)) * 100)}%)
                </button>
              ) : selectedSpec?.importOnly ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-gold/60 bg-gold-soft/30 px-3.5 text-[12px] font-medium"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  Import Colab FP16 Files
                </button>
              ) : selectedDl.status !== "ready" ? (
                <button
                  type="button"
                  onClick={() => handleDownload(modelId)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-primary px-3.5 text-[12px] font-medium text-primary-foreground"
                >
                  <Download className="h-3.5 w-3.5" />
                  {selectedDl.status === "paused" ? "Resume Download" : "Download & Benchmark"}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={async () => {
                      if (synthProgress && synthAbortRef.current) {
                        synthAbortRef.current.abort();
                        synthAbortRef.current = null;
                        setSynthProgress(null);
                        return;
                      }
                      const benchCtrl = new AbortController();
                      synthAbortRef.current = benchCtrl;
                      setSynthProgress({ phase: "initializing", step: 0, totalSteps: 1 });
                      const out = await benchmarkVoice({
                        modelId,
                        lang,
                        preferredBackend,
                        requestedThreads,
                        signal: benchCtrl.signal,
                        onProgress: (p) => setSynthProgress(p),
                      });
                      synthAbortRef.current = null;
                      setSynthProgress(null);
                      setComputeChanged(false);
                      await refresh();
                      if (out.aborted) {
                        toast("Benchmark cancelled.");
                      } else if (out.gating?.status === "passed") {
                        toast.success(`Passed: ${out.gating.rtf}× RTF (${out.gating.backend})`);
                      } else {
                        toast.error(out.gating?.reason || "Benchmark failed");
                      }
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-border/80 px-3 text-[12px] font-medium"
                  >
                    {synthProgress ? <Square className="h-3.5 w-3.5" /> : <RefreshCw className="h-3.5 w-3.5" />}
                    {synthProgress ? "Cancel test" : "Test again"}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteModel(modelId);
                      resetModelGating(modelId);
                      await refresh();
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-border/80 px-3 text-[12px] text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </>
              )}
            </div>
          </div>
        ) : null}
      </section>

      {/* Text input & Quran guard preview */}
      <section className="mt-6 rounded-2xl border border-border/80 bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleLanguageTab("ar")}
              className={cn(
                "min-h-[38px] rounded-lg border px-3 text-[12.5px] font-medium",
                lang === "ar" ? "border-gold/60 bg-gold-soft/35 text-foreground" : "border-border/70 text-muted-foreground"
              )}
            >
              Arabic MSA Passage
            </button>
            <button
              type="button"
              onClick={() => handleLanguageTab("en")}
              className={cn(
                "min-h-[38px] rounded-lg border px-3 text-[12.5px] font-medium",
                lang === "en" ? "border-gold/60 bg-gold-soft/35 text-foreground" : "border-border/70 text-muted-foreground"
              )}
            >
              English Passage
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setLang("ar");
              setText(QURAN_QUOTE_SAMPLE);
              setQuranAlert(null);
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-border/80 px-3 text-[12px] text-muted-foreground hover:text-foreground"
          >
            <ShieldAlert className="h-3.5 w-3.5 text-gold-ink" />
            Load Quran-Quote Guard Test
          </button>
        </div>

        <textarea
          rows={3}
          dir={lang === "ar" ? "rtl" : "ltr"}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="mt-3 w-full rounded-xl border border-border/80 bg-background p-3.5 font-arabic text-[16px] leading-relaxed outline-none focus:border-gold/70"
        />

        <div className="mt-3 rounded-xl border border-border/60 bg-secondary/40 p-3 text-[12px]">
          <p className="font-medium text-foreground">
            Normalized in-memory copy (original input untouched; zero invented diacritics):
          </p>
          <p dir={lang === "ar" ? "rtl" : "ltr"} className="mt-1 font-arabic text-[14px] text-muted-foreground">
            {normalizedPreview || "— (no speakable non-Quran text) —"}
          </p>
        </div>

        {quranAlert ? (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-gold/50 bg-gold-soft/25 p-3 text-[12.5px] text-foreground">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-gold-ink" />
            <span>{quranAlert}</span>
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleSynthesize}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-5 text-[13px] font-medium text-primary-foreground transition hover:bg-primary/90"
          >
            {synthesizing ? <Square className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {synthesizing ? "Cancel Synthesis" : "Synthesize & Play"}
          </button>

          {synthProgress ? (
            <span className="inline-flex items-center gap-1.5 text-[12.5px] tabular-nums text-muted-foreground">
              <Cpu className="h-3.5 w-3.5 animate-pulse text-gold-ink" />
              {synthProgress.phase === "loading-model"
                ? `Loading ${synthProgress.fileName || "ONNX sessions"} (${synthProgress.step}/${synthProgress.totalSteps})…`
                : synthProgress.phase === "ode"
                  ? `Chunk ${synthProgress.chunkIndex}/${synthProgress.totalChunks} · Step ${synthProgress.step}/${synthProgress.totalSteps}`
                  : "Preparing worker…"}
            </span>
          ) : null}
        </div>
      </section>

      {/* Output & real metrics */}
      {lastResult ? (
        <section className="mt-6 rounded-2xl border border-border/80 bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary" />
              <h2 className="text-[14.5px] font-medium text-foreground">Measured Output</h2>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[12px] tabular-nums text-muted-foreground">
              <span>Backend: {String(lastResult.backend).toUpperCase()}</span>
              {typeof lastResult.activeThreads === "number" ? (
                <span>Threads: {lastResult.activeThreads}/{lastResult.requestedThreads || lastResult.activeThreads}</span>
              ) : null}
              {typeof lastResult.cpuArenaEnabled === "boolean" ? (
                <span>Arena: {lastResult.cpuArenaEnabled ? "On" : "Off"}</span>
              ) : null}
              {lastResult.modelLoadTimeMs ? <span>Load: {lastResult.modelLoadTimeMs} ms</span> : null}
              <span>Synth: {lastResult.synthTimeMs} ms</span>
              <span>Audio: {(lastResult.durationMs / 1000).toFixed(2)} s</span>
              <span>RTF: {lastResult.rtf}&times;</span>
              <span>{lastResult.cached ? "Cache hit" : "Fresh inference"}</span>
            </div>
          </div>
          {audioUrl ? (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <audio controls autoPlay src={audioUrl} className="w-full max-w-lg" />
              <a
                href={audioUrl}
                download={`sakina-${lastResult.modelId}-${lastResult.lang}.wav`}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-border/80 px-3 text-[12px] font-medium"
              >
                <Activity className="h-3.5 w-3.5" />
                Save WAV
              </a>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
