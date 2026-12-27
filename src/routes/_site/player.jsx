import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  Gauge,
  Volume2,
  ListMusic,
  Pause,
  Play,
  Plus,
  Repeat,
  SkipBack,
  SkipForward,
  Timer,
} from "lucide-react";
import { usePlayer } from "@/lib/player";
import { usePrefs } from "@/lib/prefs";
import { rebuildSurahItem } from "@/lib/quran";
import { reciterLabel } from "@/lib/quran";
import { reciterOptions } from "@/lib/reciters";
import { digits } from "@/lib/format";
import QueuePicker from "@/components/player/QueuePicker";
import LiveWave from "@/components/player/LiveWave";
import AudioEqualizer from "@/components/player/AudioEqualizer";
import PlayerQueue from "@/components/player/PlayerQueue";
import SelectSheet from "@/components/ui/SelectSheet";
import BottomSheet from "@/components/ui/BottomSheet";
import BackButton from "@/components/BackButton";
import { hapticTick } from "@/lib/nativeBridge";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_site/player")({
  head: () => ({ meta: [{ title: "المشغّل — سكينة" }] }),
  component: PlayerPage,
});

const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75];
const SLEEP_PRESETS = [5, 15, 30, 60];

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return "0:00";
  const value = Math.max(0, Math.floor(seconds));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
}

function PlayerPage() {
  const player = usePlayer();
  const { prefs, update, t } = usePrefs();
  const isAr = prefs.language === "ar";

  const [queueOpen, setQueueOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [sleepOpen, setSleepOpen] = useState(false);
  const [speedOpen, setSpeedOpen] = useState(false);
  const [sleepTick, setSleepTick] = useState(0);

  useEffect(() => {
    if (!player.sleepAt) return undefined;
    const id = window.setInterval(() => setSleepTick((n) => n + 1), 15000);
    return () => window.clearInterval(id);
  }, [player.sleepAt]);

  const sleepRemaining =
    player.sleepAt && sleepTick >= 0
      ? Math.max(0, Math.ceil((player.sleepAt - Date.now()) / 60000))
      : null;

  const reciterChoices = reciterOptions(prefs.language);
  const track = player.track;
  const activeReciter = prefs.playerReciter || prefs.reciter;
  const hasSurahs = player.queue.some((item) => item.kind === "quran");

  const changeReciter = (reciter) => {
    update({ playerReciter: reciter });
    player.replaceQueue(
      player.queue.map((item) =>
        item.kind === "quran"
          ? rebuildSurahItem(item, reciter, prefs.downloadQuality, prefs.language)
          : item
      )
    );
  };

  if (!track) {
    return (
      <div
        className="relative flex min-h-[100dvh] flex-col bg-background text-foreground"
        style={{
          paddingTop: "calc(1rem + env(safe-area-inset-top))",
          paddingBottom: "calc(2rem + env(safe-area-inset-bottom))",
        }}
      >
        <div className="mx-auto flex w-full max-w-lg items-center justify-between px-4">
          <BackButton fallback="/quran" label={isAr ? "رجوع" : "Back"} />
          <p className="text-[13px] font-medium text-muted-foreground">{t("player.title")}</p>
          <span className="h-11 w-11" aria-hidden="true" />
        </div>

        <div className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-5 py-8 text-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-[28px] border border-gold/30 bg-gold-soft/30 text-gold shadow-[0_18px_40px_-24px_hsl(var(--gold)/0.55)]">
            <ListMusic className="h-8 w-8" strokeWidth={1.5} />
          </div>
          <h1 className="mt-6 font-display text-[28px] font-light tracking-tight">
            {t("player.nothing")}
          </h1>
          <p className="mt-2 max-w-xs text-[13.5px] leading-relaxed text-muted-foreground">
            {t("player.nothingHint")}
          </p>

          <div className="mt-7 w-full text-start">
            <QueuePicker />
          </div>

          <Link
            to="/quran"
            className="mt-5 inline-flex min-h-[44px] items-center rounded-full px-5 text-[13px] font-medium text-primary underline-offset-4 hover:underline"
          >
            {t("player.browse")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative min-h-[100dvh] overflow-x-hidden bg-background text-foreground"
      style={{
        paddingTop: "calc(0.75rem + env(safe-area-inset-top))",
        paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom))",
      }}
    >
      {/* Subtle atmospheric emerald + gold halo adapting cleanly to Light, Dark & AMOLED */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div
          className="absolute -top-32 start-1/2 h-[380px] w-[520px] -translate-x-1/2 rounded-full opacity-40 blur-3xl rtl:translate-x-1/2"
          style={{
            background:
              "radial-gradient(circle, hsl(var(--primary) / 0.22) 0%, hsl(var(--gold) / 0.14) 55%, transparent 75%)",
          }}
        />
      </div>

      <div className="relative mx-auto flex min-h-[calc(100dvh-2.25rem)] w-full max-w-6xl flex-col px-4 sm:px-6 lg:px-10">
        {/* Top chrome */}
        <header className="flex items-center justify-between gap-2">
          <Link
            to="/quran"
            aria-label={isAr ? "تصغير المشغّل" : "Minimize player"}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-border/70 bg-card/80 text-foreground backdrop-blur transition hover:bg-secondary active:scale-95"
          >
            <ChevronDown className="h-5 w-5" strokeWidth={1.7} />
          </Link>

          <div className="min-w-0 flex-1 text-center">
            <p className="truncate text-[12px] font-medium text-muted-foreground">
              {t("player.nowPlaying")}
            </p>
            <p className="truncate text-[13.5px] font-medium text-foreground">
              {track.kind === "quran"
                ? reciterLabel(activeReciter, prefs.language)
                : track.subtitle}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <Link
              to="/settings"
              aria-label={isAr ? "إعدادات المشغّل" : "Player settings"}
              className="flex h-11 w-11 items-center justify-center rounded-full border-border/70 bg-card/80 text-foreground backdrop-blur transition hover:bg-secondary active:scale-95"
            >
              <Gauge className="h-4 w-4" strokeWidth={1.7} />
            </Link>
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              aria-label={t("player.addToQueue")}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-border/70 bg-card/80 text-foreground backdrop-blur transition hover:bg-secondary active:scale-95"
            >
              <Plus className="h-5 w-5" strokeWidth={1.7} />
            </button>
            <button
              type="button"
              onClick={() => setQueueOpen(true)}
              aria-label={t("player.queue")}
              className="relative flex h-11 w-11 items-center justify-center rounded-full border border-border/70 bg-card/80 text-foreground backdrop-blur transition hover:bg-secondary active:scale-95 lg:hidden"
            >
              <ListMusic className="h-[18px] w-[18px]" strokeWidth={1.7} />
              {player.queue.length > 0 ? (
                <span className="absolute end-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-gold px-1 text-[10px] font-medium tabular-nums text-gold-foreground">
                  {digits(player.queue.length, prefs.language)}
                </span>
              ) : null}
            </button>
          </div>
        </header>

        {/* Main responsive studio grid */}
        <div className="mt-5 grid flex-1 items-center gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:items-start lg:pt-4">
          {/* Primary Listening Stage */}
          <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-between">
            {/* Listening cover stage: an intentional ritual-like cover instead of a generic card */}
            <div className="player-cover relative flex min-h-[280px] flex-col justify-between overflow-hidden rounded-[30px] p-5 text-white shadow-[0_32px_80px_-42px_hsl(var(--primary)/0.7)] sm:min-h-[330px] sm:p-8">
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.16]">
                <svg viewBox="0 0 160 160" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
                  <path d="M80 2 98 25 127 18 134 47 158 64 143 89 151 118 121 126 103 151 80 135 57 151 39 126 9 118 17 89 2 64 26 47 33 18 62 25Z" fill="none" stroke="currentColor" strokeWidth=".7" />
                  <path d="M80 18 94 39 119 34 125 58 145 72 132 94 139 119 113 125 98 145 80 131 62 145 47 125 21 119 28 94 15 72 35 58 41 34 66 39Z" fill="none" stroke="currentColor" strokeWidth=".6" />
                  <circle cx="80" cy="80" r="36" fill="none" stroke="currentColor" strokeWidth=".7" />
                  <circle cx="80" cy="80" r="25" fill="none" stroke="currentColor" strokeWidth=".7" />
                </svg>
              </div>
              <div aria-hidden="true" className="pointer-events-none absolute -end-20 -top-24 h-64 w-64 rounded-full border-white/10 shadow-[0_0_0_24px_rgba(255,255,255,0.025),0_0_0_48px_rgba(255,255,255,0.02)]" />
              <div className="pointer-events-none absolute inset-x-10 top-0 z-10 h-px bg-gradient-to-r from-transparent via-white/45 to-transparent" />

              <div className="relative z-10 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/60">{isAr ? "ورد التلاوة" : "RECITATION"}</p>
                  <p className="mt-1 truncate font-display text-[19px] font-medium text-white">
                    {track.title}
                  </p>
                </div>
                {track.partsCount > 1 ? (
                  <span className="shrink-0 rounded-full border border-gold/30 bg-gold-soft/40 px-3 py-1 text-[12px] font-medium tabular-nums text-foreground">
                    {digits(track.partIndex + 1, prefs.language)} /{" "}
                    {digits(track.partsCount, prefs.language)}
                  </span>
                ) : null}
              </div>

              <div className="my-6 flex-1 flex flex-col justify-center">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={track.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <div className="mx-auto mb-5 flex h-[72px] w-[72px] items-center justify-center rounded-[24px] border-white/20 bg-white/[0.08] shadow-[inset_0_0_28px_rgba(255,255,255,0.06)]">
                      <AudioEqualizer bars={16} compact className="w-12" />
                    </div>
                    <p
                      dir="rtl"
                      className="select-text text-center font-quran text-[clamp(25px,6.2vw,38px)] leading-[1.85] text-white"
                    >
                      {track.arabic}
                    </p>
                    {track.translation ? (
                      <p className="mx-auto mt-4 max-w-[52ch] select-text text-center text-[13.5px] leading-[1.75] text-white/65">
                        {track.translation}
                      </p>
                    ) : null}
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="relative z-10 flex items-center justify-between gap-3 pt-2">
                {hasSurahs ? (
                  <div className="min-w-0 flex-1 max-w-[260px]">
                    <SelectSheet
                      value={activeReciter}
                      onChange={changeReciter}
                      title={t("common.reciter")}
                      searchable
                      className="min-h-[42px] rounded-full border-white/15 bg-white/10 px-3.5 text-[12.5px] text-white"
                      options={reciterChoices}
                    />
                  </div>
                ) : (
                  <span />
                )}

                {track.surahId ? (
                  <Link
                    to="/quran/$surahId"
                    params={{ surahId: String(track.surahId) }}
                    search={{ ayah: track.ayah }}
                    className="inline-flex min-h-[42px] shrink-0 items-center rounded-full border border-border/70 bg-secondary/60 px-4 text-[12px] font-medium text-foreground transition hover:bg-secondary active:scale-95"
                  >
                    {isAr ? "افتح في المصحف" : "Open in Reader"}
                  </Link>
                ) : null}
              </div>
            </div>

            {/* Waveform Scrubber */}
            <div className="mt-7 px-1">
              <LiveWave formatTime={formatTime} />
            </div>

            {/* Recitation volume: independent of OS device volume */}
            <div className="mt-5 flex items-center gap-3 px-1">
              <Volume2 className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.7} />
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={player.volume}
                onChange={(event) => player.setVolume(event.target.value)}
                aria-label={isAr ? "مستوى صوت التلاوة" : "Recitation volume"}
                className="h-1 w-full cursor-pointer appearance-none rounded-full bg-border accent-[hsl(var(--primary))]"
              />
              <span className="w-9 text-end text-[11px] tabular-nums text-muted-foreground">{Math.round(player.volume * 100)}%</span>
            </div>
            {player.audioError ? (
              <p role="status" className="mt-2 text-center text-[12px] text-destructive">{isAr ? "تعذّر تحميل الصوت. تحقق من الاتصال." : player.audioError}</p>
            ) : null}

            {/* Hero Transport Controls */}
            <div className="mt-4 flex items-center justify-center gap-6">
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => {
                  hapticTick("light");
                  player.prev();
                }}
                aria-label={t("common.prev")}
                className="flex h-12 w-12 items-center justify-center rounded-full text-foreground/80 transition hover:bg-secondary hover:text-foreground"
              >
                <SkipBack className="h-6 w-6 rtl:rotate-180" strokeWidth={1.7} />
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                transition={{ type: "spring", stiffness: 500, damping: 24 }}
                onClick={() => {
                  hapticTick("light");
                  player.toggle();
                }}
                aria-label={player.isPlaying ? t("common.pause") : t("common.play")}
                className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_14px_34px_-12px_hsl(var(--primary)/0.65)]"
              >
                {player.isPlaying ? (
                  <Pause className="h-7 w-7" strokeWidth={1.8} />
                ) : (
                  <Play className="h-7 w-7 translate-x-[1.5px]" strokeWidth={1.8} />
                )}
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => {
                  hapticTick("light");
                  player.next();
                }}
                aria-label={t("common.next")}
                className="flex h-12 w-12 items-center justify-center rounded-full text-foreground/80 transition hover:bg-secondary hover:text-foreground"
              >
                <SkipForward className="h-6 w-6 rtl:rotate-180" strokeWidth={1.7} />
              </motion.button>
            </div>

            {/* Clean Bottom Utility Dock */}
            <div className="mt-6 grid grid-cols-3 gap-2.5">
              <button
                type="button"
                aria-pressed={player.loop}
                onClick={() => {
                  hapticTick("light");
                  player.setLoop(!player.loop);
                }}
                className={cn(
                  "flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border px-3 text-[12.5px] font-medium transition active:scale-[0.97]",
                  player.loop
                    ? "border-gold/50 bg-gold-soft/45 text-foreground"
                    : "border-border/70 bg-card/70 text-muted-foreground hover:text-foreground"
                )}
              >
                <Repeat className="h-4 w-4 shrink-0" strokeWidth={player.loop ? 2 : 1.6} />
                <span className="truncate">{t("common.loop")}</span>
              </button>

              <button
                type="button"
                onClick={() => setSpeedOpen(true)}
                className={cn(
                  "flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border px-3 text-[12.5px] font-medium tabular-nums transition active:scale-[0.97]",
                  player.speed !== 1
                    ? "border-gold/50 bg-gold-soft/45 text-foreground"
                    : "border-border/70 bg-card/70 text-muted-foreground hover:text-foreground"
                )}
              >
                <Gauge className="h-4 w-4 shrink-0" strokeWidth={1.6} />
                <span>{digits(player.speed, prefs.language)}×</span>
              </button>

              <button
                type="button"
                onClick={() => setSleepOpen(true)}
                className={cn(
                  "flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border px-3 text-[12.5px] font-medium tabular-nums transition active:scale-[0.97]",
                  sleepRemaining
                    ? "border-gold/50 bg-gold-soft/45 text-foreground"
                    : "border-border/70 bg-card/70 text-muted-foreground hover:text-foreground"
                )}
              >
                <Timer className="h-4 w-4 shrink-0" strokeWidth={1.6} />
                <span className="truncate">
                  {sleepRemaining
                    ? `${digits(sleepRemaining, prefs.language)}${isAr ? " د" : "m"}`
                    : isAr
                      ? "مؤقّت"
                      : "Timer"}
                </span>
              </button>
            </div>
          </div>

          {/* Desktop / Large Tablet Side Panel */}
          <aside className="hidden space-y-5 lg:block">
            <div className="card-soft max-h-[420px] overflow-y-auto overscroll-contain p-5">
              <PlayerQueue />
            </div>
            <QueuePicker />
          </aside>
        </div>
      </div>

      {/* Mobile Vaul Bottom Sheets */}
      <BottomSheet
        open={queueOpen}
        onClose={() => setQueueOpen(false)}
        title={t("player.queue")}
      >
        <PlayerQueue onSelect={() => setQueueOpen(false)} />
      </BottomSheet>

      <BottomSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={t("player.addToQueue")}
      >
        <QueuePicker compact onDone={() => setAddOpen(false)} />
      </BottomSheet>

      <BottomSheet
        open={speedOpen}
        onClose={() => setSpeedOpen(false)}
        title={isAr ? "سرعة التلاوة" : "Playback speed"}
      >
        <div className="grid grid-cols-5 gap-2 pb-2">
          {SPEEDS.map((value) => {
            const active = player.speed === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  player.setSpeed(value);
                  setSpeedOpen(false);
                }}
                className={cn(
                  "flex min-h-[52px] items-center justify-center rounded-2xl border text-[14px] font-medium tabular-nums transition active:scale-95",
                  active
                    ? "border-gold/60 bg-primary text-primary-foreground"
                    : "border-border/70 bg-secondary/50 text-foreground"
                )}
              >
                {digits(value, prefs.language)}×
              </button>
            );
          })}
        </div>
      </BottomSheet>

      <BottomSheet
        open={sleepOpen}
        onClose={() => setSleepOpen(false)}
        title={t("player.sleepTimer")}
      >
        <div className="space-y-2.5 pb-2">
          {sleepRemaining ? (
            <p className="text-center text-[13px] text-muted-foreground">
              {t("player.minLeft", { n: digits(sleepRemaining, prefs.language) })}
            </p>
          ) : null}
          <div className="grid grid-cols-2 gap-2.5">
            {SLEEP_PRESETS.map((minutes) => {
              const active = sleepRemaining != null && Math.abs(sleepRemaining - minutes) <= 1;
              return (
                <button
                  key={minutes}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    player.setSleepTimer(minutes);
                    setSleepOpen(false);
                  }}
                  className={cn(
                    "flex min-h-[50px] items-center justify-center rounded-2xl border text-[14px] font-medium tabular-nums transition active:scale-95",
                    active
                      ? "border-gold/60 bg-primary text-primary-foreground"
                      : "border-border/70 bg-secondary/50 text-foreground"
                  )}
                >
                  {digits(minutes, prefs.language)} {isAr ? "دقيقة" : "min"}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => {
              player.setSleepTimer(0);
              setSleepOpen(false);
            }}
            className="flex min-h-[48px] w-full items-center justify-center rounded-2xl border border-border/70 bg-background text-[13px] font-medium text-muted-foreground transition hover:text-foreground active:scale-[0.98]"
          >
            {t("player.off")}
          </button>
        </div>
      </BottomSheet>
    </div>
  );
}
