// A gold hairline arch carrying the sun orb across the window between two prayers.
export default function PrayerArc({ progress = 0.5 }) {
  const t = Math.min(1, Math.max(0, progress));
  const cx = t * 300;
  const cy = 36 - 88 * t + 88 * t * t;

  return (
    <div className="relative h-10 w-full">
      <svg
        viewBox="0 0 300 40"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="h-full w-full overflow-visible"
      >
        <path
          d="M0 36 Q150 -8 300 36"
          fill="none"
          stroke="hsl(var(--gold) / 0.35)"
          strokeWidth="1.25"
          strokeDasharray="3 4"
          vectorEffect="non-scaling-stroke"
        />
        <circle
          cx={cx}
          cy={cy}
          r="6"
          fill="hsl(var(--gold) / 0.25)"
        />
        <circle
          cx={cx}
          cy={cy}
          r="3.5"
          fill="hsl(var(--gold))"
          stroke="hsl(var(--card))"
          strokeWidth="1.2"
        />
      </svg>
    </div>
  );
}
