import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ListMusic,
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  Timer,
  X,
} from "lucide-react";
import { usePlayer } from "@/lib/player";
import { usePrefs } from "@/lib/prefs";
import { rebuildSurahItem } from "@/lib/quran";
import { reciterOptions } from "@/lib/reciters";
import { digits } from "@/lib/format";
import QueuePicker from "@/components/player/QueuePicker";
import LiveWave from "@/components/player/LiveWave";
import PlayerQueue from "@/components/player/PlayerQueue";
import SelectSheet from "@/components/ui/SelectSheet";
import BackButton from "@/components/BackButton";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_site/player")({
  head: () => ({ meta: [{ title: "المشغّل — سكينة" }] }),
  component: PlayerPage,
});

const GRADIENT = "radial-gradient(120% 90% at 20% 0%, #1a5741 0%, #0d3b2c 45%, #04160f 100%)";

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return "0:00";
  const value = Math.max(0, Math.floor(seconds));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
}

function PlayerPage() {
  const player = usePlayer();
  const { prefs, update, t } = usePrefs();

  const reciterChoices = reciterOptions(prefs.language);
  const track = player.track;
  const activeReciter = prefs.playerReciter || prefs.reciter;
  const hasSurahs = player.queue.some((item) => item.kind === "quran");
  const sleepRemaining = player.sleepAt
    ? Math.max(0, Math.ceil((player.sleepAt - Date.now()) / 60000))
    : null;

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
      <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6 py-16 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl border border-border/70 bg-card">
          <ListMusic className="h-6 w-6 text-muted-foreground" strokeWidth={1.4} />
        </div>
        <h1 className="mt-5 font-display text-[24px] font-light">{t("player.nothing")}</h1>
        <p className="mt-2 max-w-xs text-[13px] text-muted-foreground">
          {t("player.nothingHint")}
        </p>
        <div
          className="mt-6 w-full max-w-md rounded-[24px] p-1"
          style={{ background: GRADIENT }}
        >
          <QueuePicker />
        </div>
        <Link
          to="/quran"
          className="mt-6 rounded-full bg-primary px-5 py-2.5 text-[12.5px] text-primary-foreground"
        >
          {t("player.browse")}
        </Link>
      </div>
    );
  }

  return (
    <div
      className="relative min-h-screen overflow-hidden pb-10 text-white"
      style={{ background: GRADIENT }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-24 h-72 w-72 rounded-full blur-3xl"
        style={{ background: "radial-gradient(circle, rgba(201,169,97,0.28), transparent 65%)" }}
      />

      <div className="relative mx-auto flex min-h-screen max-w-xl flex-col px-5 pt-5">
        <div className="flex items-center justify-between">
          <BackButton
            fallback="/quran"
            className="h-11 w-11 border border-white/15 bg-white/5 text-white"
          />
          <p className="text-[11px] uppercase tracking-[0.3em] text-white/75">
            {t("player.nowPlaying")}
          </p>
          <button
            type="button"
            onClick={player.clear}
            aria-label={t("common.close")}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-7 rounded-[26px] border border-white/10 bg-white/[0.04] p-5 backdrop-blur">
          <div className="flex items-center justify-between gap-3">
            <p className="min-w-0 truncate text-[11px] uppercase tracking-[0.24em] text-white/70">
              {track.title}
            </p>
            {track.partsCount > 1 ? (
              <p className="shrink-0 text-[10.5px] tabular-nums text-white/45">
                {digits(track.partIndex + 1, prefs.language)} /{" "}
                {digits(track.partsCount, prefs.language)}
              </p>
            ) : null}
          </div>
          <p dir="rtl" className="mt-4 line-clamp-4 font-quran text-[24px] leading-[1.9]">
            {track.arabic}
          </p>
          {track.translation ? (
            <p className="mt-3 line-clamp-3 text-[12.5px] leading-relaxed text-white/60">
              {track.translation}
            </p>
          ) : null}
        </div>

        <div className="mt-6">
          <LiveWave formatTime={formatTime} />
        </div>

        <div className="mt-4 flex items-center justify-center gap-5">
          <button
            type="button"
            onClick={player.prev}
            aria-label={t("common.prev")}
            className="flex h-11 w-11 items-center justify-center rounded-full text-white/70 transition hover:text-white"
          >
            <SkipBack className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={player.toggle}
            aria-label={player.isPlaying ? t("common.pause") : t("common.play")}
            className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-[#0d3b2c] transition active:scale-95"
          >
            {player.isPlaying ? <Pause className="h-6 w-6" /> : <Play className="ml-0.5 h-6 w-6" />}
          </button>
          <button
            type="button"
            onClick={player.next}
            aria-label={t("common.next")}
            className="flex h-11 w-11 items-center justify-center rounded-full text-white/70 transition hover:text-white"
          >
            <SkipForward className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => player.setLoop(!player.loop)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[11px] transition",
              player.loop
                ? "border-transparent bg-white/90 text-[#0d3b2c]"
                : "border-white/15 text-white/65"
            )}
          >
            <Repeat className="h-3.5 w-3.5" /> {t("common.loop")}
          </button>
          {[0.75, 1, 1.25, 1.5].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => player.setSpeed(value)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-[11px] tabular-nums transition",
                player.speed === value
                  ? "border-transparent bg-white/90 text-[#0d3b2c]"
                  : "border-white/15 text-white/65"
              )}
            >
              {value}×
            </button>
          ))}
        </div>

        <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
          <div className="flex items-center justify-between">
            <p className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] text-white/50">
              <Timer className="h-3.5 w-3.5" /> {t("player.sleepTimer")}
            </p>
            <p className="text-[11px] text-white/80">
              {sleepRemaining ? t("player.minLeft", { n: sleepRemaining }) : t("player.off")}
            </p>
          </div>
          <div className="mt-2.5 flex gap-2">
            {[5, 15, 30, 60].map((minutes) => (
              <button
                key={minutes}
                type="button"
                onClick={() => player.setSleepTimer(minutes)}
                className="flex-1 rounded-xl border border-white/15 py-1.5 text-[11px] text-white/70"
              >
                {minutes}m
              </button>
            ))}
            <button
              type="button"
              onClick={() => player.setSleepTimer(0)}
              className="rounded-xl border border-white/15 px-3 py-1.5 text-[11px] text-white/70"
            >
              {t("player.off")}
            </button>
          </div>
        </div>

        {hasSurahs ? (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5">
            <span className="text-[11px] uppercase tracking-[0.18em] text-white/50">
              {t("common.reciter")}
            </span>
            <div className="w-[62%]">
              <SelectSheet
                value={activeReciter}
                onChange={changeReciter}
                title={t("common.reciter")}
                searchable
                className="border-white/20 bg-white/5 text-white"
                options={reciterChoices}
              />
            </div>
          </div>
        ) : null}

        <div className="mt-4">
          <QueuePicker />
        </div>

        <div className="mt-6 flex-1">
          <PlayerQueue />
        </div>
      </div>
    </div>
  );
}