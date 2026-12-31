import { useEffect, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { digits } from "@/lib/format";
import { hitboxStylePercent } from "@/lib/mushafHitboxes";
import { cn } from "@/lib/utils";

// Renders a single canonical Madinah Mushaf page as an authentic printed 456x672 PNG
// inside a proportional 475x690 outer leaf, with percentage-scaled multi-line clickable
// ayah hitboxes overlaid cleanly on top of the image viewport (455x670).
export default function MushafPage({
  pageNumber,
  pageData,
  language = "ar",
  selectedVerseKey = "",
  playingVerseKey = "",
  debugHitboxes = false,
  onAyahSelect,
  onRetry,
  isLoading = false,
  isError = false,
}) {
  const isAr = language !== "en";
  const [hoveredVerseKey, setHoveredVerseKey] = useState("");
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
    setHoveredVerseKey("");
  }, [pageNumber, pageData?.imageSrc]);

  const showErrorState = isError || imgFailed;

  return (
    <article
      className="mushaf-page-leaf"
      data-mushaf-page={pageNumber}
      aria-label={isAr ? `صفحة المصحف ${digits(pageNumber, language)}` : `Mushaf page ${pageNumber}`}
    >
      <div className="mushaf-page-image-area">
        {showErrorState ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center text-[var(--tz-numeral)]">
            <p className="text-[13px] font-medium">
              {isAr
                ? `تعذّر تحميل صفحة المصحف ${digits(pageNumber, language)}`
                : `Could not load Mushaf page ${pageNumber}`}
            </p>
            {onRetry ? (
              <button
                type="button"
                onClick={() => {
                  setImgFailed(false);
                  onRetry(pageNumber);
                }}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--tz-gold-deep)]/50 bg-[var(--tz-cartouche)] px-4 text-[12px] font-medium text-[var(--tz-text)] transition hover:bg-[var(--tz-gold-soft)]/50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {isAr ? "أعد المحاولة" : "Retry"}
              </button>
            ) : null}
          </div>
        ) : pageData?.imageSrc ? (
          <>
            <img
              className="mushaf-page-image"
              src={pageData.imageSrc}
              alt={isAr ? `صفحة المصحف الشريف ${digits(pageNumber, language)}` : `Mushaf page ${pageNumber}`}
              width={456}
              height={672}
              draggable={false}
              loading="eager"
              decoding="async"
              onError={() => setImgFailed(true)}
            />

            {Array.isArray(pageData.hitboxes)
              ? pageData.hitboxes.map((area) => {
                  const isSelected = Boolean(selectedVerseKey) && area.verseKey === selectedVerseKey;
                  const isPlaying = Boolean(playingVerseKey) && area.verseKey === playingVerseKey;
                  const isHovered = Boolean(hoveredVerseKey) && area.verseKey === hoveredVerseKey;

                  return (
                    <button
                      key={area.id}
                      type="button"
                      data-hitbox-id={area.id}
                      data-verse-key={area.verseKey}
                      data-surah={area.surah}
                      data-ayah={area.ayah}
                      className={cn(
                        "mushaf-ayah-hitbox",
                        isHovered && "is-hovered",
                        isPlaying && "is-playing",
                        isSelected && "is-selected",
                        debugHitboxes && "show-debug"
                      )}
                      style={hitboxStylePercent(area)}
                      onMouseEnter={() => setHoveredVerseKey(area.verseKey)}
                      onMouseLeave={() =>
                        setHoveredVerseKey((prev) => (prev === area.verseKey ? "" : prev))
                      }
                      onFocus={() => setHoveredVerseKey(area.verseKey)}
                      onBlur={() =>
                        setHoveredVerseKey((prev) => (prev === area.verseKey ? "" : prev))
                      }
                      onClick={() =>
                        onAyahSelect?.({
                          pageNumber,
                          surah: area.surah,
                          ayah: area.ayah,
                          verseKey: area.verseKey,
                        })
                      }
                      aria-label={
                        isAr
                          ? `سورة ${digits(area.surah, language)} آية ${digits(area.ayah, language)}`
                          : `Surah ${area.surah}, Ayah ${area.ayah}`
                      }
                      aria-pressed={isSelected}
                    />
                  );
                })
              : null}
          </>
        ) : (
          <div className="shimmer flex h-full w-full flex-col items-center justify-center gap-2 rounded-sm text-[var(--tz-numeral)]">
            {isLoading ? <Loader2 className="h-5 w-5 animate-spin opacity-75" /> : null}
            <span className="text-[12px] opacity-80">
              {isAr
                ? `صفحة ${digits(pageNumber, language)}`
                : `Page ${pageNumber}`}
            </span>
          </div>
        )}
      </div>
    </article>
  );
}
