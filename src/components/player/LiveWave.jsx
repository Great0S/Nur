import { useEffect, useMemo, useRef } from "react";
import { usePlayer } from "@/lib/player";
import { usePrefs } from "@/lib/prefs";

const BAR_COUNT = 52;

function seedBars(seed = "") {
  let hash = 11;
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) % 100000;
  }
  return Array.from({ length: BAR_COUNT }, (_, i) => {
    hash = (hash * 1103515245 + 12345) % 2147483648;
    // Gentle center-weighted arch so the waveform looks composed and musical.
    const arch = 0.55 + 0.45 * Math.sin((i / (BAR_COUNT - 1)) * Math.PI);
    return Math.round((20 + (hash % 72)) * arch);
  });
}

// Theme-aware GPU-composited waveform scrubber. Uses CSS variables for active/inactive
// bar tones so it looks sharp in Light, Dark, and AMOLED themes alike.
export default function LiveWave({ formatTime }) {
  const player = usePlayer();
  const { prefs } = usePrefs();
  const playerRef = useRef(player);
  playerRef.current = player;
  const barsRef = useRef([]);
  const headRef = useRef(null);
  const containerRef = useRef(null);
  const seed = player.track?.itemId || "sakina";
  const heights = useMemo(() => seedBars(seed), [seed]);
  const isRtl = () =>
    typeof document !== "undefined" && document.documentElement.dir === "rtl";

  useEffect(() => {
    let frame = 0;
    let smooth = 0;
    let lastWritten = -1;
    const tick = (now) => {
      const state = playerRef.current;
      const total = state.duration || 0;
      const ratio = total > 0 ? Math.min(1, Math.max(0, state.currentTime / total)) : 0;
      smooth = state.isPlaying ? smooth + (ratio - smooth) * 0.3 : ratio;
      if (headRef.current) {
        const dir = isRtl() ? -1 : 1;
        headRef.current.style.transform = `translate3d(${dir * smooth * 100}%, 0, 0)`;
      }
      const bars = barsRef.current;
      for (let index = 0; index < bars.length; index += 1) {
        const bar = bars[index];
        if (!bar) continue;
        const position = (index + 0.5) / bars.length;
        const played = position <= smooth;
        const near = Math.max(0, 1 - Math.abs(position - smooth) * 8);
        const pulse = state.isPlaying ? (Math.sin(now / 150 + index * 0.7) * 0.5 + 0.5) * near : 0;
        bar.style.backgroundColor = played ? "hsl(var(--gold))" : "hsl(var(--foreground) / 0.16)";
        bar.style.transform = `scaleY(${1 + pulse * 0.55})`;
        bar.style.opacity = played ? "1" : String(0.7 + pulse * 0.3);
      }
      lastWritten = ratio;
      if (state.isPlaying || Math.abs(ratio - lastWritten) > 0.0005) {
        frame = window.requestAnimationFrame(tick);
      }
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [player.isPlaying, player.duration, player.currentTime]);

  const seek = (clientX) => {
    const element = containerRef.current;
    const state = playerRef.current;
    if (!element || !state.duration) return;
    const rect = element.getBoundingClientRect();
    let ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    if (isRtl()) ratio = 1 - ratio;
    state.seek(ratio * state.duration);
  };

  const onKeyDown = (event) => {
    const state = playerRef.current;
    if (!state.duration) return;
    const step = (delta) => {
      event.preventDefault();
      state.seek(Math.min(state.duration, Math.max(0, state.currentTime + delta)));
    };
    const forward = isRtl() ? "ArrowLeft" : "ArrowRight";
    const backward = isRtl() ? "ArrowRight" : "ArrowLeft";
    if (event.key === forward) step(event.shiftKey ? 30 : 5);
    else if (event.key === backward) step(event.shiftKey ? -30 : -5);
    else if (event.key === "Home") step(-state.currentTime);
    else if (event.key === "End") step(state.duration - state.currentTime);
    else if (event.key === "PageUp") step(30);
    else if (event.key === "PageDown") step(-30);
  };

  return (
    <div>
      <div
        ref={containerRef}
        role="slider"
        tabIndex={0}
        aria-label={prefs.language === "ar" ? "التنقل في التلاوة" : "Seek playback"}
        aria-valuemin={0}
        aria-valuemax={Math.round(player.duration || 0)}
        aria-valuenow={Math.round(player.currentTime || 0)}
        aria-valuetext={`${formatTime(player.currentTime)} / ${formatTime(player.duration)}`}
        onKeyDown={onKeyDown}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture?.(event.pointerId);
          seek(event.clientX);
        }}
        onPointerMove={(event) => {
          if (event.buttons === 1) seek(event.clientX);
        }}
        className="relative flex h-16 cursor-pointer touch-none items-center gap-[2.5px] rounded-xl px-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
      >
        {heights.map((height, index) => (
          <span
            key={index}
            ref={(element) => {
              barsRef.current[index] = element;
            }}
            className="flex-1 rounded-full transition-colors duration-150"
            style={{
              height: `${height}%`,
              backgroundColor: "hsl(var(--foreground) / 0.16)",
            }}
          />
        ))}
        <span
          ref={headRef}
          className="pointer-events-none absolute inset-y-1 inset-x-0"
          style={{ transform: "translate3d(0%, 0, 0)" }}
        >
          <span className="absolute inset-y-0 start-0 w-[2px] rounded-full bg-gold shadow-[0_0_10px_hsl(var(--gold)/0.65)]" />
        </span>
      </div>
      <div className="mt-2 flex justify-between text-[12px] tabular-nums text-muted-foreground">
        <span>{formatTime(player.currentTime)}</span>
        <span>{formatTime(player.duration)}</span>
      </div>
    </div>
  );
}
