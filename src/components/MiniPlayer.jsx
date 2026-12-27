import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { Pause, Play, SkipForward, X } from "lucide-react";
import { toast } from "sonner";
import { usePlayer } from "@/lib/player";
import { usePrefs } from "@/lib/prefs";
import { hapticTick } from "@/lib/nativeBridge";
import AudioEqualizer from "@/components/player/AudioEqualizer";

export default function MiniPlayer() {
  const player = usePlayer();
  const { prefs } = usePrefs();
  const { track, isPlaying, toggle, next, clear, progress } = player;
  const isAr = prefs.language === "ar";

  const onClear = () => {
    const snapshot = {
      queue: player.queue,
      index: player.index,
      partIndex: player.partIndex,
      loop: player.loop,
      speed: player.speed,
    };
    clear();
    toast(isAr ? "تم مسح قائمة التشغيل" : "Queue cleared", {
      action: {
        label: isAr ? "تراجع" : "Undo",
        onClick: () => {
          player.replaceQueue(snapshot.queue);
          player.jumpTo(snapshot.index, snapshot.partIndex);
          player.setLoop(snapshot.loop);
          player.setSpeed(snapshot.speed);
        },
      },
    });
  };

  return (
    <AnimatePresence>
      {track ? (
        <motion.div
          key="mini-player"
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 18, scale: 0.98 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-x-3 z-40 transition-[bottom] duration-200 lg:inset-x-auto lg:bottom-6 lg:end-8 lg:w-[390px]"
          style={{ bottom: "var(--bottom-nav-offset, calc(72px + env(safe-area-inset-bottom)))" }}
        >
          <div className="glass overflow-hidden rounded-[22px] border border-border/70 shadow-[0_18px_48px_-22px_rgba(8,40,30,0.5)]">
            <div className="flex items-center gap-2.5 px-3 py-2.5">
              <Link
                to="/player"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm active:scale-95"
              >
                {isPlaying ? (
                  <AudioEqualizer bars={3} compact className="w-5" />
                ) : (
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M12 3c-1.8 2.6-4.5 4.3-7.5 4.6 1 5.6 4.2 10.4 7.5 13.4 3.3-3 6.5-7.8 7.5-13.4C16.5 7.3 13.8 5.6 12 3Z" />
                  </svg>
                )}
              </Link>

              <Link to="/player" className="min-w-0 flex-1 py-0.5">
                <p className="truncate text-[13.5px] font-medium leading-tight text-foreground">
                  {track.title}
                </p>
                <p className="mt-0.5 truncate text-[11.5px] text-muted-foreground">
                  {track.subtitle}
                </p>
              </Link>

              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => {
                    hapticTick("light");
                    toggle();
                  }}
                  aria-label={isPlaying ? (isAr ? "إيقاف مؤقت" : "Pause") : (isAr ? "تشغيل" : "Play")}
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-secondary text-foreground transition active:scale-95"
                >
                  {isPlaying ? (
                    <Pause className="h-[18px] w-[18px]" strokeWidth={1.8} />
                  ) : (
                    <Play className="h-[18px] w-[18px] translate-x-[0.5px]" strokeWidth={1.8} />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    hapticTick("light");
                    next();
                  }}
                  aria-label={isAr ? "التالي" : "Next"}
                  className="flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground transition hover:text-foreground active:scale-95"
                >
                  <SkipForward className="h-4 w-4 rtl:rotate-180" strokeWidth={1.8} />
                </button>
                <button
                  type="button"
                  onClick={onClear}
                  aria-label={isAr ? "مسح القائمة" : "Clear queue"}
                  className="flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground transition hover:text-foreground active:scale-95"
                >
                  <X className="h-4 w-4" strokeWidth={1.8} />
                </button>
              </div>
            </div>

            <div className="h-[2.5px] w-full bg-border/50">
              <div
                className="h-full w-full bg-gold transition-transform duration-150"
                style={{
                  transform: `scaleX(${Math.min(1, Math.max(0, progress || 0))})`,
                  transformOrigin: isAr ? "right" : "left",
                }}
              />
            </div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
