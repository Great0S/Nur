import { useEffect, useMemo, useState } from "react";
import { SCENES } from "@/lib/scenes";
import { cn } from "@/lib/utils";

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);
    const onChange = () => setReduced(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

// Deterministic scatter: the same dots on the server and in the browser, so the
// first paint and the hydrated one match.
function scatter(count, seed) {
  return Array.from({ length: count }, (_, index) => ({
    left: (index * 37 + seed * 13) % 100,
    top: (index * 53 + seed * 7) % 100,
    delay: ((index % 7) * 0.7).toFixed(2),
    duration: (3 + (index % 5) * 0.8).toFixed(1),
    size: index % 3 === 0 ? 2 : 1,
  }));
}

export default function NatureBackdrop({ scene = "day" }) {
  const reduced = useReducedMotion();
  const current = SCENES[scene] || SCENES.day;
  const stars = useMemo(() => scatter(40, 3), []);
  const motes = useMemo(() => scatter(14, 5), []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-scene-veil"
    >
      {Object.values(SCENES).map((item) => {
        const active = item.id === current.id;
        return (
          <div
            key={item.id}
            className={cn(
              "absolute inset-0 transition-opacity duration-1000 ease-in-out",
              active ? "opacity-100" : "opacity-0"
            )}
          >
            <div
              className={cn("h-full w-full", !reduced && active && "scene-drift")}
              style={{ backgroundImage: item.gradient, backgroundSize: "cover" }}
            />
          </div>
        );
      })}

      {reduced ? null : (
        <div className="scene-mist absolute inset-x-0 bottom-0 h-1/2 opacity-40" />
      )}

      {!reduced && current.stars ? (
        <div className="absolute inset-0">
          {stars.map((dot, index) => (
            <span
              key={`star-${index}`}
              className="scene-star absolute rounded-full bg-scene-ink"
              style={{
                left: `${dot.left}%`,
                top: `${dot.top}%`,
                width: dot.size,
                height: dot.size,
                animationDelay: `${dot.delay}s`,
                animationDuration: `${dot.duration}s`,
              }}
            />
          ))}
        </div>
      ) : null}

      {!reduced && current.motes ? (
        <div className="absolute inset-0">
          {motes.map((dot, index) => (
            <span
              key={`mote-${index}`}
              className="scene-mote absolute rounded-full"
              style={{
                left: `${dot.left}%`,
                top: `${dot.top}%`,
                animationDelay: `${dot.delay}s`,
                animationDuration: `${dot.duration * 5}s`,
              }}
            />
          ))}
        </div>
      ) : null}

      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, hsl(var(--scene-veil) / 0.28) 0%, hsl(var(--scene-veil) / 0.52) 45%, hsl(var(--scene-veil) / 0.84) 100%)",
        }}
      />
    </div>
  );
}