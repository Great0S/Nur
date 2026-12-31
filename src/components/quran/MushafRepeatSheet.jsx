import { useEffect, useState } from "react";
import { Pause, Play, Repeat, RotateCcw, Square } from "lucide-react";
import BottomSheet from "@/components/ui/BottomSheet";
import { digits } from "@/lib/format";
import { cn } from "@/lib/utils";

const REPEAT_OPTIONS = [1, 2, 3, 5, 7, 10];
const PAUSE_OPTIONS = [
  { ms: 0, ar: "بدون", en: "None" },
  { ms: 1000, ar: "١ ث", en: "1s" },
  { ms: 2000, ar: "٢ ث", en: "2s" },
  { ms: 3000, ar: "٣ ث", en: "3s" },
  { ms: 5000, ar: "٥ ث", en: "5s" },
];

// Compact memorization (hifz) ayah-range repeat sheet matching King Saud University's Ayat repeat panel.
export default function MushafRepeatSheet({
  open,
  onClose,
  surah,
  defaultFromAyah = 1,
  defaultToAyah,
  language = "ar",
  repeatConfig,
  repeatStatus,
  isPlaying,
  onStart,
  onStop,
  onTogglePlay,
}) {
  const isAr = language !== "en";
  const maxAyah = Number(surah?.ayahCount || surah?.ayahs?.length || 1);
  const [fromAyah, setFromAyah] = useState(defaultFromAyah);
  const [toAyah, setToAyah] = useState(defaultToAyah || Math.min(maxAyah, defaultFromAyah + 4));
  const [ayahRepeat, setAyahRepeat] = useState(3);
  const [rangeRepeat, setRangeRepeat] = useState(3);
  const [pauseMs, setPauseMs] = useState(1000);

  useEffect(() => {
    if (!open) return;
    if (repeatConfig && Number(repeatConfig.surahId) === Number(surah?.number)) {
      setFromAyah(repeatConfig.fromAyah);
      setToAyah(repeatConfig.toAyah);
      setAyahRepeat(repeatConfig.ayahRepeat);
      setRangeRepeat(repeatConfig.rangeRepeat);
      setPauseMs(repeatConfig.pauseMs);
      return;
    }
    const safeFrom = Math.min(maxAyah, Math.max(1, Number(defaultFromAyah) || 1));
    const safeTo = Math.min(maxAyah, Math.max(safeFrom, Number(defaultToAyah) || Math.min(maxAyah, safeFrom + 4)));
    setFromAyah(safeFrom);
    setToAyah(safeTo);
  }, [open, surah?.number, maxAyah, defaultFromAyah, defaultToAyah, repeatConfig]);

  const activeForThisSurah =
    repeatConfig?.enabled && Number(repeatConfig.surahId) === Number(surah?.number);

  const handleSubmit = (event) => {
    event.preventDefault();
    const safeFrom = Math.min(maxAyah, Math.max(1, Math.round(Number(fromAyah) || 1)));
    const safeTo = Math.min(maxAyah, Math.max(safeFrom, Math.round(Number(toAyah) || safeFrom)));
    onStart?.({
      enabled: true,
      surahId: Number(surah?.number) || 1,
      fromAyah: safeFrom,
      toAyah: safeTo,
      ayahRepeat,
      rangeRepeat,
      pauseMs,
    });
    onClose?.();
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={isAr ? "تكرار الآيات للحفظ" : "Memorization Repeat"}
      className="md:mx-auto md:max-w-[540px]"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pb-2">
        <p className="text-[12.5px] text-muted-foreground">
          {isAr
            ? `${surah?.name || ""} · اختر نطاق الآيات وعدد مرات التكرار.`
            : `${surah?.englishName || ""} · Select an ayah range and repeat counts.`}
        </p>

        {activeForThisSurah && repeatStatus ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-gold/45 bg-gold-soft/30 px-3.5 py-2.5 text-[12.5px]">
            <div className="min-w-0">
              <p className="font-medium text-foreground tabular-nums">
                {isAr
                  ? `آية ${digits(repeatStatus.ayah, language)} · تكرار ${digits(repeatStatus.ayahHit, language)}/${digits(repeatStatus.ayahRepeat, language)}`
                  : `Ayah ${repeatStatus.ayah} · Repeat ${repeatStatus.ayahHit}/${repeatStatus.ayahRepeat}`}
              </p>
              <p className="text-[11.5px] text-muted-foreground tabular-nums">
                {isAr
                  ? `الدورة ${digits(repeatStatus.cycle, language)} / ${repeatStatus.rangeRepeat === 0 ? "∞" : digits(repeatStatus.rangeRepeat, language)}${repeatStatus.waiting ? " · وقفة قصيرة" : ""}`
                  : `Cycle ${repeatStatus.cycle} / ${repeatStatus.rangeRepeat === 0 ? "∞" : repeatStatus.rangeRepeat}${repeatStatus.waiting ? " · Pausing" : ""}`}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={isPlaying ? (isAr ? "إيقاف مؤقت" : "Pause") : isAr ? "تشغيل" : "Play"}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-foreground"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  onStop?.();
                  onClose?.();
                }}
                aria-label={isAr ? "إيقاف التكرار" : "Stop repeat"}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-destructive"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
              </button>
            </div>
          </div>
        ) : null}

        {/* Range: From / To Ayah */}
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1.5">
            <span className="block text-[12px] font-medium text-muted-foreground">
              {isAr ? "من الآية" : "From ayah"}
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={maxAyah}
              value={fromAyah}
              onChange={(e) => setFromAyah(e.target.value)}
              className="h-11 w-full rounded-xl border border-border bg-background px-3 text-center text-[15px] font-medium tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
          </label>
          <label className="space-y-1.5">
            <span className="block text-[12px] font-medium text-muted-foreground">
              {isAr ? "إلى الآية" : "To ayah"}
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={maxAyah}
              value={toAyah}
              onChange={(e) => setToAyah(e.target.value)}
              className="h-11 w-full rounded-xl border border-border bg-background px-3 text-center text-[15px] font-medium tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
          </label>
        </div>

        {/* Repeats per ayah */}
        <div>
          <p className="mb-2 text-[12px] font-medium text-muted-foreground">
            {isAr ? "تكرار كل آية" : "Repeat each ayah"}
          </p>
          <div className="grid grid-cols-6 gap-1.5">
            {REPEAT_OPTIONS.map((count) => (
              <button
                key={count}
                type="button"
                aria-pressed={ayahRepeat === count}
                onClick={() => setAyahRepeat(count)}
                className={cn(
                  "min-h-10 rounded-lg border text-[12.5px] font-medium tabular-nums transition",
                  ayahRepeat === count
                    ? "border-gold bg-gold-soft/50 text-foreground"
                    : "border-border/70 bg-card text-muted-foreground hover:text-foreground"
                )}
              >
                {digits(count, language)}×
              </button>
            ))}
          </div>
        </div>

        {/* Full-range cycles */}
        <div>
          <p className="mb-2 text-[12px] font-medium text-muted-foreground">
            {isAr ? "تكرار المقطع كاملًا" : "Repeat full range"}
          </p>
          <div className="grid grid-cols-7 gap-1.5">
            {[...REPEAT_OPTIONS, 0].map((count) => (
              <button
                key={count}
                type="button"
                aria-pressed={rangeRepeat === count}
                onClick={() => setRangeRepeat(count)}
                className={cn(
                  "min-h-10 rounded-lg border text-[12.5px] font-medium tabular-nums transition",
                  rangeRepeat === count
                    ? "border-gold bg-gold-soft/50 text-foreground"
                    : "border-border/70 bg-card text-muted-foreground hover:text-foreground"
                )}
              >
                {count === 0 ? "∞" : `${digits(count, language)}×`}
              </button>
            ))}
          </div>
        </div>

        {/* Pause interval between repeats */}
        <div>
          <p className="mb-2 text-[12px] font-medium text-muted-foreground">
            {isAr ? "وقفة بين التكرار" : "Pause between repeats"}
          </p>
          <div className="grid grid-cols-5 gap-1.5">
            {PAUSE_OPTIONS.map((opt) => (
              <button
                key={opt.ms}
                type="button"
                aria-pressed={pauseMs === opt.ms}
                onClick={() => setPauseMs(opt.ms)}
                className={cn(
                  "min-h-10 rounded-lg border text-[12px] font-medium tabular-nums transition",
                  pauseMs === opt.ms
                    ? "border-gold bg-gold-soft/50 text-foreground"
                    : "border-border/70 bg-card text-muted-foreground hover:text-foreground"
                )}
              >
                {isAr ? opt.ar : opt.en}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="submit"
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-[13.5px] font-medium text-primary-foreground transition active:scale-[0.99]"
          >
            <Repeat className="h-4 w-4" />
            {isAr ? "ابدأ التكرار" : "Start repeat"}
          </button>
          {activeForThisSurah ? (
            <button
              type="button"
              onClick={() => {
                onStop?.();
                onClose?.();
              }}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border px-4 text-[12.5px] font-medium text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {isAr ? "إعادة ضبط" : "Reset"}
            </button>
          ) : null}
        </div>
      </form>
    </BottomSheet>
  );
}
