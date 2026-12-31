import { useId } from "react";
import { Bookmark } from "lucide-react";
import { cn } from "@/lib/utils";
import { digits } from "@/lib/format";
import { formatSurahCartoucheTitle, juzLabel } from "@/lib/mushafModel";
import { formatHizbMarkerLabel } from "@/lib/hizbQuarters";

// Antique gold, cool slate-lavender, engraved ink, and ivory palette inspired by King Saud University's
// printed Madinah Mushaf (Ayat). Every color resolves through `.tazhib-scope` tokens in src/index.css
// so Light, Dark, and AMOLED themes render harmoniously without brightness hacks.
const C = {
  gold: "var(--tz-gold)",
  goldDeep: "var(--tz-gold-deep)",
  goldSoft: "var(--tz-gold-soft)",
  slate: "var(--tz-slate)",
  slateDeep: "var(--tz-slate-deep)",
  slateSoft: "var(--tz-slate-soft)",
  ink: "var(--tz-ink)",
  paper: "var(--tz-paper)",
  cartouche: "var(--tz-cartouche)",
  text: "var(--tz-text)",
  numeral: "var(--tz-numeral)",
  ribbon: "var(--tz-ribbon)",
  ribbonDark: "var(--tz-ribbon-dark)",
  ribbonShine: "var(--tz-ribbon-shine)",
};

// Detailed engraved lotus/calyx blossom (gold/slate/ivory) centered at (0,0).
function EngravedLotus({ x = 0, y = 0, scale = 1, rotate = 0, tone = "gold" }) {
  const petalFill = tone === "slate" ? C.slateSoft : C.goldSoft;
  const sideFill = tone === "slate" ? C.slate : C.gold;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale})`}>
      <path
        d="M0 9 C-9 6 -12 -1 -10 -7 C-5 -3 -2 1 0 5 C2 1 5 -3 10 -7 C12 -1 9 6 0 9 Z"
        fill={C.slateDeep}
        stroke={C.ink}
        strokeWidth="0.85"
      />
      <path
        d="M-1.5 6.5 C-8.5 3 -10 -4 -6.5 -10.5 C-3 -5 -1.5 -0.5 0 4 Z"
        fill={sideFill}
        stroke={C.ink}
        strokeWidth="0.75"
      />
      <path
        d="M1.5 6.5 C8.5 3 10 -4 6.5 -10.5 C3 -5 1.5 -0.5 0 4 Z"
        fill={sideFill}
        stroke={C.ink}
        strokeWidth="0.75"
      />
      <path
        d="M0 6.5 C-5 -0.5 -5 -8 0 -14.5 C5 -8 5 -0.5 0 6.5 Z"
        fill={petalFill}
        stroke={C.ink}
        strokeWidth="0.8"
      />
      <path d="M0 3.5 C-2.2 -1 -2.2 -5.5 0 -9.5 C2.2 -5.5 2.2 -1 0 3.5 Z" fill={C.cartouche} />
      <circle cx="0" cy="5.8" r="1.35" fill={C.ink} />
    </g>
  );
}

// Fine 8-petal rosette boss matching the knotwork hubs in the KSU border.
function EngravedRosette({ x = 0, y = 0, r = 5.5, fill = C.goldSoft, core = C.ink }) {
  const petals = [0, 45, 90, 135, 180, 225, 270, 315];
  return (
    <g transform={`translate(${x} ${y})`}>
      {petals.map((deg) => (
        <ellipse
          key={deg}
          cx="0"
          cy={-r * 0.56}
          rx={r * 0.25}
          ry={r * 0.48}
          transform={`rotate(${deg})`}
          fill={fill}
          stroke={C.ink}
          strokeWidth="0.55"
        />
      ))}
      <circle cx="0" cy="0" r={r * 0.3} fill={core} />
    </g>
  );
}

// Zero-stretch repeating antique gold & slate carpet frieze (never uses preserveAspectRatio="none").
function KsuCarpetBorder({ orientation = "top", thick = false }) {
  const uid = useId().replace(/:/g, "");
  const isHoriz = orientation === "top" || orientation === "bottom";
  const flipOuter = orientation === "bottom" || orientation === "right";
  const bandPx = thick ? 34 : 22;
  const tileLen = thick ? 56 : 44;

  const drawUnit = () => (
    <g>
      {/* Antique gold outer field */}
      <rect width="56" height="34" fill={C.gold} />
      {/* Scalloped slate wave along inner spine */}
      <path
        d="M0 17 C8 3 20 3 28 17 C36 31 48 31 56 17"
        fill="none"
        stroke={C.ink}
        strokeWidth="1.2"
      />
      <path
        d="M0 17 C8 31 20 31 28 17 C36 3 48 3 56 17"
        fill="none"
        stroke={C.ink}
        strokeWidth="1.2"
      />
      <path
        d="M0 17 C8 5 20 5 28 17 C36 29 48 29 56 17"
        fill="none"
        stroke={C.cartouche}
        strokeWidth="1.35"
      />
      <path
        d="M0 17 C8 29 20 29 28 17 C36 5 48 5 56 17"
        fill="none"
        stroke={C.cartouche}
        strokeWidth="1.35"
      />
      {/* Central dark slate ogival medallion */}
      <path
        d="M11 17 C17 5.5 39 5.5 45 17 C39 28.5 17 28.5 11 17 Z"
        fill={C.slateDeep}
        stroke={C.ink}
        strokeWidth="1.05"
      />
      <path
        d="M15 17 C20 9.5 36 9.5 41 17 C36 24.5 20 24.5 15 17 Z"
        fill={C.slate}
        stroke={C.goldSoft}
        strokeWidth="0.7"
      />
      {/* Paired gold-ivory diamond petal inside ogive */}
      <path d="M28 10.5 L34.5 17 L28 23.5 L21.5 17 Z" fill={C.goldSoft} stroke={C.ink} strokeWidth="0.8" />
      <circle cx="28" cy="17" r="2.2" fill={C.ink} />
      <circle cx="28" cy="17" r="0.9" fill={C.cartouche} />
      {/* Seam rosette medallions */}
      <EngravedRosette x={0} y={17} r={5.4} fill={C.cartouche} core={C.slateDeep} />
      <EngravedRosette x={56} y={17} r={5.4} fill={C.cartouche} core={C.slateDeep} />
      {/* Delicate pearl beads along top & bottom rails */}
      <circle cx="14" cy="4.8" r="1.65" fill={C.cartouche} stroke={C.ink} strokeWidth="0.55" />
      <circle cx="42" cy="4.8" r="1.65" fill={C.cartouche} stroke={C.ink} strokeWidth="0.55" />
      <circle cx="14" cy="29.2" r="1.65" fill={C.cartouche} stroke={C.ink} strokeWidth="0.55" />
      <circle cx="42" cy="29.2" r="1.65" fill={C.cartouche} stroke={C.ink} strokeWidth="0.55" />
      {/* Crisp engraved outer & inner hairline borders */}
      <line x1="0" y1="1.1" x2="56" y2="1.1" stroke={C.ink} strokeWidth="1.25" />
      <line x1="0" y1="32.9" x2="56" y2="32.9" stroke={C.ink} strokeWidth="1.25" />
      <line x1="0" y1="2.9" x2="56" y2="2.9" stroke={C.cartouche} strokeWidth="0.8" />
      <line x1="0" y1="31.1" x2="56" y2="31.1" stroke={C.cartouche} strokeWidth="0.8" />
    </g>
  );

  const scaleY = bandPx / 34;
  const scaleX = tileLen / 56;
  const patW = isHoriz ? tileLen : bandPx;
  const patH = isHoriz ? bandPx : tileLen;

  return (
    <svg
      aria-hidden="true"
      width="100%"
      height="100%"
      className={cn("block h-full w-full", flipOuter && "rotate-180")}
    >
      <defs>
        <pattern id={`ks-b-${uid}`} width={patW} height={patH} patternUnits="userSpaceOnUse">
          {isHoriz ? (
            <g transform={`scale(${scaleX} ${scaleY})`}>{drawUnit()}</g>
          ) : (
            <g transform={`translate(${bandPx} 0) rotate(90) scale(${scaleX} ${scaleY})`}>
              {drawUnit()}
            </g>
          )}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#ks-b-${uid})`} />
    </svg>
  );
}

// Delicate outer scalloped gold-and-slate trefoil lace along the perimeter of the opening plate.
function KsuOuterLace({ orientation = "top" }) {
  const uid = useId().replace(/:/g, "");
  const isHoriz = orientation === "top" || orientation === "bottom";
  const flip = orientation === "bottom" || orientation === "right";
  const thick = 13;
  const step = 28;

  return (
    <svg
      aria-hidden="true"
      width="100%"
      height="100%"
      className={cn("block h-full w-full", flip && "rotate-180")}
    >
      <defs>
        <pattern
          id={`ks-l-${uid}`}
          width={isHoriz ? step : thick}
          height={isHoriz ? thick : step}
          patternUnits="userSpaceOnUse"
        >
          {isHoriz ? (
            <g>
              <path
                d="M1 13 Q14 3.5 27 13 Z"
                fill={C.goldSoft}
                stroke={C.ink}
                strokeWidth="0.9"
              />
              <path
                d="M6 13 Q14 7.5 22 13 Z"
                fill={C.slate}
                stroke={C.ink}
                strokeWidth="0.6"
              />
              <line x1="14" y1="6.8" x2="14" y2="1.2" stroke={C.ink} strokeWidth="0.8" />
              <circle cx="14" cy="1.8" r="1.2" fill={C.goldDeep} />
            </g>
          ) : (
            <g transform={`translate(${thick} 0) rotate(90)`}>
              <path
                d="M1 13 Q14 3.5 27 13 Z"
                fill={C.goldSoft}
                stroke={C.ink}
                strokeWidth="0.9"
              />
              <path
                d="M6 13 Q14 7.5 22 13 Z"
                fill={C.slate}
                stroke={C.ink}
                strokeWidth="0.6"
              />
              <line x1="14" y1="6.8" x2="14" y2="1.2" stroke={C.ink} strokeWidth="0.8" />
              <circle cx="14" cy="1.8" r="1.2" fill={C.goldDeep} />
            </g>
          )}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#ks-l-${uid})`} />
    </svg>
  );
}

// Engraved square corner boss uniting vertical and horizontal carpet borders.
function KsuCornerSquare() {
  return (
    <svg aria-hidden="true" viewBox="0 0 40 40" className="block h-full w-full">
      <rect width="40" height="40" fill={C.slateDeep} />
      <rect x="1.5" y="1.5" width="37" height="37" fill={C.gold} stroke={C.ink} strokeWidth="1.2" />
      <path d="M20 3 L37 20 L20 37 L3 20 Z" fill={C.slateDeep} stroke={C.cartouche} strokeWidth="1" />
      <path d="M20 7.5 L32.5 20 L20 32.5 L7.5 20 Z" fill={C.goldSoft} stroke={C.ink} strokeWidth="0.9" />
      <EngravedRosette x={20} y={20} r={7.2} fill={C.cartouche} core={C.slateDeep} />
    </svg>
  );
}

// Tall ogee domed crown (taj) with delicate floral spire finials rising above Pages 1 & 2,
// inspired directly by Screenshot_2027-01-01_001934_d06f64fe.png.
function KsuCrownDome() {
  const spires = [18, 46, 74, 102, 132, 348, 378, 406, 434, 462];
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 480 108"
      className="mx-auto block w-full overflow-visible"
      preserveAspectRatio="xMidYMax meet"
    >
      {/* Delicate outer vertical spire finials */}
      {spires.map((x, idx) => {
        const tall = idx === 4 || idx === 5 ? 28 : idx === 3 || idx === 6 ? 38 : idx === 2 || idx === 7 ? 46 : 52;
        return (
          <g key={x} transform={`translate(${x} 0)`}>
            <line x1="0" y1={tall} x2="0" y2="96" stroke={C.ink} strokeWidth="0.95" />
            <circle cx="0" cy={tall + 3} r="2.2" fill={C.slateDeep} stroke={C.ink} strokeWidth="0.6" />
            <path
              d={`M0 ${tall + 12} C-4.5 ${tall + 17} -4 ${tall + 22} 0 ${tall + 24} C4 ${tall + 22} 4.5 ${tall + 17} 0 ${tall + 12} Z`}
              fill={C.goldSoft}
              stroke={C.ink}
              strokeWidth="0.7"
            />
            <path
              d={`M-7 ${tall + 28} Q0 ${tall + 23} 7 ${tall + 28} Q0 ${tall + 32} -7 ${tall + 28} Z`}
              fill={C.slateSoft}
              stroke={C.ink}
              strokeWidth="0.65"
            />
          </g>
        );
      })}
      {/* Center tall finial above crown apex */}
      <g transform="translate(240 0)">
        <line x1="0" y1="2" x2="0" y2="24" stroke={C.ink} strokeWidth="1.2" />
        <circle cx="0" cy="4" r="2.8" fill={C.goldDeep} stroke={C.ink} strokeWidth="0.8" />
        <path d="M0 10 C-6 17 -6 24 0 27 C6 24 6 17 0 10 Z" fill={C.cartouche} stroke={C.ink} strokeWidth="0.85" />
      </g>

      {/* Main antique gold & slate ogee crown dome */}
      <path
        d="M0 106 L0 94 C35 80 78 66 130 68 C168 70 188 46 218 28 Q240 16 262 28 C292 46 312 70 350 68 C402 66 445 80 480 94 L480 106 Z"
        fill={C.gold}
        stroke={C.ink}
        strokeWidth="1.4"
      />
      {/* Inner slate lobed arch silhouette */}
      <path
        d="M14 106 L14 97 C48 84 86 73 136 74 C174 75 196 54 222 36 Q240 25 258 36 C284 54 306 75 344 74 C394 73 432 84 466 97 L466 106 Z"
        fill={C.slateDeep}
        stroke={C.cartouche}
        strokeWidth="1.15"
      />
      {/* Flanking silver-ivory vine scrolls inside dome wings */}
      <path d="M68 95 C96 79 138 81 158 96" fill="none" stroke={C.goldSoft} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M412 95 C384 79 342 81 322 96" fill="none" stroke={C.goldSoft} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M180 86 C198 62 216 52 240 50 C264 52 282 62 300 86" fill="none" stroke={C.cartouche} strokeWidth="1.6" />
      {/* Crown center lotus medallion */}
      <EngravedLotus x={240} y={76} scale={1.55} rotate={0} tone="slate" />
      <EngravedLotus x={118} y={91} scale={0.78} rotate={-48} tone="gold" />
      <EngravedLotus x={362} y={91} scale={0.78} rotate={48} tone="gold" />
      <EngravedRosette x={182} y={88} r={6.5} fill={C.goldSoft} core={C.ink} />
      <EngravedRosette x={298} y={88} r={6.5} fill={C.goldSoft} core={C.ink} />
    </svg>
  );
}

// Scalloped ivory cartouche pill embedded directly into the top/bottom border frames.
function FrameCartouche({ children, className, wide = false }) {
  const uid = useId().replace(/:/g, "");
  return (
    <div className={cn("relative inline-flex items-center justify-center px-2 py-0.5 sm:px-3", wide ? "min-w-[74px] sm:min-w-[132px]" : "min-w-[54px] sm:min-w-[66px]", className)}>
      <svg
        aria-hidden="true"
        viewBox="0 0 140 34"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id={`fc-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={C.paper} />
            <stop offset="100%" stopColor={C.cartouche} />
          </linearGradient>
        </defs>
        <path
          d="M14 2 L126 2 Q132 10 138 17 Q132 24 126 32 L14 32 Q8 24 2 17 Q8 10 14 2 Z"
          fill={`url(#fc-${uid})`}
          stroke={C.ink}
          strokeWidth="1.5"
        />
        <path
          d="M17 5 L123 5 Q128 11 133 17 Q128 23 123 29 L17 29 Q12 23 7 17 Q12 11 17 5 Z"
          fill="none"
          stroke={C.goldDeep}
          strokeWidth="0.9"
        />
      </svg>
      <span className="relative z-10 whitespace-nowrap font-arabic text-[10.5px] font-bold leading-none text-[var(--tz-numeral)] sm:text-[13.5px]">
        {children}
      </span>
    </div>
  );
}

// Sculpted octagonal Rub' al-Hizb margin medallion perched on the outer border edge (like KSU Page 5).
export function KsuHizbMedallion({ marker, language = "ar", side = "right" }) {
  if (!marker) return null;
  const { top, num } = formatHizbMarkerLabel(marker, language);
  return (
    <div
      title={`${top} ${digits(num, language)}`}
      className={cn(
        "pointer-events-none absolute top-[26%] z-20 flex h-[66px] w-[36px] -translate-y-1/2 flex-col items-center justify-center sm:h-[90px] sm:w-[56px]",
        side === "right" ? "-right-[15px] sm:-right-[24px]" : "-left-[15px] sm:-left-[24px]"
      )}
    >
      <svg aria-hidden="true" viewBox="0 0 60 96" className="absolute inset-0 h-full w-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.22)]">
        {/* Outer pointed scalloped crest */}
        <path
          d="M30 2 Q39 13 52 19 Q57 32 57 48 Q57 64 52 77 Q39 83 30 94 Q21 83 8 77 Q3 64 3 48 Q3 32 8 19 Q21 13 30 2 Z"
          fill={C.gold}
          stroke={C.ink}
          strokeWidth="1.7"
        />
        <path
          d="M30 8 Q38 18 48 23 Q52 34 52 48 Q52 62 48 73 Q38 78 30 88 Q22 78 12 73 Q8 62 8 48 Q8 34 12 23 Q22 18 30 8 Z"
          fill={C.slateSoft}
          stroke={C.ink}
          strokeWidth="1.15"
        />
        <path
          d="M30 13 Q37 21 45 25 Q48 35 48 48 Q48 61 45 71 Q37 75 30 83 Q23 75 15 71 Q12 61 12 48 Q12 35 15 25 Q23 21 30 13 Z"
          fill={C.cartouche}
          stroke={C.slateDeep}
          strokeWidth="0.9"
        />
      </svg>
      <div className="relative z-10 flex flex-col items-center justify-center px-0.5 text-center text-[var(--tz-numeral)]">
        <span className="font-arabic text-[7.5px] font-bold leading-[1.16] sm:text-[9.5px]">
          {top.split(" ").map((word, i) => (
            <span key={i} className="block whitespace-nowrap">
              {word}
            </span>
          ))}
        </span>
        <span
          className="mt-0.5 font-body text-[8.5px] font-bold leading-none tabular-nums sm:text-[11px]"
          style={{ fontFamily: "var(--font-body)" }}
        >
          {digits(num, language)}
        </span>
      </div>
    </div>
  );
}

// Interactive Crimson Silk Swallowtail Ribbon Bookmark tucked cleanly at the top spine gutter.
export function CrimsonRibbonBookmark({ bookmarked, onToggle, label }) {
  const uid = useId().replace(/:/g, "");
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={bookmarked}
      aria-label={label}
      title={label}
      className="group relative flex flex-col items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tz-gold)]"
    >
      {bookmarked ? (
        <span className="relative block h-[64px] w-[26px] drop-shadow-[0_5px_8px_rgba(0,0,0,0.34)] transition-transform duration-200 group-hover:translate-y-0.5 sm:h-[72px] sm:w-[28px]">
          <svg viewBox="0 0 28 72" className="h-full w-full">
            <defs>
              <linearGradient id={`cr-silk-${uid}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor={C.ribbonDark} />
                <stop offset="30%" stopColor={C.ribbonShine} />
                <stop offset="68%" stopColor={C.ribbon} />
                <stop offset="100%" stopColor={C.ribbonDark} />
              </linearGradient>
            </defs>
            <path
              d="M2 0 L26 0 L26 68 L14 55 L2 68 Z"
              fill={`url(#cr-silk-${uid})`}
              stroke={C.ink}
              strokeWidth="0.9"
            />
            <line x1="5" y1="0" x2="5" y2="62" stroke="rgba(255,235,205,0.32)" strokeWidth="0.85" />
            <line x1="23" y1="0" x2="23" y2="62" stroke="rgba(255,235,205,0.32)" strokeWidth="0.85" />
          </svg>
        </span>
      ) : (
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-b-lg border border-t-0 border-[var(--tz-gold-deep)]/50 bg-[var(--tz-cartouche)]/95 text-[var(--tz-numeral)]/75 shadow-sm transition hover:bg-[var(--tz-cartouche)] hover:text-[var(--tz-ribbon)] sm:h-8 sm:w-8">
          <Bookmark className="h-3.5 w-3.5" strokeWidth={1.8} />
        </span>
      )}
    </button>
  );
}

// Ornate KSU-style arabesque banner used inline when a surah begins mid-page (e.g., Page 604).
export function KsuSurahBanner({ name, compact = false }) {
  const uid = useId().replace(/:/g, "");
  const displayTitle = formatSurahCartoucheTitle(name);
  const h = compact ? 40 : 52;

  return (
    <div className={cn("relative mx-auto w-full overflow-hidden rounded-[2px]", compact ? "my-0.5" : "my-1.5")}>
      <svg
        aria-hidden="true"
        width="100%"
        height={h}
        viewBox="0 0 600 64"
        preserveAspectRatio="xMidYMid slice"
        className="block w-full"
        style={{ height: h }}
      >
        <defs>
          <pattern id={`ks-sb-${uid}`} width="96" height="64" patternUnits="userSpaceOnUse">
            <rect width="96" height="64" fill={C.gold} />
            <path d="M0 32 C16 8 32 8 48 32 C64 8 80 8 96 32 C80 56 64 56 48 32 C32 56 16 56 0 32 Z" fill={C.slateDeep} stroke={C.ink} strokeWidth="1" />
            <path d="M6 32 C18 14 30 14 42 32 C30 50 18 50 6 32 Z" fill={C.slate} stroke={C.goldSoft} strokeWidth="0.8" />
            <path d="M54 32 C66 14 78 14 90 32 C78 50 66 50 54 32 Z" fill={C.slate} stroke={C.goldSoft} strokeWidth="0.8" />
            <EngravedLotus x={24} y={32} scale={0.62} rotate={-90} tone="gold" />
            <EngravedLotus x={24} y={32} scale={0.62} rotate={90} tone="gold" />
            <EngravedLotus x={72} y={32} scale={0.62} rotate={-90} tone="gold" />
            <EngravedLotus x={72} y={32} scale={0.62} rotate={90} tone="gold" />
            <EngravedRosette x={48} y={32} r={7} fill={C.cartouche} core={C.ink} />
            <EngravedRosette x={0} y={32} r={6} fill={C.goldSoft} core={C.slateDeep} />
            <EngravedRosette x={96} y={32} r={6} fill={C.goldSoft} core={C.slateDeep} />
          </pattern>
        </defs>
        <rect width="600" height="64" fill={`url(#ks-sb-${uid})`} />
        <rect x="1.5" y="1.5" width="597" height="61" fill="none" stroke={C.ink} strokeWidth="1.8" />
        <rect x="4" y="4" width="592" height="56" fill="none" stroke={C.cartouche} strokeWidth="1.6" />
      </svg>
      {/* Centered scalloped ivory Surah cartouche */}
      <svg
        aria-hidden="true"
        viewBox="0 0 260 56"
        className={cn(
          "pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2",
          compact ? "h-[34px] w-[206px] sm:w-[248px]" : "h-[46px] w-[232px] sm:w-[274px]"
        )}
      >
        <path
          d="M28 5 Q130 -1 232 5 Q248 11 255 20 L258 28 L255 36 Q248 45 232 51 Q130 57 28 51 Q12 45 5 36 L2 28 L5 20 Q12 11 28 5 Z"
          fill={C.cartouche}
          stroke={C.ink}
          strokeWidth="1.6"
        />
        <path
          d="M32 9 Q130 4 228 9 Q242 14 249 22 L252 28 L249 34 Q242 42 228 47 Q130 52 32 47 Q18 42 11 34 L8 28 L11 22 Q18 14 32 9 Z"
          fill={C.paper}
          stroke={C.goldDeep}
          strokeWidth="1.1"
        />
      </svg>
      <span
        dir="rtl"
        className={cn(
          "pointer-events-none absolute inset-0 z-10 flex items-center justify-center whitespace-nowrap font-arabic font-bold leading-none text-[var(--tz-text)]",
          compact ? "text-[clamp(14.5px,2.9vw,19.5px)]" : "text-[clamp(18px,3.6vw,23px)]"
        )}
      >
        {displayTitle}
      </span>
    </div>
  );
}

// Authentic KSU octagonal-floral gold & ivory ayah-end rosette with crisp tabular numeral.
export function KsuAyahRosette({ number, language = "ar", active = false }) {
  return (
    <span
      className={cn(
        "relative mx-[0.16em] inline-flex h-[1.28em] min-w-[1.28em] select-none items-center justify-center align-middle transition-transform",
        active && "scale-105"
      )}
      style={{ fontSize: "0.68em" }}
    >
      <svg viewBox="0 0 38 38" aria-hidden="true" className="absolute inset-0 h-full w-full">
        {/* 8 scalloped outer lobes */}
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
          const rad = (deg * Math.PI) / 180;
          return (
            <circle
              key={`r-${deg}`}
              cx={Number((19 + Math.cos(rad) * 14.5).toFixed(2))}
              cy={Number((19 + Math.sin(rad) * 14.5).toFixed(2))}
              r="3.2"
              fill={active ? C.gold : C.goldSoft}
              stroke={C.ink}
              strokeWidth="0.9"
            />
          );
        })}
        <circle
          cx="19"
          cy="19"
          r="13.8"
          fill={active ? C.goldSoft : C.slateSoft}
          stroke={C.ink}
          strokeWidth="1.05"
        />
        <circle
          cx="19"
          cy="19"
          r="10.8"
          fill={C.paper}
          stroke={active ? C.goldDeep : C.slateDeep}
          strokeWidth="0.9"
        />
      </svg>
      <span
        className="relative px-0.5 font-body text-[0.76em] font-bold leading-none tabular-nums text-[var(--tz-numeral)]"
        style={{ fontFamily: "var(--font-body)" }}
      >
        {digits(number, language)}
      </span>
    </span>
  );
}

// Corner arabesque spandrel for the domed opening plates (Pages 1 & 2) using interlaced knotwork & lotuses.
function KsuCornerSpandrel({ className }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 180 180"
      className={cn("pointer-events-none absolute h-28 w-28 sm:h-40 sm:w-40", className)}
    >
      <path d="M0 0 H175 C94 14 14 94 0 175 Z" fill={C.gold} stroke={C.ink} strokeWidth="1.2" />
      <path d="M5 5 H156 C86 19 19 86 5 156 Z" fill={C.slateDeep} stroke={C.cartouche} strokeWidth="1" />
      {/* Interlaced curved strapwork ribbon */}
      <path
        d="M8 124 C24 80 56 64 78 36 C92 18 118 10 144 12"
        fill="none"
        stroke={C.goldSoft}
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M8 124 C24 80 56 64 78 36 C92 18 118 10 144 12"
        fill="none"
        stroke={C.ink}
        strokeWidth="0.85"
        strokeLinecap="round"
      />
      <path
        d="M16 84 C38 72 58 60 66 36 C72 20 56 12 42 20"
        fill="none"
        stroke={C.cartouche}
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <EngravedLotus x={38} y={38} scale={1.08} rotate={135} tone="gold" />
      <EngravedRosette x={94} y={24} r={8.5} fill={C.goldSoft} core={C.ink} />
      <EngravedRosette x={24} y={94} r={8.5} fill={C.goldSoft} core={C.ink} />
      <circle cx="132" cy="14" r="3" fill={C.cartouche} stroke={C.ink} strokeWidth="0.65" />
      <circle cx="14" cy="132" r="3" fill={C.cartouche} stroke={C.ink} strokeWidth="0.65" />
    </svg>
  );
}

// Standard 15-line engraved Madinah Mushaf page frame (Pages 3–604) matching KSU Pages 5–6:
// Integrated top Juz/Surah cartouches, bottom chamfered page-number cartouche,
// and optional outer-margin Rub' al-Hizb octagonal medallion.
export function KsuStandardFrame({
  pageNumber,
  juz,
  surahTitle,
  hizbMarker,
  language = "ar",
  side = "right",
  children,
}) {
  const isRight = side === "right";
  return (
    <div className="tazhib-scope relative mx-auto w-full select-none">
      {/* Outer sculpted Rub' al-Hizb side margin medallion */}
      <KsuHizbMedallion marker={hizbMarker} language={language} side={side} />

      <div
        className="relative overflow-hidden rounded-[2px] border-[1.5px] border-[var(--tz-ink)] bg-[var(--tz-gold)]"
        style={{ boxShadow: "0 18px 44px -26px var(--tz-shadow)" }}
      >
        {/* Top border band with embedded Juz & Surah cartouches */}
        <div className="relative flex w-full items-stretch">
          <div className="h-[22px] w-[22px] shrink-0">
            <KsuCornerSquare />
          </div>
          <div className="relative h-[22px] min-w-0 flex-1 overflow-hidden">
            <KsuCarpetBorder orientation="top" />
          </div>
          <div className="h-[22px] w-[22px] shrink-0">
            <KsuCornerSquare />
          </div>

          {/* Integrated top Juz (right) & Surah (left) scalloped ivory cartouches */}
          <div className="pointer-events-none absolute inset-x-[24px] -bottom-[6px] top-[-2px] z-10 flex items-center justify-between gap-2 px-1">
            <FrameCartouche wide className="h-[26px]">
              {juzLabel(juz, language)}
            </FrameCartouche>
            <FrameCartouche wide className="h-[26px]">
              {formatSurahCartoucheTitle(surahTitle)}
            </FrameCartouche>
          </div>
        </div>

        {/* Middle band: vertical engraved border + inner double hairline + Quran folio */}
        <div className="flex w-full items-stretch">
          <div className="w-[14px] shrink-0 overflow-hidden sm:w-[20px]">
            <KsuCarpetBorder orientation="left" />
          </div>

          <div
            className={cn(
              "min-w-0 flex-1 border-[1.5px] border-[var(--tz-ink)] bg-[var(--tz-paper)] p-[2px]",
              isRight ? "pe-[2px]" : "ps-[2px]"
            )}
          >
            <div className="relative flex h-full w-full flex-col border-[1px] border-[var(--tz-gold-deep)]/65 bg-[var(--tz-paper)] text-[var(--tz-text)]">
              {children}
            </div>
          </div>

          <div className="w-[14px] shrink-0 overflow-hidden sm:w-[20px]">
            <KsuCarpetBorder orientation="right" />
          </div>
        </div>

        {/* Bottom border band with centered chamfered page-number cartouche */}
        <div className="relative flex w-full items-stretch">
          <div className="h-[22px] w-[22px] shrink-0">
            <KsuCornerSquare />
          </div>
          <div className="relative h-[22px] min-w-0 flex-1 overflow-hidden">
            <KsuCarpetBorder orientation="bottom" />
          </div>
          <div className="h-[22px] w-[22px] shrink-0">
            <KsuCornerSquare />
          </div>

          <div className="pointer-events-none absolute inset-x-0 -top-[5px] bottom-[-1px] z-10 flex items-center justify-center">
            <FrameCartouche className="h-[25px] min-w-[60px]">
              <span style={{ fontFamily: "var(--font-body)" }} className="tabular-nums">
                {digits(pageNumber, language)}
              </span>
            </FrameCartouche>
          </div>
        </div>
      </div>
    </div>
  );
}

// Full domed crown (taj) illuminated opening plate for Pages 1 & 2 matching KSU's iconic spread.
export function KsuOpeningPlate({ surahName, pageNumber, language = "ar", children }) {
  const displayTitle = formatSurahCartoucheTitle(surahName);
  return (
    <div className="tazhib-scope relative mx-auto w-full select-none">
      {/* Tall domed crown (taj) & spire finials rising cleanly above the top border */}
      <div className="-mb-[3px] px-[18px] sm:px-[36px]">
        <KsuCrownDome />
      </div>

      {/* Top lace finial strip */}
      <div className="h-[13px] w-full px-[34px] sm:px-[47px]">
        <KsuOuterLace orientation="top" />
      </div>

      {/* Main row: left lace + thick antique gold & slate carpet frame + right lace */}
      <div className="flex w-full items-stretch">
        <div className="w-[13px] shrink-0 py-[13px]">
          <KsuOuterLace orientation="left" />
        </div>

        <div
          className="relative min-w-0 flex-1 overflow-hidden rounded-[2px] border-[1.5px] border-[var(--tz-ink)] bg-[var(--tz-gold)]"
          style={{ boxShadow: "0 22px 54px -26px var(--tz-shadow)" }}
        >
          {/* Top border strip */}
          <div className="flex w-full">
            <div className="h-[28px] w-[28px] shrink-0 sm:h-[34px] sm:w-[34px]">
              <KsuCornerSquare />
            </div>
            <div className="h-[28px] min-w-0 flex-1 overflow-hidden sm:h-[34px]">
              <KsuCarpetBorder orientation="top" thick />
            </div>
            <div className="h-[28px] w-[28px] shrink-0 sm:h-[34px] sm:w-[34px]">
              <KsuCornerSquare />
            </div>
          </div>

          {/* Middle row */}
          <div className="flex w-full items-stretch">
            <div className="w-[22px] shrink-0 overflow-hidden sm:w-[34px]">
              <KsuCarpetBorder orientation="left" thick />
            </div>

            {/* Inner double engraved gold & slate margin */}
            <div className="min-w-0 flex-1 border-[2px] border-[var(--tz-slate-soft)] bg-[var(--tz-paper)] p-[2.5px] sm:p-[3px]">
              <div className="relative flex h-full w-full flex-col border-[1.5px] border-[var(--tz-ink)] bg-[var(--tz-slate)] p-2 sm:p-3">
                {/* Inner top scalloped Surah cartouche */}
                <div className="relative z-20 mx-auto mb-1.5 flex w-full items-center justify-center">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 280 58"
                    className="h-[44px] w-[210px] sm:h-[52px] sm:w-[260px]"
                  >
                    <path
                      d="M36 5 Q140 -2 244 5 Q260 12 270 22 L276 29 L270 36 Q260 46 244 53 Q140 60 36 53 Q20 46 10 36 L4 29 L10 22 Q20 12 36 5 Z"
                      fill={C.cartouche}
                      stroke={C.ink}
                      strokeWidth="1.6"
                    />
                    <path
                      d="M40 9 Q140 3 240 9 Q254 15 263 23 L268 29 L263 35 Q254 43 240 49 Q140 55 40 49 Q26 43 17 35 L12 29 L17 23 Q26 15 40 9 Z"
                      fill={C.paper}
                      stroke={C.goldDeep}
                      strokeWidth="1.15"
                    />
                  </svg>
                  <span
                    dir="rtl"
                    className="pointer-events-none absolute inset-0 flex items-center justify-center whitespace-nowrap font-arabic text-[clamp(18px,3.6vw,24px)] font-bold leading-none text-[var(--tz-text)]"
                  >
                    {displayTitle}
                  </span>
                </div>

                {/* Central arabesque field with 4 interlaced corner spandrels + scalloped cloud medallion */}
                <div className="relative flex flex-1 flex-col justify-center overflow-hidden border-[1.5px] border-[var(--tz-ink)] bg-[var(--tz-gold-deep)]/25 p-1.5 sm:p-2.5">
                  <KsuCornerSpandrel className="start-0 top-0" />
                  <KsuCornerSpandrel className="end-0 top-0 -scale-x-100" />
                  <KsuCornerSpandrel className="bottom-0 start-0 -scale-y-100" />
                  <KsuCornerSpandrel className="bottom-0 end-0 scale-[-1]" />

                  <div
                    className="relative z-10 mx-auto flex min-h-[300px] w-full flex-col justify-center rounded-[46%_46%_46%_46%/27%_27%_27%_27%] border-[2px] border-[var(--tz-ink)] bg-[var(--tz-paper)] px-3.5 py-6 sm:min-h-[380px] sm:px-6 sm:py-8"
                    style={{
                      boxShadow:
                        "inset 0 0 0 3px var(--tz-gold-soft), inset 0 0 0 4.5px var(--tz-slate-deep), inset 0 0 0 6.5px var(--tz-cartouche)",
                    }}
                  >
                    {children}
                  </div>
                </div>

                {/* Balanced lower pedestal crescent cartouche displaying page number */}
                <div className="relative z-20 mx-auto mt-1.5 flex items-center justify-center">
                  <svg aria-hidden="true" viewBox="0 0 180 34" className="h-[28px] w-[144px]">
                    <path
                      d="M16 3 Q90 -1 164 3 Q172 10 176 17 Q172 24 164 31 Q90 35 16 31 Q8 24 4 17 Q8 10 16 3 Z"
                      fill={C.cartouche}
                      stroke={C.ink}
                      strokeWidth="1.4"
                    />
                    <path
                      d="M22 7 Q90 3 158 7 Q165 12 168 17 Q165 22 158 27 Q90 31 22 27 Q15 22 12 17 Q15 12 22 7 Z"
                      fill={C.paper}
                      stroke={C.goldDeep}
                      strokeWidth="1"
                    />
                  </svg>
                  <span
                    className="pointer-events-none absolute inset-0 flex items-center justify-center font-body text-[12px] font-bold leading-none tabular-nums text-[var(--tz-numeral)]"
                    style={{ fontFamily: "var(--font-body)" }}
                  >
                    {digits(pageNumber, language)}
                  </span>
                </div>
              </div>
            </div>

            <div className="w-[22px] shrink-0 overflow-hidden sm:w-[34px]">
              <KsuCarpetBorder orientation="right" thick />
            </div>
          </div>

          {/* Bottom border strip */}
          <div className="flex w-full">
            <div className="h-[28px] w-[28px] shrink-0 sm:h-[34px] sm:w-[34px]">
              <KsuCornerSquare />
            </div>
            <div className="h-[28px] min-w-0 flex-1 overflow-hidden sm:h-[34px]">
              <KsuCarpetBorder orientation="bottom" thick />
            </div>
            <div className="h-[28px] w-[28px] shrink-0 sm:h-[34px] sm:w-[34px]">
              <KsuCornerSquare />
            </div>
          </div>
        </div>

        <div className="w-[13px] shrink-0 py-[13px]">
          <KsuOuterLace orientation="right" />
        </div>
      </div>

      {/* Bottom lace finial strip */}
      <div className="h-[13px] w-full px-[34px] sm:px-[47px]">
        <KsuOuterLace orientation="bottom" />
      </div>
    </div>
  );
}
