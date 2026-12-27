// A gold hairline that carries the sun across the window between two prayers.
export default function PrayerArc({ progress = 0.5 }) {
  const t = Math.min(1, Math.max(0, progress));
  // Point on the quadratic curve M0 36 Q150 -8 300 36, in the 40px-tall box.
  const y = ((36 - 88 * t + 88 * t * t) / 40) * 100;

  return (
    <div className="relative h-10 w-full">
      <svg
        viewBox="0 0 300 40"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="h-full w-full"
      >
        <path
          d="M0 36 Q150 -8 300 36"
          fill="none"
          stroke="hsl(var(--gold) / 0.4)"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span
        className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full transition-[left,top] duration-700 ease-out"
        style={{
          left: `${t * 100}%`,
          top: `${y}%`,
          backgroundColor: "hsl(var(--gold))",
          boxShadow: "0 0 18px hsl(var(--gold) / 0.75)",
        }}
      />
    </div>
  );
}