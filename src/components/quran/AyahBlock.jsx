import { memo } from "react";
import { cn } from "@/lib/utils";
import { stripAyahMarker } from "@/lib/quran";
import { usePrefs } from "@/lib/prefs";

export default memo(function AyahBlock({
  ayah,
  playing,
  selected,
  highlighted,
  showTranslation,
  tafsirText,
  fontScale,
  lineHeight,
  onSelect,
}) {
  const { t } = usePrefs();
  return (
    <article
      id={`ayah-${ayah.ayah}`}
      onClick={() => onSelect(ayah)}
      className={cn(
        "scroll-mt-24 rounded-2xl px-3 py-4 transition-colors duration-300 [content-visibility:auto] [contain-intrinsic-size:auto_140px] sm:px-4",
        selected ? "bg-secondary/70 ring-1 ring-inset" : "hover:bg-secondary/40",
        playing && !selected && "bg-gold-soft/40",
        highlighted && !selected && !playing && "bg-gold-soft/30"
      )}
      style={selected ? { boxShadow: "inset 0 0 0 1px hsl(var(--gold) / 0.5)" } : undefined}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "mt-2 flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full border text-[10px] tabular-nums",
            playing
              ? "border-transparent bg-primary text-primary-foreground"
              : "border-border/80 text-muted-foreground"
          )}
        >
          {ayah.ayah}
        </span>

        <div className="min-w-0 flex-1">
          <p
            dir="rtl"
            className="font-quran text-right text-foreground"
            style={{ fontSize: `${26 * fontScale}px`, lineHeight: lineHeight }}
          >
            {stripAyahMarker(ayah.text)}
          </p>

          {showTranslation && ayah.translation ? (
            <p className="mt-3 text-[14px] leading-relaxed text-muted-foreground">
              {ayah.translation}
            </p>
          ) : null}

          {tafsirText ? (
            <div className="mt-3 rounded-xl border border-border/60 bg-background/60 p-3">
              <p className="text-[12px] font-medium text-muted-foreground">{t("common.tafsir")}</p>
              <p dir="rtl" className="mt-2 font-arabic text-[15px] leading-loose text-foreground/90">
                {tafsirText}
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
});