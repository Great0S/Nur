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
        <pattern id={patternId} x="0" y="0" width="96" height="96" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor" strokeWidth="0.7" strokeOpacity="0.68">
            <rect x="24" y="24" width="48" height="48" />
            <rect x="24" y="24" width="48" height="48" transform="rotate(45 48 48)" />
            <circle cx="48" cy="48" r="11" />
            <path d="M48 0 L48 14 M48 82 L48 96 M0 48 L14 48 M82 48 L96 48" />
            <circle cx="0" cy="0" r="6" />
            <circle cx="96" cy="0" r="6" />
            <circle cx="0" cy="96" r="6" />
            <circle cx="96" cy="96" r="6" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}

// Corner arabesque filigree ornament used on manuscript folios and Mushaf pages.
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
        strokeWidth="1.15"
        strokeOpacity="0.78"
      />
      <path
        d="M7 38V17C7 11.477 11.477 7 17 7H38"
        stroke="currentColor"
        strokeWidth="0.75"
        strokeOpacity="0.45"
      />
      <path d="M12 12L15 8L18 12L15 16Z" fill="currentColor" fillOpacity="0.52" />
      <circle cx="15" cy="12" r="1.3" fill="currentColor" />
    </svg>
  );
}

// Quiet brass hairline divider with a centered diamond flourish.
export function DiamondDivider({ className }) {
  return (
    <div aria-hidden="true" className={cn("flex items-center justify-center gap-3", className)}>
      <span className="h-px flex-1 max-w-[72px] bg-gold/40" />
      <span className="h-1.5 w-1.5 rotate-45 border border-gold/75 bg-gold/25" />
      <span className="h-px flex-1 max-w-[72px] bg-gold/40" />
    </div>
  );
}

// Strip stray diacritic/punctuation marks from surah title headers so cartouches stay crisp.
export function cleanSurahTitle(raw = "") {
  return String(raw || "")
    .replace(/[\u06DD\u06DE\u060C\u061B\u061F.,;:·•]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Authentic printed Madinah Mushaf surah title cartouche.
export function SurahCartouche({ name, number, revelation, ayahCount, language = "ar" }) {
  const isAr = language !== "en";
  const revLabel = revelation
    ? isAr
      ? revelation === "Medinan"
        ? "مدنية"
        : "مكية"
      : revelation === "Medinan"
        ? "Medinan"
        : "Meccan"
    : "";
  const title = cleanSurahTitle(name);

  return (
    <div
      className="relative mx-auto my-3 flex w-full items-center justify-between gap-3 rounded-lg border border-gold/55 bg-gold-soft/30 px-3 py-2.5 font-body shadow-[inset_0_0_0_2px_hsl(var(--card)),inset_0_0_0_3px_hsl(var(--gold)/0.24)] sm:px-5 sm:py-3"
      style={{ fontFamily: "var(--font-body)" }}
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-gold/50 bg-card text-[12px] font-medium tabular-nums text-foreground">
        {number ? digits(number, language) : ""}
      </div>

      <div className="min-w-0 flex-1 text-center">
        <p
          className="truncate font-arabic text-[clamp(22px,5vw,27px)] font-bold leading-tight text-foreground"
          dir="rtl"
        >
          {title}
        </p>
      </div>

      <div className="flex shrink-0 flex-col items-end justify-center text-end">
        {revLabel ? (
          <span className="text-[11px] font-medium leading-tight text-gold-ink">{revLabel}</span>
        ) : null}
        {ayahCount ? (
          <span className="text-[11px] leading-tight tabular-nums text-muted-foreground">
            {digits(ayahCount, language)} {isAr ? "آية" : "ayahs"}
          </span>
        ) : null}
      </div>
    </div>
  );
}

// Ornamental octagonal Quranic ayah-end rosette medallion.
export function AyahRosette({ number, language = "ar", active = false }) {
  return (
    <span
      className={cn(
        "relative mx-1 inline-flex h-[1.42em] min-w-[1.42em] items-center justify-center align-middle transition-transform",
        active && "scale-110"
      )}
      style={{ fontSize: "0.7em" }}
    >
      <svg
        viewBox="0 0 36 36"
        aria-hidden="true"
        className={cn("absolute inset-0 h-full w-full", active ? "text-gold" : "text-gold/80")}
      >
        <path
          d="M18 1.5L22.6 6.1H29.9V13.4L34.5 18L29.9 22.6V29.9H22.6L18 34.5L13.4 29.9H6.1V22.6L1.5 18L6.1 13.4V6.1H13.4L18 1.5Z"
          fill={active ? "hsl(var(--gold) / 0.24)" : "hsl(var(--gold) / 0.08)"}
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

// Calm geometric miniature folio illustration for the Quran Index Mushaf launch card.
export function MushafPreviewMark({ className }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 84 62"
      fill="none"
      className={cn("h-14 w-20 shrink-0 text-gold", className)}
    >
      <path
        d="M4 10C18 6 32 7 42 13C52 7 66 6 80 10V54C66 50 52 51 42 57C32 51 18 50 4 54V10Z"
        fill="hsl(var(--card))"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <path d="M42 13V57" stroke="currentColor" strokeWidth="1.1" strokeOpacity="0.75" />
      <g stroke="currentColor" strokeOpacity="0.45" strokeWidth="1" strokeLinecap="round">
        <path d="M12 20H34M12 27H34M12 34H34M12 41H28" />
        <path d="M50 20H72M50 27H72M50 34H72M50 41H66" />
      </g>
      <circle cx="23" cy="14.5" r="1.4" fill="currentColor" fillOpacity="0.65" />
      <circle cx="61" cy="14.5" r="1.4" fill="currentColor" fillOpacity="0.65" />
    </svg>
  );
}

// Serene astrolabe dial outline for Qibla empty & calibration states.
export function AstrolabeDialSvg({ className, muted = false }) {
  const ticks = Array.from({ length: 72 }, (_, i) => i * 5);
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 360 360"
      fill="none"
      className={cn("h-full w-full", muted ? "text-border" : "text-gold", className)}
    >
      <circle cx="180" cy="180" r="172" stroke="currentColor" strokeOpacity={muted ? 0.85 : 0.45} strokeWidth="1.2" />
      <circle cx="180" cy="180" r="160" stroke="currentColor" strokeOpacity={muted ? 0.55 : 0.28} strokeWidth="0.8" />
      <circle cx="180" cy="180" r="126" stroke="currentColor" strokeOpacity={muted ? 0.45 : 0.26} strokeWidth="0.9" />
      <circle cx="180" cy="180" r="78" stroke="currentColor" strokeOpacity={muted ? 0.35 : 0.2} strokeWidth="0.8" strokeDasharray="3 5" />
      {/* Subtle central 8-point Khatam star */}
      <g stroke="currentColor" strokeOpacity={muted ? 0.22 : 0.16} strokeWidth="0.85">
        <rect x="132" y="132" width="96" height="96" />
        <rect x="132" y="132" width="96" height="96" transform="rotate(45 180 180)" />
      </g>
      {ticks.map((deg) => {
        const major = deg % 90 === 0;
        const mid = deg % 30 === 0;
        const len = major ? 12 : mid ? 7 : 4;
        const rad = ((deg - 90) * Math.PI) / 180;
        const x1 = Number((180 + Math.cos(rad) * 160).toFixed(2));
        const y1 = Number((180 + Math.sin(rad) * 160).toFixed(2));
        const x2 = Number((180 + Math.cos(rad) * (160 - len)).toFixed(2));
        const y2 = Number((180 + Math.sin(rad) * (160 - len)).toFixed(2));
        return (
          <line
            key={deg}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="currentColor"
            strokeOpacity={major ? 0.75 : mid ? 0.45 : 0.25}
            strokeWidth={major ? 1.5 : 0.9}
          />
        );
      })}
    </svg>
  );
}

// Calm geometric acoustic mandala SVG for the Audio Player idle screen.
export function RecitationMandala({ className }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 260 260"
      fill="none"
      className={cn("text-gold", className)}
    >
      <circle cx="130" cy="130" r="118" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1" />
      <circle cx="130" cy="130" r="96" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1" strokeDasharray="2 6" />
      <circle cx="130" cy="130" r="74" stroke="hsl(var(--primary))" strokeOpacity="0.38" strokeWidth="1.2" />
      <circle cx="130" cy="130" r="50" stroke="currentColor" strokeOpacity="0.48" strokeWidth="1" />
      <g stroke="currentColor" strokeOpacity="0.26" strokeWidth="0.9">
        <rect x="78" y="78" width="104" height="104" />
        <rect x="78" y="78" width="104" height="104" transform="rotate(45 130 130)" />
      </g>
      {/* Gentle sound wave bars inside core */}
      <g stroke="hsl(var(--primary))" strokeWidth="2.4" strokeLinecap="round" strokeOpacity="0.85">
        <line x1="106" y1="126" x2="106" y2="134" />
        <line x1="115" y1="118" x2="115" y2="142" />
        <line x1="124" y1="110" x2="124" y2="150" />
        <line x1="133" y1="115" x2="133" y2="145" />
        <line x1="142" y1="121" x2="142" y2="139" />
        <line x1="151" y1="126" x2="151" y2="134" />
      </g>
    </svg>
  );
}
