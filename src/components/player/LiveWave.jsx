import { useEffect, useMemo, useRef } from "react";
import { usePlayer } from "@/lib/player";

const BAR_COUNT = 56;

function seedBars(seed = "") {
  let hash = 7;
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) % 100000;
  }
  return Array.from({ length: BAR_COUNT }, () => {
    hash = (hash * 1103515245 + 12345) % 2147483648;
    return 20 + (hash % 74);
  });
}

// The bars ride the real playback position: the playhead advances with the
// audio element and the bars around it breathe while sound is actually running.
export default function LiveWave({ formatTime }) {
  const player = usePlayer();
  const playerRef = useRef(player);
  playerRef.current = player;
  const barsRef = useRef([]);
  const headRef = useRef(null);
  const containerRef = useRef(null);
  const seed = player.track?.itemId || "sakina";
  const heights = useMemo(() => seedBars(seed), [seed]);

  useEffect(() => {
    let frame = 0;
    let smooth = 0;
    const tick = (now) => {
      const state = playerRef.current;
      const total = state.duration || 0;
      const ratio = total > 0 ? Math.min(1, Math.max(0, state.currentTime / total)) : 0;
      smooth += (ratio - smooth) * 0.3;
      if (headRef.current) headRef.current.style.left = `${smooth * 100}%`;
      const bars = barsRef.current;
      for (let index = 0; index < bars.length; index += 1) {
        const bar = bars[index];
        if (!bar) continue;
        const position = (index + 0.5) / bars.length;
        const played = position <= smooth;
        const near = Math.max(0, 1 - Math.abs(position - smooth) * 9);
        const pulse = state.isPlaying ? (Math.sin(now / 150 + index * 0.7) * 0.5 + 0.5) * near : 0;
        bar.style.backgroundColor = played ? "hsl(41 55% 65%)" : "rgba(255,255,255,0.24)";
        bar.style.transform = `scaleY(${1 + pulse * 0.6})`;
        bar.style.opacity = played ? "1" : String(0.55 + pulse * 0.45);
      }
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const seek = (clientX) => {
    const element = containerRef.current;
    const state = playerRef.current;
    if (!element || !state.duration) return;
    const rect = element.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    state.seek(ratio * state.duration);
  };

  return (
    <div>
      <div
        ref={containerRef}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture?.(event.pointerId);
          seek(event.clientX);
        }}
        onPointerMove={(event) => {
          if (event.buttons === 1) seek(event.clientX);
        }}
        className="relative flex h-16 cursor-pointer touch-none items-center gap-[2px]"
      >
        {heights.map((height, index) => (
          <span
            key={index}
            ref={(element) => {
              barsRef.current[index] = element;
            }}
            className="flex-1 rounded-full"
            style={{
              height: `${height}%`,
              backgroundColor: "rgba(255,255,255,0.24)",
              willChange: "transform",
            }}
          />
        ))}
        <span
          ref={headRef}
          className="pointer-events-none absolute inset-y-0 w-px"
          style={{ left: "0%", backgroundColor: "hsl(41 55% 74%)" }}
        />
      </div>
      <div className="mt-2 flex justify-between text-[11px] tabular-nums text-white/70">
        <span>{formatTime(player.currentTime)}</span>
        <span>{formatTime(player.duration)}</span>
      </div>
    </div>
  );
}