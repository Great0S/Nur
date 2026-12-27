import { Link } from "@tanstack/react-router";
import { Pause, Play, X } from "lucide-react";
import { usePlayer } from "@/lib/player";

export default function MiniPlayer() {
  const { track, isPlaying, toggle, clear, progress } = usePlayer();

  if (!track) return null;

  return (
    <div className="fixed inset-x-3 bottom-[74px] z-40 animate-fade-up lg:inset-x-auto lg:bottom-6 lg:right-8 lg:w-[360px]">
      <div className="glass overflow-hidden rounded-2xl border border-border/60 shadow-[0_20px_50px_-24px_rgba(8,40,30,0.55)]">
        <div className="flex items-center gap-3 px-3 py-2.5">
          <Link
            to="/player"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.4">
              <path d="M12 3c-1.8 2.6-4.5 4.3-7.5 4.6 1 5.6 4.2 10.4 7.5 13.4 3.3-3 6.5-7.8 7.5-13.4C16.5 7.3 13.8 5.6 12 3Z" />
            </svg>
          </Link>
          <Link to="/player" className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium leading-tight">{track.title}</p>
            <p className="truncate text-[11px] text-muted-foreground">{track.subtitle}</p>
          </Link>
          <button
            type="button"
            onClick={toggle}
            aria-label={isPlaying ? "Pause" : "Play"}
            className="relative flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-foreground transition active:scale-95 after:absolute after:-inset-[6px] after:content-['']"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={clear}
            aria-label="Close player"
            className="relative flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition hover:text-foreground after:absolute after:-inset-[6px] after:content-['']"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="h-[2px] w-full bg-border/60">
          <div
            className="h-full bg-gold transition-[width] duration-500 ease-linear"
            style={{ width: `${Math.min(100, Math.max(0, progress * 100))}%` }}
          />
        </div>
      </div>
    </div>
  );
}