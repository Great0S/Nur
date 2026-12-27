import { useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const THRESHOLD = 70;

// Touch pull-to-refresh for a page scrolled by the window. Disabled inside the
// reader and inside bottom sheets, where a downward drag means something else.
export default function PullToRefresh({ onRefresh, children, disabled = false }) {
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const startRef = useRef(null);

  const atTop = () => {
    if (typeof window === "undefined") return false;
    const scroller = document.scrollingElement || document.documentElement;
    return (scroller?.scrollTop || 0) <= 0;
  };

  const onTouchStart = (event) => {
    if (disabled || busy) return;
    startRef.current = atTop() ? event.touches[0].clientY : null;
  };

  const onTouchMove = (event) => {
    if (startRef.current == null || disabled || busy) return;
    const delta = event.touches[0].clientY - startRef.current;
    if (delta <= 0 || !atTop()) {
      setPull(0);
      return;
    }
    setPull(Math.min(110, delta));
  };

  const onTouchEnd = async () => {
    const distance = pull;
    startRef.current = null;
    setPull(0);
    if (disabled || busy || distance < THRESHOLD) return;
    setBusy(true);
    try {
      await onRefresh?.();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}>
      <div
        aria-hidden={!busy}
        className={cn(
          "pointer-events-none flex items-center justify-center overflow-hidden transition-[height,opacity] duration-200",
          busy ? "opacity-100" : pull > 10 ? "opacity-80" : "opacity-0"
        )}
        style={{ height: busy ? 36 : Math.min(48, pull * 0.5) }}
      >
        <Loader2
          className={cn("h-5 w-5 text-muted-foreground", busy && "animate-spin")}
          style={{ transform: busy ? undefined : `rotate(${pull * 3}deg)` }}
        />
      </div>
      <div
        style={{
          transform: `translateY(${busy ? 0 : Math.min(24, pull * 0.3)}px)`,
          transition: pull ? "none" : "transform 220ms ease",
        }}
      >
        {children}
      </div>
    </div>
  );
}