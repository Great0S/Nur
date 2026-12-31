import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  Gauge,
  ListMusic,
  Pause,
  Play,
  Plus,
  Repeat,
  SkipBack,
  SkipForward,
  Timer,
  Volume2,
} from "lucide-react";
import { usePlayer } from "@/lib/player";
import { usePrefs } from "@/lib/prefs";
import { reciterLabel, resolveRebuildSurahItem } from "@/lib/quran";
import { isHafsCompatible, resolveReciter } from "@/lib/reciters";
import { digits } from "@/lib/format";
import QueuePicker from "@/components/player/QueuePicker";
import LiveWave from "@/components/player/LiveWave";
import AudioEqualizer from "@/components/player/AudioEqualizer";
import PlayerQueue from "@/components/player/PlayerQueue";
import ReciterSelectSheet from "@/components/quran/ReciterSelectSheet";
import BottomSheet from "@/components/ui/BottomSheet";
import BackButton from "@/components/BackButton";
import {
  CornerFiligree,
  DiamondDivider,
  KhatamLattice,
  RecitationMandala,
} from "@/components/ui/IslamicPatterns";
import { hapticTick } from "@/lib/nativeBridge";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_site/player")({
  head: () => ({ meta: [{ title: "Audio Player — Sakina by Nurway" }] }),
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
  const isAr = prefs.language !== "en";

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

  const track = player.track;
  const activeReciter = prefs.playerReciter || prefs.reciter;
  const activeReciterEntry = resolveReciter(activeReciter);
  const hasSurahs = player.queue.some((item) => item.kind === "quran");
  const isNonHafs =
    track?.kind === "quran" &&
    ((player.item?.ayahSystem && player.item.ayahSystem !== "hafs-6236") ||
      !isHafsCompatible(activeReciterEntry));

  const changeReciter = async (reciter) => {
    update({ playerReciter: reciter });
    const nextItems = await Promise.all(
      player.queue.map((item) =>
        item.kind === "quran"
          ? resolveRebuildSurahItem(item, reciter, prefs.downloadQuality, prefs.language)
          : item
      )
    );
    player.replaceQueue(nextItems);
  };

  if (!track) {
    return (
      <div
        className="relative min-h-[100dvh] bg-background text-foreground"
        style={{
          paddingTop: "calc(1rem + env(safe-area-inset-top))",
          paddingBottom: "calc(2.5rem + env(safe-area-inset-bottom))",
        }}
      >
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-10">
          <header className="flex items-center justify-between gap-3 border-b border-border/70 pb-3">
            <BackButton fallback="/quran" label={isAr ? "رجوع" : "Back"} />
            <p className="text-[13px] font-medium text-muted-foreground">{t("player.title")}</p>
            <Link
              to="/offline"
              className="inline-flex min-h-[44px] items-center whitespace-nowrap text-[12.5px] font-medium text-primary underline-offset-4 hover:underline"
            >
              {isAr ? "المكتبة الصوتية" : "Offline audio"}
            </Link>
          </header>

          {/* Full-canvas 2-column listening sanctuary idle state */}
          <div className="mt-8 grid items-center gap-10 lg:mt-12 lg:grid-cols-12 lg:gap-12">
            <section className="relative flex flex-col items-center justify-center overflow-hidden rounded-[22px] border border-gold/30 bg-card px-6 py-12 text-center lg:col-span-6 lg:min-h-[460px]">
              <KhatamLattice className="absolute inset-0 text-gold/[0.06]" />
              <CornerFiligree className="absolute start-3.5 top-3.5" />
              <CornerFiligree className="absolute end-3.5 top-3.5 -scale-x-100" />
              <CornerFiligree className="absolute bottom-3.5 start-3.5 -scale-y-100" />
              <CornerFiligree className="absolute bottom-3.5 end-3.5 scale-[-1]" />

              <div className="relative flex flex-col items-center">
                <RecitationMandala className="h-[200px] w-[200px] sm:h-[228px] sm:w-[228px]" />
                <h1 className="mt-5 font-display text-[28px] font-normal leading-tight text-foreground sm:text-[32px]">
                  {t("player.nothing")}
                </h1>
                <p className="mt-2 max-w-sm text-[13.5px] leading-relaxed text-muted-foreground">
                  {t("player.nothingHint")}
                </p>
                <DiamondDivider className="my-5 w-40" />
                <Link
                  to="/quran"
                  className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-full bg-primary px-6 text-[13px] font-medium text-primary-foreground transition hover:bg-primary/90 active:scale-[0.98]"
                >
                  {t("player.browse")}
                </Link>
              </div>
            </section>

            <section className="lg:col-span-6">
              <div className="border-b border-border/80 pb-3">
                <h2 className="font-display text-[22px] font-normal text-foreground">
                  {isAr ? "ابدأ بقراءة مختارة" : "Begin a quiet listening session"}
                </h2>
                <p className="mt-1 text-[13px] text-muted-foreground">
                  {isAr
                    ? "اختر سورة أو ذكرًا لإضافته إلى قائمة التلاوة فورًا."
                    : "Choose a surah or remembrance to start your queue immediately."}
                </p>
              </div>
              <div className="mt-5">
                <QueuePicker />
              </div>
            </section>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative min-h-[100dvh] overflow-x-hidden bg-background text-foreground"
      style={{
        paddingTop: "calc(0.75rem + env(safe-area-inset-top))",
        paddingBottom: "calc(2rem + env(safe-area-inset-bottom))",
      }}
    >
      <div className="relative mx-auto flex min-h-[calc(100dvh-2.25rem)] w-full max-w-6xl flex-col px-4 sm:px-6 lg:px-10">
        {/* Top chrome */}
        <header className="flex items-center justify-between gap-2 border-b border-border/60 pb-3">
          <Link
            to="/quran"
            aria-label={isAr ? "تصغير المشغّل" : "Minimize player"}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-border/70 bg-card text-foreground transition hover:bg-secondary active:scale-95"
          >
            <ChevronDown className="h-5 w-5" strokeWidth={1.7} />
          </Link>

          <div className="min-w-0 flex-1 text-center">
            <p className="truncate text-[12px] text-muted-foreground">{t("player.nowPlaying")}</p>
            <p className="truncate text-[13.5px] font-medium text-foreground">
              {track.kind === "quran"
                ? reciterLabel(activeReciter, prefs.language)
                : track.subtitle}
            </p>
            {track.kind === "quran" ? (
              <p className="truncate text-[11px] text-muted-foreground">
                {[
                  player.item?.riwayahLabel?.[isAr ? "ar" : "en"] ||
                    activeReciterEntry?.riwayahLabel?.[isAr ? "ar" : "en"],
                  player.item?.attribution || activeReciterEntry?.attribution,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5">
            <Link
              to="/settings"
              aria-label={isAr ? "إعدادات المشغّل" : "Player settings"}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-border/70 bg-card text-foreground transition hover:bg-secondary active:scale-95"
            >
              <Gauge className="h-4 w-4" strokeWidth={1.7} />
            </Link>
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              aria-label={t("player.addToQueue")}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-border/70 bg-card text-foreground transition hover:bg-secondary active:scale-95"
            >
              <Plus className="h-5 w-5" strokeWidth={1.7} />
            </button>
            <button
              type="button"
              onClick={() => setQueueOpen(true)}
              aria-label={t("player.queue")}
              className="relative flex h-11 w-11 items-center justify-center rounded-full border border-border/70 bg-card text-foreground transition hover:bg-secondary active:scale-95 lg:hidden"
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

        {/* Main responsive listening studio grid */}
        <div className="mt-6 grid flex-1 items-start gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Primary Listening Stage */}
          <div className="flex w-full flex-col lg:col-span-7">
            {/* Illuminated emerald manuscript listening cover */}
            <div className="player-cover relative flex min-h-[260px] flex-col justify-between overflow-hidden rounded-[22px] border border-gold/30 p-5 text-white shadow-[0_24px_56px_-36px_hsl(var(--primary)/0.6)] sm:min-h-[310px] sm:p-8">
              <KhatamLattice className="absolute inset-0 text-white/[0.08]" />
              <CornerFiligree className="absolute start-3 top-3 text-white/40" />
              <CornerFiligree className="absolute end-3 top-3 -scale-x-100 text-white/40" />
              <CornerFiligree className="absolute bottom-3 start-3 -scale-y-100 text-white/40" />
              <CornerFiligree className="absolute bottom-3 end-3 scale-[-1] text-white/40" />

              <div className="relative z-10 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[12px] font-medium text-white/75">
                    {isAr ? "ورد التلاوة" : "Recitation"}
                  </p>
                  <p className="mt-1 truncate font-display text-[22px] font-normal text-white">
                    {track.title}
                  </p>
                </div>
                {track.partsCount > 1 ? (
                  <span className="shrink-0 text-[12.5px] font-medium tabular-nums text-white/85">
                    {digits(track.partIndex + 1, prefs.language)} /{" "}
                    {digits(track.partsCount, prefs.language)}
                  </span>
                ) : null}
              </div>

              <div className="relative z-10 my-7 flex flex-1 flex-col justify-center">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={track.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <div className="mx-auto mb-5 flex h-7 w-[112px] items-center justify-center rounded-full bg-white/[0.08]">
                      <AudioEqualizer bars={16} compact className="w-[88px]" />
                    </div>
                    <p
                      dir="rtl"
                      className="select-text text-center font-quran text-[clamp(26px,5.6vw,40px)] leading-[1.9] text-white"
                    >
                      {player.activeTiming?.ayah === track.ayah &&
                      player.activeTiming?.wordIndex > 0 &&
                      track.arabic
                        ? track.arabic
                            .trim()
                            .split(/\s+/)
                            .map((word, idx) => {
                              const activeWord = idx + 1 === player.activeTiming.wordIndex;
                              return (
                                <span
                                  key={`${track.id}-w-${idx}`}
                                  className={cn(
                                    "inline-block rounded px-0.5 transition-colors duration-150",
                                    activeWord ? "bg-white/20 text-[#f5df9c]" : ""
                                  )}
                                >
                                  {word}{" "}
                                </span>
                              );
                            })
                        : track.arabic}
                    </p>
                    {isNonHafs ? (
                      <p className="mx-auto mt-2 inline-flex rounded-full border border-white/20 bg-white/10 px-3 py-0.5 text-[11px] text-white/85">
                        {isAr
                          ? "تلاوة برواية غير حفص — نص العرض مطابق لمصحف حفص"
                          : "Non-Hafs recitation — displayed text follows Hafs numbering"}
                      </p>
                    ) : null}
                    {track.translation ? (
                      <p className="mx-auto mt-4 max-w-[54ch] select-text text-center font-display text-[15px] leading-[1.7] text-white/75">
                        {track.translation}
                      </p>
                    ) : null}
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pt-2">
                {hasSurahs ? (
                  <div className="min-w-0 flex-1 max-w-[260px]">
                    <ReciterSelectSheet
                      value={activeReciter}
                      onChange={changeReciter}
                      title={t("common.reciter")}
                      className="min-h-[42px] rounded-full border-white/20 bg-white/10 px-3.5 text-[12.5px] text-white"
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
                    className="inline-flex min-h-[42px] shrink-0 items-center whitespace-nowrap rounded-full border border-white/20 bg-white/10 px-4 text-[12.5px] font-medium text-white transition hover:bg-white/20 active:scale-95"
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

            {/* Recitation volume */}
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
              <span className="w-10 text-end text-[11.5px] tabular-nums text-muted-foreground">
                {Math.round(player.volume * 100)}%
              </span>
            </div>
            {player.audioError ? (
              <p role="status" className="mt-2 text-center text-[12.5px] text-destructive">
                {isAr ? "تعذّر تحميل الصوت. تحقق من الاتصال." : player.audioError}
              </p>
            ) : null}

            {/* Hero Transport Controls */}
            <div className="mt-5 flex items-center justify-center gap-7">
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

            {/* Quiet hairline-divided utility strip */}
            <div className="mt-7 grid grid-cols-3 divide-x divide-border/70 border-y border-border/70 rtl:divide-x-reverse">
              <button
                type="button"
                aria-pressed={player.loop}
                onClick={() => {
                  hapticTick("light");
                  player.setLoop(!player.loop);
                }}
                className={cn(
                  "flex min-h-[50px] items-center justify-center gap-2 whitespace-nowrap px-3 text-[12.5px] font-medium transition",
                  player.loop ? "text-gold-ink" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Repeat className="h-4 w-4 shrink-0" strokeWidth={player.loop ? 2 : 1.6} />
                <span>{t("common.loop")}</span>
              </button>

              <button
                type="button"
                onClick={() => setSpeedOpen(true)}
                className={cn(
                  "flex min-h-[50px] items-center justify-center gap-2 whitespace-nowrap px-3 text-[12.5px] font-medium tabular-nums transition",
                  player.speed !== 1 ? "text-gold-ink" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Gauge className="h-4 w-4 shrink-0" strokeWidth={1.6} />
                <span>{digits(player.speed, prefs.language)}×</span>
              </button>

              <button
                type="button"
                onClick={() => setSleepOpen(true)}
                className={cn(
                  "flex min-h-[50px] items-center justify-center gap-2 whitespace-nowrap px-3 text-[12.5px] font-medium tabular-nums transition",
                  sleepRemaining ? "text-gold-ink" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Timer className="h-4 w-4 shrink-0" strokeWidth={1.6} />
                <span>
                  {sleepRemaining
                    ? `${digits(sleepRemaining, prefs.language)}${isAr ? " د" : "m"}`
                    : isAr
                      ? "مؤقّت"
                      : "Timer"}
                </span>
              </button>
            </div>
          </div>

          {/* Desktop Queue & Quick Add Rail */}
          <aside className="hidden space-y-6 lg:col-span-5 lg:block lg:border-s lg:border-border/70 lg:ps-8">
            <div className="max-h-[420px] overflow-y-auto overscroll-contain pb-2">
              <PlayerQueue />
            </div>
            <div className="border-t border-border/70 pt-5">
              <QueuePicker />
            </div>
          </aside>
        </div>
      </div>

      {/* Mobile Bottom Sheets */}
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
                  "flex min-h-[52px] items-center justify-center rounded-xl border text-[14px] font-medium tabular-nums transition active:scale-95",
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
                    "flex min-h-[50px] items-center justify-center rounded-xl border text-[14px] font-medium tabular-nums transition active:scale-95",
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
            className="flex min-h-[48px] w-full items-center justify-center rounded-xl border border-border/70 bg-background text-[13px] font-medium text-muted-foreground transition hover:text-foreground active:scale-[0.98]"
          >
            {t("player.off")}
          </button>
        </div>
      </BottomSheet>
    </div>
  );
}
