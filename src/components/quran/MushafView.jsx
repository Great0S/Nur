import { useCallback, useEffect, useMemo, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { stripAyahMarker } from "@/lib/quran";
import { digits } from "@/lib/format";
import { AyahRosette, CornerFiligree, SurahCartouche } from "@/components/ui/IslamicPatterns";
import { cn } from "@/lib/utils";

// Authentic printed Madinah Mushaf experience:
// - Double-framed gold border with corner arabesque filigree
// - Surah title cartouche + running Juz & Mushaf page headers
// - Octagonal Ayah-end rosette markers
// - True RTL-native horizontal page-turn carousel (via embla-carousel-react) OR continuous scroll
export default function MushafView({
  surah,
  language = "ar",
  fontScale = 1,
  lineHeight = 2.15,
  playingAyah,
  mushafMode = "paged",
  onSelect,
}) {
  const isAr = language === "ar";
  const [jumpOpen, setJumpOpen] = useState(false);
  const [jumpValue, setJumpValue] = useState("");

  // Group ayahs by source-provided page within the loaded surah excerpt.
  const pages = useMemo(() => {
    const groups = new Map();
    for (const ayah of surah.ayahs || []) {
      const key = ayah.page || 1;
      if (!groups.has(key)) groups.set(key, { page: key, juz: ayah.juz || 1, ayahs: [] });
      groups.get(key).ayahs.push(ayah);
    }
    return Array.from(groups.values());
  }, [surah.ayahs]);

  const [emblaRef, emblaApi] = useEmblaCarousel({
    direction: "rtl",
    align: "start",
    containScroll: "trimSnaps",
    dragFree: false,
  });

  const [pageIdx, setPageIdx] = useState(0);

  const onSlideSelect = useCallback(() => {
    if (!emblaApi) return;
    setPageIdx(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return undefined;
    onSlideSelect();
    emblaApi.on("select", onSlideSelect);
    emblaApi.on("reInit", onSlideSelect);
    return () => {
      emblaApi.off("select", onSlideSelect);
      emblaApi.off("reInit", onSlideSelect);
    };
  }, [emblaApi, onSlideSelect]);

  // Reset to first page when switching surahs.
  useEffect(() => {
    setPageIdx(0);
    emblaApi?.scrollTo(0, true);
  }, [surah.number, emblaApi]);

  // Auto-turn page when recited ayah moves onto another Mushaf page.
  useEffect(() => {
    if (mushafMode !== "paged" || !emblaApi || !playingAyah) return;
    const targetIdx = pages.findIndex((p) => p.ayahs.some((a) => a.ayah === playingAyah));
    if (targetIdx >= 0 && targetIdx !== pageIdx) {
      emblaApi.scrollTo(targetIdx);
    }
  }, [playingAyah, mushafMode, emblaApi, pages, pageIdx]);

  const showBasmalaHeader = surah.number !== 1 && surah.number !== 9;

  const renderPage = (page, index) => (
    <div
      key={page.page}
      className="mushaf-paper relative overflow-hidden rounded-[22px] border border-gold/45 p-3 shadow-[0_24px_60px_-36px_hsl(var(--foreground)/0.28)] sm:rounded-[26px] sm:p-5"
    >
      {/* Subtle double-ruled inner frame like a printed Mushaf */}
      <div className="relative rounded-[14px] border border-gold/30 px-4 py-5 sm:px-8 sm:py-7">
        <CornerFiligree className="absolute -start-px -top-px rtl:-scale-x-100" />
        <CornerFiligree className="absolute -end-px -top-px ltr:-scale-x-100" />
        <CornerFiligree className="absolute -bottom-px -start-px -scale-y-100 rtl:-scale-x-100" />
        <CornerFiligree className="absolute -bottom-px -end-px -scale-y-100 ltr:-scale-x-100" />

        {/* Subtle center book-spine depth shadow on wide viewports */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 start-0 w-5 bg-gradient-to-e from-black/[0.06] to-transparent sm:w-9 dark:from-black/25"
        />

        {/* Running book header */}
        <div className="flex items-center justify-between border-b border-gold/25 pb-2.5 text-[11.5px] font-medium text-muted-foreground">
          <span>
            {isAr ? "الجزء" : "Juz"} {digits(page.juz, language)}
          </span>
          <span className="font-quran text-[15px] text-foreground">{surah.name}</span>
          <span>
            {isAr ? "ص" : "p."} {digits(page.page, language)}
          </span>
        </div>

        {/* Surah Cartouche & Basmala on the opening page */}
        {index === 0 ? (
          <div className="mt-3">
            <SurahCartouche
              name={surah.name}
              number={surah.number}
              revelation={surah.revelation}
              ayahCount={surah.ayahCount}
              language={language}
            />
            {showBasmalaHeader ? (
              <p
                dir="rtl"
                className="my-4 text-center font-quran text-[clamp(22px,6vw,29px)] text-foreground/95"
              >
                بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
              </p>
            ) : null}
          </div>
        ) : null}

        {/* Authentic justified Quranic text flow */}
        <article
          dir="rtl"
          className="mt-5 select-text text-justify font-quran text-foreground [text-align-last:center]"
          style={{
            fontSize: `${Math.round(25 * fontScale)}px`,
            lineHeight,
          }}
        >
          {page.ayahs.map((ayah) => {
            const playing = playingAyah === ayah.ayah;
            return (
              <span
                key={ayah.ayah}
                id={`ayah-${ayah.ayah}`}
                data-ayah={ayah.ayah}
                onClick={() => {
                  if (window.getSelection?.()?.toString().trim()) return;
                  onSelect(ayah);
                }}
                className={cn(
                  "scroll-mt-24 cursor-pointer rounded-md px-0.5 transition-colors duration-200 hover:bg-gold-soft/45",
                  playing && "bg-gold-soft/75 ring-1 ring-gold/40"
                )}
                aria-label={isAr ? `الآية ${digits(ayah.ayah, language)}` : `Ayah ${ayah.ayah}`}
                aria-current={playing ? "location" : undefined}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onSelect(ayah);
                  }
                }}
              >
                {stripAyahMarker(ayah.text)}
                <AyahRosette number={ayah.ayah} language={language} active={playing} />{" "}
              </span>
            );
          })}
        </article>

        {/* Running page footer */}
        <div className="mt-6 flex items-center justify-center gap-3 border-t border-gold/25 pt-3">
          <span className="h-px w-8 bg-gold/40" />
          <span className="text-[11.5px] font-medium tabular-nums text-muted-foreground">
            {digits(page.page, language)}
          </span>
          <span className="h-px w-8 bg-gold/40" />
        </div>
      </div>
    </div>
  );

  if (mushafMode === "scroll" || pages.length <= 1) {
    return (
      <div className="mt-6 space-y-5">
        {pages.map((page, idx) => renderPage(page, idx))}
      </div>
    );
  }

  return (
    <div className="mt-6">
      <div ref={emblaRef} className="overflow-hidden" dir="rtl">
        <div className="flex">
          {pages.map((page, idx) => (
            <div key={page.page} className="min-w-0 shrink-0 grow-0 basis-full px-0.5">
              {renderPage(page, idx)}
            </div>
          ))}
        </div>
      </div>

      {/* Physical page turn controls */}
      <div className="mt-4 flex items-center justify-between gap-3 px-1">
        <button
          type="button"
          onClick={() => emblaApi?.scrollPrev()}
          disabled={pageIdx <= 0}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-border/70 bg-card px-4 text-[12.5px] font-medium text-foreground transition hover:bg-secondary active:scale-95 disabled:opacity-40"
        >
          <ChevronRight className="h-4 w-4" strokeWidth={1.7} />
          {isAr ? "السابقة" : "Prev page"}
        </button>

        <button
          type="button"
          onClick={() => {
            setJumpValue(String(pages[pageIdx]?.page ?? 1));
            setJumpOpen((open) => !open);
          }}
          aria-expanded={jumpOpen}
          className="min-h-11 min-w-[72px] rounded-xl px-2 text-center text-[12px] font-medium tabular-nums text-muted-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        >
          {isAr ? "ص" : "p."} {digits(pages[pageIdx]?.page ?? 1, language)}
          <span className="block text-[10px] opacity-70">{digits(pageIdx + 1, language)} / {digits(pages.length, language)}</span>
        </button>

        <button
          type="button"
          onClick={() => emblaApi?.scrollNext()}
          disabled={pageIdx >= pages.length - 1}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-border/70 bg-card px-4 text-[12.5px] font-medium text-foreground transition hover:bg-secondary active:scale-95 disabled:opacity-40"
        >
          {isAr ? "التالية" : "Next page"}
          <ChevronLeft className="h-4 w-4" strokeWidth={1.7} />
        </button>
      </div>
      {jumpOpen ? (
        <form
          className="mt-3 flex items-center gap-2 rounded-2xl border-border/70 bg-card p-3"
          onSubmit={(event) => {
            event.preventDefault();
            const targetPage = Number(jumpValue);
            const exactIndex = pages.findIndex((item) => item.page === targetPage);
            const targetIndex = exactIndex >= 0
              ? exactIndex
              : pages.reduce((nearest, item, index) =>
                Math.abs(item.page - targetPage) < Math.abs(pages[nearest].page - targetPage) ? index : nearest, 0);
            emblaApi?.scrollTo(targetIndex);
            setJumpOpen(false);
          }}
        >
          <label htmlFor="mushaf-page-jump" className="flex-1 text-[12px] text-muted-foreground">
            {isAr ? "اذهب إلى صفحة ضمن السورة" : "Go to a page in this surah"}
          </label>
          <input
            id="mushaf-page-jump"
            type="number"
            inputMode="numeric"
            min={pages[0]?.page || 1}
            max={pages[pages.length - 1]?.page || 604}
            value={jumpValue}
            onChange={(event) => setJumpValue(event.target.value)}
            className="h-11 w-20 rounded-xl border-border bg-background px-2 text-center text-[16px] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          />
          <button type="submit" className="min-h-11 rounded-xl bg-primary px-3 text-[12px] font-medium text-primary-foreground active:scale-95">
            {isAr ? "اذهب" : "Go"}
          </button>
        </form>
      ) : null}
    </div>
  );
}
