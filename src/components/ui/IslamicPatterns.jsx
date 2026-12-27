import { useId } from "react";
import { cn } from "@/lib/utils";
import { digits } from "@/lib/format";

// Delicate 8-pointed Islamic Khatam geometric lattice watermark (pure SVG, zero network assets).
export function KhatamLattice({ className }) {
  const patternId = `sakina-khatam-${useId().replace(/:/g, "")}`;
  return (
    <svg
      aria-hidden="true"
      className={cn("pointer-events-none select-none", className)}
      xmlns="http://www.w3.org/2000/svg"
      width="100%"
      height="100%"
    >
      <defs>
        <pattern
          id={patternId}
          x="0"
          y="0"
          width="88"
          height="88"
          patternUnits="userSpaceOnUse"
        >
          <g fill="none" stroke="currentColor" strokeWidth="0.7" strokeOpacity="0.65">
            <rect x="22" y="22" width="44" height="44" />
            <rect x="22" y="22" width="44" height="44" transform="rotate(45 44 44)" />
            <circle cx="44" cy="44" r="10" />
            <path d="M44 0 L44 13 M44 75 L44 88 M0 44 L13 44 M75 44 L88 44" />
            <circle cx="0" cy="0" r="6" />
            <circle cx="88" cy="0" r="6" />
            <circle cx="0" cy="88" r="6" />
            <circle cx="88" cy="88" r="6" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}

// Corner arabesque filigree ornament used inside Mushaf pages and editorial frames.
export function CornerFiligree({ className }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 40 40"
      fill="none"
      className={cn("pointer-events-none h-7 w-7 text-gold", className)}
    >
      <path
        d="M2 38V14C2 7.373 7.373 2 14 2H38"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeOpacity="0.75"
      />
      <path
        d="M7 38V17C7 11.477 11.477 7 17 7H38"
        stroke="currentColor"
        strokeWidth="0.8"
        strokeOpacity="0.45"
      />
      <path
        d="M12 12L15 8L18 12L15 16Z"
        fill="currentColor"
        fillOpacity="0.55"
      />
      <circle cx="15" cy="12" r="1.4" fill="currentColor" />
    </svg>
  );
}

// Authentic printed Madinah Mushaf surah title cartouche.
export function SurahCartouche({ name, number, revelation, ayahCount, language = "ar" }) {
  const revLabel =
    language === "ar"
      ? revelation === "Medinan"
        ? "مدنية"
        : "مكية"
      : revelation === "Medinan"
        ? "Medinan"
        : "Meccan";

  return (
    <div className="relative mx-auto my-4 flex w-full items-center justify-between gap-3 rounded-xl border border-gold/55 bg-gold-soft/35 px-3 py-2.5 shadow-[inset_0_0_0_2px_hsl(var(--card)),inset_0_0_0_3px_hsl(var(--gold)/0.28)] sm:px-5 sm:py-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-gold/55 bg-card text-[11px] font-medium tabular-nums text-foreground">
        {digits(number, language)}
      </div>

      <div className="min-w-0 flex-1 text-center">
        <p className="truncate font-quran text-[clamp(22px,5.5vw,28px)] leading-tight text-foreground" dir="rtl">
          {name}
        </p>
      </div>

      <div className="flex shrink-0 flex-col items-center justify-center rounded-lg border border-gold/40 bg-card/85 px-2.5 py-1 text-center">
        <span className="text-[10.5px] font-medium leading-tight text-muted-foreground">{revLabel}</span>
        <span className="text-[10.5px] leading-tight tabular-nums text-foreground/85">
          {digits(ayahCount, language)} {language === "ar" ? "آية" : "v."}
        </span>
      </div>
    </div>
  );
}

// Ornamental octagonal Quranic ayah-end rosette medallion.
export function AyahRosette({ number, language = "ar", active = false }) {
  return (
    <span
      className={cn(
        "relative mx-1 inline-flex h-[1.45em] min-w-[1.45em] items-center justify-center align-middle transition-transform",
        active && "scale-110"
      )}
      style={{ fontSize: "0.72em" }}
    >
      <svg
        viewBox="0 0 36 36"
        aria-hidden="true"
        className={cn(
          "absolute inset-0 h-full w-full",
          active ? "text-gold" : "text-gold/80"
        )}
      >
        <path
          d="M18 1.5L22.6 6.1H29.9V13.4L34.5 18L29.9 22.6V29.9H22.6L18 34.5L13.4 29.9H6.1V22.6L1.5 18L6.1 13.4V6.1H13.4L18 1.5Z"
          fill={active ? "hsl(var(--gold) / 0.22)" : "hsl(var(--gold) / 0.08)"}
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <circle cx="18" cy="18" r="11" fill="none" stroke="currentColor" strokeWidth="0.7" strokeOpacity="0.6" />
      </svg>
      <span
        className="relative px-0.5 font-body text-[0.78em] font-medium leading-none tabular-nums text-foreground"
        style={{ fontFamily: "var(--font-body)" }}
      >
        {digits(number, language)}
      </span>
    </span>
  );
}
