import { useEffect, useMemo, useRef, useState } from "react";
import { usePlayer } from "@/lib/player";
import { usePrefs } from "@/lib/prefs";

const BAR_COUNT = 96;

// Create a stable, track-specific waveform silhouette. This is intentionally a
// generated visualization rather than a claim to have analyzed cross-origin audio.
function seedBars(seed = "") {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash = Math.imul(hash ^ seed.charCodeAt(index), 16777619) >>> 0;
  }

  return Array.from({ length: BAR_COUNT }, (_, index) => {
    hash = (Math.imul(hash, 1664525) + 1013904223) >>> 0;
    const position = index / (BAR_COUNT - 1);
    const envelope = 0.2 + Math.pow(Math.sin(Math.PI * position), 0.72) * 0.8;
    const phrase = 0.48 + Math.abs(
      Math.sin(position * 18 + (hash % 1000) / 130) * 0.3
        + Math.sin(position * 43 + (hash % 97) / 14) * 0.22
    );
    const grain = 0.7 + (hash % 301) / 1000;
    return Math.round(Math.min(94, Math.max(12, (18 + (hash % 70)) * envelope * phrase * grain)));
  });
}

// An accessible, track-seeded waveform scrubber with a smooth live playhead.
export default function LiveWave({ formatTime }) {
  const player = usePlayer();
  const { prefs } = usePrefs();
  const playerRef = useRef(player);
  playerRef.current = player;
  const barsRef = useRef([]);
  const headRef = useRef(null);
  const containerRef = useRef(null);
  const previewRef = useRef(null);
  const dragRef = useRef(false);
  const [dragPreview, setDragPreview] = useState(null);
  const seed = player.track?.id || player.track?.url || "sakina";
  const heights = useMemo(() => seedBars(seed), [seed]);
  const clock = player.playbackClock;
  const elapsed = clock?.playing ? Math.max(0, performance.now() - clock.at) / 1000 : 0;
  const clockTime = clock ? clock.currentTime + elapsed * (clock.speed || 1) : player.currentTime;
  const ratio = player.duration > 0 ? Math.min(1, Math.max(0, clockTime / player.duration)) : 0;
  const displayRatio = dragPreview == null ? ratio : dragPreview;
  const isRtl = () =>
    typeof document !== "undefined" && document.documentElement.dir === "rtl";
  const getMotionPreference = () =>
    typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

  useEffect(() => {
    let frame = 0;
    let lastPlayed = -1;
    let lastTick = 0;
    const playedState = new Array(BAR_COUNT).fill(null);
    const tick = (now) => {
      const state = playerRef.current;
      const motionEnabled = prefs.animationsEnabled !== false && !getMotionPreference();
      if (motionEnabled && state.isPlaying && now - lastTick < 50) {
        frame = window.requestAnimationFrame(tick);
        return;
      }
      lastTick = now;
      const total = state.duration || 0;
      const clock = state.playbackClock;
      const elapsed = clock?.playing ? Math.max(0, now - clock.at) / 1000 : 0;
      const current = clock ? clock.currentTime + elapsed * (clock.speed || 1) : state.currentTime;
      const target = previewRef.current == null
        ? total > 0 ? Math.min(1, Math.max(0, current / total)) : 0
        : previewRef.current;
      const smooth = target;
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
        const near = Math.max(0, 1 - Math.abs(position - smooth) * 5);
        const shimmer = state.isPlaying && motionEnabled && !dragRef.current
          ? (Math.sin(now / 240 + index * 0.37) * 0.5 + 0.5) * near
          : 0;
        if (playedState[index] !== played) {
          bar.classList.toggle("is-played", played);
          playedState[index] = played;
        }
        bar.style.setProperty("--bar-scale", String(1 + shimmer * 0.28));
        bar.style.opacity = played ? String(0.9 + shimmer * 0.1) : "0.85";
      }
      const changed = Math.abs(smooth - lastPlayed) > 0.00015;
      lastPlayed = smooth;
      if (!document.hidden && ((state.isPlaying && motionEnabled) || dragRef.current || changed)) {
        frame = window.requestAnimationFrame(tick);
      }
    };
    const onVisibilityChange = () => {
      window.cancelAnimationFrame(frame);
      if (!document.hidden) frame = window.requestAnimationFrame(tick);
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    frame = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [player.isPlaying, player.duration, player.track?.id, player.playbackClock, prefs.animationsEnabled]);

  const ratioAt = (clientX) => {
    const element = containerRef.current;
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    if (!rect.width) return null;
    let next = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    if (isRtl()) next = 1 - next;
    return next;
  };

  const seek = (clientX) => {
    const state = playerRef.current;
    const next = ratioAt(clientX);
    if (next == null || !state.duration) return;
    state.seek(next * state.duration);
  };

  const previewSeek = (clientX) => {
    const next = ratioAt(clientX);
    if (next == null) return;
    previewRef.current = next;
    setDragPreview(next);
  };

  const finishSeek = (clientX) => {
    const state = playerRef.current;
    const next = ratioAt(clientX);
    dragRef.current = false;
    previewRef.current = null;
    setDragPreview(null);
    if (next != null && state.duration) state.seek(next * state.duration);
  };

  const onKeyDown = (event) => {
    const state = playerRef.current;
    if (!state.duration) return;
    const step = (delta) => {
      event.preventDefault();
      const clock = state.playbackClock;
      const current = clock?.playing
        ? clock.currentTime + Math.max(0, performance.now() - clock.at) / 1000 * (clock.speed || 1)
        : state.currentTime;
      state.seek(Math.min(state.duration, Math.max(0, current + delta)));
    };
    const jumpToEdge = (time) => {
      event.preventDefault();
      state.seek(Math.min(state.duration, Math.max(0, time)));
    };
    const forward = isRtl() ? "ArrowLeft" : "ArrowRight";
    const backward = isRtl() ? "ArrowRight" : "ArrowLeft";
    if (event.key === forward) step(event.shiftKey ? 30 : 5);
    else if (event.key === backward) step(event.shiftKey ? -30 : -5);
    else if (event.key === "Home") jumpToEdge(0);
    else if (event.key === "End") jumpToEdge(state.duration);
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
        aria-valuenow={Math.round(displayRatio * (player.duration || 0))}
        aria-valuetext={`${formatTime(displayRatio * (player.duration || 0))} / ${formatTime(player.duration)}`}
        onKeyDown={onKeyDown}
        onPointerDown={(event) => {
          if (!playerRef.current.duration || (event.pointerType === "mouse" && event.button !== 0)) return;
          event.currentTarget.focus({ preventScroll: true });
          event.currentTarget.setPointerCapture?.(event.pointerId);
          dragRef.current = true;
          previewSeek(event.clientX);
        }}
        onPointerMove={(event) => {
          if (dragRef.current) previewSeek(event.clientX);
        }}
        onPointerUp={(event) => {
          if (dragRef.current) finishSeek(event.clientX);
        }}
        onPointerCancel={() => {
          dragRef.current = false;
          previewRef.current = null;
          setDragPreview(null);
        }}
        onLostPointerCapture={() => {
          if (dragRef.current) {
            dragRef.current = false;
            previewRef.current = null;
            setDragPreview(null);
          }
        }}
        className={`waveform-scrubber relative flex h-[84px] items-center gap-[2px] rounded-[20px] px-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${player.duration ? "cursor-pointer touch-none" : "cursor-not-allowed opacity-60"}`}
        style={{ "--wave-progress": displayRatio }}
      >
        {heights.map((height, index) => (
          <span
            key={index}
            ref={(element) => {
              barsRef.current[index] = element;
            }}
            className="waveform-bar relative z-[1] flex-1 rounded-full"
            style={{ "--bar-height": `${height}%`, "--bar-progress": (index + 0.5) / heights.length }}
          />
        ))}
        <span
          ref={headRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 inset-x-1.5 z-[2]"
          style={{ transform: "translate3d(0%, 0, 0)" }}
        >
          <span className="waveform-head-glow absolute inset-y-2 start-0 w-8 -translate-x-1/2 rounded-full blur-md" />
          <span className="waveform-head absolute inset-y-1 start-0 w-[3px] -translate-x-1/2 rounded-full" />
          <span className="waveform-head-dot absolute top-1/2 start-0 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full" />
        </span>
      </div>
      <div className="mt-2 flex items-center justify-between text-[12px] tabular-nums text-muted-foreground">
        <span aria-label={prefs.language === "ar" ? "الوقت المنقضي" : "Elapsed time"}>{formatTime(displayRatio * (player.duration || 0))}</span>
        <span aria-label={prefs.language === "ar" ? "الوقت المتبقي" : "Time remaining"}>−{formatTime(Math.max(0, (player.duration || 0) - displayRatio * (player.duration || 0)))}</span>
      </div>
    </div>
  );
}
