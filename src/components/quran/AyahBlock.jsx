import { memo } from "react";
import { cn } from "@/lib/utils";
import { stripAyahMarker } from "@/lib/quran";
import { usePrefs } from "@/lib/prefs";
import { digits } from "@/lib/format";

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
  const { t, prefs } = usePrefs();
  return (
    <article
      id={`ayah-${ayah.ayah}`}
      onClick={() => onSelect(ayah)}
      className={cn(
        "scroll-mt-24 cursor-pointer rounded-xl px-3 py-6 transition-colors duration-200 [content-visibility:auto] [contain-intrinsic-size:auto_150px] sm:px-5",
        selected ? "bg-gold-soft/35 ring-1 ring-inset ring-gold/55" : "hover:bg-secondary/45",
        playing && !selected && "bg-gold-soft/28",
        highlighted && !selected && !playing && "bg-gold-soft/22"
      )}
    >
      <div className="flex items-start gap-4">
        <span
          className={cn(
            "mt-2 flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full border text-[11px] font-medium tabular-nums",
            playing
              ? "border-primary bg-primary text-primary-foreground"
              : "border-gold/40 bg-gold-soft/15 text-gold-ink"
          )}
        >
          {digits(ayah.ayah, prefs.language)}
        </span>

        <div className="min-w-0 flex-1">
          <p
            dir="rtl"
            className="font-quran text-right text-foreground"
            style={{ fontSize: `${Math.round(28 * fontScale)}px`, lineHeight: Math.max(1.9, lineHeight) }}
          >
            {stripAyahMarker(ayah.text)}
          </p>

          {showTranslation && ayah.translation ? (
            <p className="mt-4 max-w-[68ch] text-[15px] leading-[1.75] text-muted-foreground">
              {ayah.translation}
            </p>
          ) : null}

          {tafsirText ? (
            <div className="mt-4 border-t border-gold/25 pt-3.5">
              <p className="text-[12px] font-medium text-gold-ink">{t("common.tafsir")}</p>
              <p dir="rtl" className="mt-2 font-arabic text-[20px] leading-[1.9] text-foreground/90">
                {tafsirText}
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
});