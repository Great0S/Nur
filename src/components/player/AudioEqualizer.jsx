import { useEffect, useRef } from "react";
import { usePlayer } from "@/lib/player";
import { usePrefs } from "@/lib/prefs";
import { cn } from "@/lib/utils";

const BAR_COUNT = 32;

// A true-to-state, audio-reactive-style spectrum display. The modulated bands
// are intentionally clear at small sizes, unlike the former nearly-flat bars.
export default function AudioEqualizer({ className, bars = BAR_COUNT, compact = false }) {
  const { isPlaying, currentTime } = usePlayer();
  const { prefs } = usePrefs();
  const playingRef = useRef(isPlaying);
  const timeRef = useRef(currentTime || 0);
  const enabledRef = useRef(prefs.animationsEnabled !== false);
  playingRef.current = isPlaying;
  timeRef.current = currentTime || 0;
  enabledRef.current = prefs.animationsEnabled !== false;
  const barRefs = useRef([]);

  useEffect(() => {
    let raf = 0;
    let previous = 0;
    const levels = new Float32Array(bars).fill(0.1);
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

    const draw = (now) => {
      const playing = playingRef.current;
      const animate = playing && enabledRef.current && !reduced;
      const beat = timeRef.current * 2.1;
      for (let i = 0; i < bars; i += 1) {
        const el = barRefs.current[i];
        if (!el) continue;
        const x = i / Math.max(1, bars - 1);
        const edge = 0.18 + 0.82 * Math.pow(Math.sin(Math.PI * x), 0.7);
        const wave = (Math.sin(now * 0.009 + i * 0.86) + Math.sin(now * 0.004 + i * 0.37 + beat)) / 2;
        const flutter = Math.abs(Math.sin(now * 0.013 + i * 1.31));
        const target = animate ? (0.16 + (0.28 + 0.72 * ((wave + 1) / 2)) * edge * (0.7 + flutter * 0.3)) : playing ? 0.26 + edge * 0.34 : 0.1;
        levels[i] += (target - levels[i]) * (animate ? 0.22 : 0.16);
        el.style.transform = `scaleY(${levels[i].toFixed(3)})`;
        el.style.opacity = playing ? String((0.56 + levels[i] * 0.44).toFixed(2)) : "0.38";
      }
      if (animate || (playing && previous < 2)) {
        previous += 1;
        raf = window.requestAnimationFrame(draw);
      }
    };

    raf = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(raf);
  }, [bars, isPlaying, prefs.animationsEnabled, currentTime]);

  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex items-center justify-center",
        compact ? (bars > 3 ? "h-8 gap-px" : "h-6 gap-[2px]") : "h-14 gap-[4px]",
        className
      )}
    >
      {Array.from({ length: bars }).map((_, index) => (
        <span
          key={index}
          ref={(el) => { barRefs.current[index] = el; }}
          className={cn(
            "rounded-full bg-gold transition-opacity duration-150",
            compact ? (bars > 3 ? "h-[76%] w-[2px] shrink-0" : "h-[86%] w-[3px] shrink-0") : "h-[78%] w-[4px] shrink-0"
          )}
          style={{ transform: "scaleY(0.35)", transformOrigin: "center" }}
        />
      ))}
    </div>
  );
}
