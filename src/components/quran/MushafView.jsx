import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { BookOpen, ChevronLeft, ChevronRight, Repeat } from "lucide-react";
import { account } from "@/lib/account";
import { stripAyahMarker } from "@/lib/quran";
import { digits } from "@/lib/format";
import {
  MUSHAF_TOTAL_PAGES,
  clampMushafPage,
  findPageForAyah,
  findSurahStartPage,
  juzForPage,
  normalizeMushafGlyphs,
  pageForJuz,
  spreadPairForPage,
} from "@/lib/mushafModel";
import {
  loadMushafMeta,
  loadMushafPage,
  loadMushafPrintedPage,
  loadVerseToPage,
  prefetchMushafNeighbors,
} from "@/lib/mushafLoader";
import { CrimsonRibbonBookmark } from "@/components/quran/MushafIlluminatedFrame";
import MushafPage from "@/components/quran/MushafPage";
import { cn } from "@/lib/utils";

// Canonical 604-page printed Madinah Mushaf viewer.
// Renders authentic 456x672 page artwork inside fixed 475x690 leaf proportions
// with percentage-scaled transparent multi-line ayah hitboxes overlaid cleanly on top.
// Desktop (>= 1024px) displays a proportional 950x690 RTL two-page open book spread
// (odd right, even left) with the interactive crimson silk ribbon bookmark at the spine.
export default function MushafView({
  surah,
  initialPage,
  language = "ar",
  fontScale = 1,
  lineHeight = 2.0,
  playingAyah,
  playingSurahId,
  nonHafsNotice = "",
  selectionActive = false,
  selectedVerseKey = "",
  debugHitboxes = false,
  repeatStatus = null,
  onOpenRepeat,
  onSelect,
  onPageChange,
}) {
  const isAr = language !== "en";
  const [meta, setMeta] = useState([]);
  const [verseMap, setVerseMap] = useState([]);
  const [pageNumber, setPageNumber] = useState(() =>
    clampMushafPage(initialPage || surah?.ayahs?.[0]?.page || 1)
  );
  // Start false so SSR and first client render always match cleanly.
  const [isDesktopSpread, setIsDesktopSpread] = useState(false);

  const [pagesByNum, setPagesByNum] = useState({});
  const [loadingPages, setLoadingPages] = useState(() => new Set());
  const [failedPages, setFailedPages] = useState(() => new Set());
  const [offlineFallback, setOfflineFallback] = useState(false);
  const [textFallbackPages, setTextFallbackPages] = useState({});

  const [bookmarkedPages, setBookmarkedPages] = useState(() => new Map());
  const [jumpOpen, setJumpOpen] = useState(false);
  const [jumpTab, setJumpTab] = useState("page");
  const [jumpPageInput, setJumpPageInput] = useState(String(pageNumber));
  const [localSelectedVerseKey, setLocalSelectedVerseKey] = useState("");
  const touchStartXRef = useRef(null);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return undefined;
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsDesktopSpread(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);

  // Load saved Mushaf page ribbon bookmarks from device-local IndexedDB store.
  useEffect(() => {
    let active = true;
    account.entities.Bookmark.filter({ kind: "mushaf-page" })
      .then((rows) => {
        if (!active || !Array.isArray(rows)) return;
        const map = new Map();
        for (const row of rows) {
          const p = Number(row.page);
          if (p >= 1 && p <= MUSHAF_TOTAL_PAGES) map.set(p, row.id);
        }
        setBookmarkedPages(map);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectionActive) setLocalSelectedVerseKey("");
  }, [selectionActive]);

  useEffect(() => {
    if (playingAyah) setLocalSelectedVerseKey("");
  }, [playingAyah, playingSurahId]);

  // Load 114-surah metadata & verse-to-page index once.
  useEffect(() => {
    let active = true;
    Promise.all([loadMushafMeta(), loadVerseToPage()])
      .then(([m, v]) => {
        if (!active) return;
        setMeta(m);
        setVerseMap(v);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Sync page when initialPage or surah changes explicitly.
  useEffect(() => {
    if (initialPage) {
      setPageNumber(clampMushafPage(initialPage));
      return;
    }
    if (meta.length && surah?.number) {
      setPageNumber(findSurahStartPage(meta, surah.number));
    } else if (surah?.ayahs?.[0]?.page) {
      setPageNumber(clampMushafPage(surah.ayahs[0].page));
    }
  }, [initialPage, surah?.number, meta.length]);

  const spreadPages = useMemo(() => {
    if (!isDesktopSpread) return [pageNumber];
    const [odd, even] = spreadPairForPage(pageNumber);
    return odd === even ? [odd] : [odd, even];
  }, [isDesktopSpread, pageNumber]);

  const spreadKey = spreadPages.join("-");

  const fetchSpreadPages = useCallback(
    (targets) => {
      const controller = new AbortController();
      setOfflineFallback(false);
      setLoadingPages((prev) => {
        const next = new Set(prev);
        targets.forEach((p) => next.add(p));
        return next;
      });
      setFailedPages((prev) => {
        const next = new Set(prev);
        targets.forEach((p) => next.delete(p));
        return next;
      });

      Promise.allSettled(
        targets.map((p) => loadMushafPrintedPage(p, { signal: controller.signal }))
      ).then((results) => {
        if (controller.signal.aborted) return;
        const resolvedMap = {};
        const nextFailed = [];

        results.forEach((res, idx) => {
          const p = targets[idx];
          if (res.status === "fulfilled" && res.value) {
            resolvedMap[p] = res.value;
          } else {
            nextFailed.push(p);
          }
        });

        setPagesByNum((prev) => ({ ...prev, ...resolvedMap }));
        setLoadingPages((prev) => {
          const next = new Set(prev);
          targets.forEach((p) => next.delete(p));
          return next;
        });
        if (nextFailed.length) {
          setFailedPages((prev) => {
            const next = new Set(prev);
            nextFailed.forEach((p) => next.add(p));
            return next;
          });
        }

        if (Object.keys(resolvedMap).length === 0 && nextFailed.length > 0) {
          // Graceful offline fallback using cached structured text or surah.ayahs
          Promise.allSettled(targets.map((p) => loadMushafPage(p))).then((textResults) => {
            const fbMap = {};
            textResults.forEach((res, idx) => {
              if (res.status === "fulfilled" && res.value) fbMap[targets[idx]] = res.value;
            });
            if (Object.keys(fbMap).length > 0) setTextFallbackPages((prev) => ({ ...prev, ...fbMap }));
            if (Object.keys(fbMap).length > 0 || surah?.ayahs?.length) {
              setOfflineFallback(true);
            }
          });
          return;
        }

        onPageChange?.(pageNumber);
        prefetchMushafNeighbors(targets[0]);
        const lastTarget = targets[targets.length - 1];
        if (lastTarget !== targets[0]) prefetchMushafNeighbors(lastTarget);
      });

      return () => controller.abort();
    },
    [onPageChange, pageNumber, surah?.ayahs?.length]
  );

  useEffect(() => {
    const targets = spreadKey.split("-").map(Number).filter(Boolean);
    return fetchSpreadPages(targets);
  }, [spreadKey]);

  // Auto-turn page when audio moves to an ayah on another canonical page.
  useEffect(() => {
    const activeSurah = playingSurahId || surah?.number;
    if (!playingAyah || !activeSurah || !verseMap.length) return;
    const targetPage = findPageForAyah(verseMap, activeSurah, playingAyah);
    if (targetPage && !spreadPages.includes(targetPage)) {
      setPageNumber(targetPage);
    }
  }, [playingAyah, playingSurahId, surah?.number, verseMap, spreadPages]);

  const metaByNumber = useMemo(() => {
    const map = new Map();
    for (const item of meta) map.set(Number(item.id), item);
    return map;
  }, [meta]);

  const goToPage = useCallback((next) => {
    const safe = clampMushafPage(next);
    setPageNumber(safe);
    setJumpPageInput(String(safe));
    setLocalSelectedVerseKey("");
  }, []);

  const stepAmount = isDesktopSpread ? 2 : 1;
  const canGoPrev = spreadPages[0] > 1;
  const canGoNext = spreadPages[spreadPages.length - 1] < MUSHAF_TOTAL_PAGES;

  const goPrev = () => {
    if (!canGoPrev) return;
    const next = isDesktopSpread ? Math.max(1, spreadPages[0] - 2) : pageNumber - 1;
    goToPage(next);
  };
  const goNext = () => {
    if (!canGoNext) return;
    const next = isDesktopSpread
      ? Math.min(MUSHAF_TOTAL_PAGES, spreadPages[0] + 2)
      : pageNumber + 1;
    goToPage(next);
  };

  // Toggle the crimson silk ribbon bookmark on the active spread (anchored on its first/odd page).
  const bookmarkAnchorPage = spreadPages[0];
  const isSpreadBookmarked = spreadPages.some((p) => bookmarkedPages.has(p));

  const toggleRibbonBookmark = async () => {
    const existingEntry = spreadPages.find((p) => bookmarkedPages.has(p));
    if (existingEntry) {
      const idToDelete = bookmarkedPages.get(existingEntry);
      setBookmarkedPages((prev) => {
        const next = new Map(prev);
        next.delete(existingEntry);
        return next;
      });
      if (idToDelete) {
        await account.entities.Bookmark.delete(idToDelete).catch(() => {});
      }
      return;
    }
    const pData = pagesByNum[bookmarkAnchorPage];
    const firstSurahNum = pData?.surahNumbers?.[0] || surah?.number || 1;
    const firstSurahMeta = metaByNumber.get(firstSurahNum);
    const created = await account.entities.Bookmark.create({
      kind: "mushaf-page",
      page: bookmarkAnchorPage,
      surahId: firstSurahNum,
      surahName: firstSurahMeta?.name || surah?.name || "",
      englishName: firstSurahMeta?.transliteration || surah?.englishName || "",
      ayah: pData?.firstAyah?.ayah || 1,
      title: isAr
        ? `ص ${digits(bookmarkAnchorPage, language)} · ${firstSurahMeta?.name || surah?.name || ""}`
        : `Page ${bookmarkAnchorPage} · ${firstSurahMeta?.transliteration || surah?.englishName || ""}`,
      text: "",
      ref: `/quran/${firstSurahNum}?view=mushaf&page=${bookmarkAnchorPage}`,
    }).catch(() => null);
    if (created?.id) {
      setBookmarkedPages((prev) => {
        const next = new Map(prev);
        next.set(bookmarkAnchorPage, created.id);
        return next;
      });
    }
  };

  // Swipe gestures tuned for RTL Mushaf reading (swipe right = next, swipe left = previous).
  const onTouchStart = (event) => {
    touchStartXRef.current = event.changedTouches?.[0]?.clientX ?? null;
  };
  const onTouchEnd = (event) => {
    if (touchStartXRef.current === null) return;
    const dx =
      (event.changedTouches?.[0]?.clientX ?? touchStartXRef.current) - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(dx) < 56) return;
    if (dx > 0 && canGoNext) goNext();
    if (dx < 0 && canGoPrev) goPrev();
  };

  const handleAyahTap = useCallback(
    ({ pageNumber: tappedPage, surah: areaSurah, ayah: areaAyah, verseKey }) => {
      setLocalSelectedVerseKey(verseKey);
      const matchedAyah =
        surah?.number === areaSurah
          ? surah.ayahs?.find((a) => a.ayah === areaAyah)
          : null;
      const surahMeta = metaByNumber.get(areaSurah);
      onSelect?.({
        ayah: areaAyah,
        surah: areaSurah,
        surahName:
          surahMeta?.transliteration ||
          (areaSurah === surah?.number ? surah?.englishName : `Surah ${areaSurah}`),
        arabicSurahName:
          surahMeta?.name || (areaSurah === surah?.number ? surah?.name : ""),
        page: tappedPage,
        text: matchedAyah?.text || "",
        translation: matchedAyah?.translation || "",
      });
    },
    [metaByNumber, onSelect, surah]
  );

  const activeSurahForPlay = playingSurahId || surah?.number;
  const playingVerseKey =
    playingAyah && activeSurahForPlay ? `${activeSurahForPlay}:${playingAyah}` : "";
  const activeSelectedVerseKey = selectionActive
    ? selectedVerseKey || localSelectedVerseKey
    : "";

  // Offline text fallback grouped by page when printed images aren't cached yet.
  const fallbackPages = useMemo(() => {
    if (!offlineFallback) return [];
    const loadedTexts = spreadPages.map((p) => textFallbackPages[p]).filter(Boolean);
    if (loadedTexts.length > 0) {
      return loadedTexts.map((tp) => ({
        page: tp.page,
        juz: tp.juz,
        ayahs: tp.verses.map((v) => ({
          surah: v.surah_number,
          ayah: v.ayah_number,
          text: v.text,
        })),
      }));
    }
    if (!surah?.ayahs?.length) return [];
    const groups = new Map();
    for (const ayah of surah.ayahs) {
      const key = ayah.page || 1;
      if (!groups.has(key)) groups.set(key, { page: key, juz: ayah.juz || 1, ayahs: [] });
      groups.get(key).ayahs.push({ ...ayah, surah: surah.number });
    }
    return Array.from(groups.values());
  }, [offlineFallback, spreadPages, textFallbackPages, surah]);

  const renderControls = () => (
    <div className="mx-auto mt-3 max-w-[970px] space-y-3 px-2">
      <div className="flex items-center justify-between gap-2 text-[12.5px]">
        <button
          type="button"
          onClick={goPrev}
          disabled={!canGoPrev}
          className="inline-flex min-h-[42px] items-center gap-1 whitespace-nowrap px-2.5 text-muted-foreground transition hover:text-foreground disabled:opacity-30"
        >
          <ChevronRight className="h-4 w-4" strokeWidth={1.6} />
          {isAr
            ? stepAmount === 2
              ? "صفحتان سابقتان"
              : "السابقة"
            : stepAmount === 2
              ? "Prev spread"
              : "Prev"}
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setJumpPageInput(String(pageNumber));
              setJumpOpen((open) => !open);
            }}
            aria-expanded={jumpOpen}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-3 text-center text-[12px] font-medium tabular-nums text-muted-foreground transition hover:bg-secondary/70 hover:text-foreground"
          >
            <span className="text-foreground">
              {isAr ? "ص" : "p."}{" "}
              {spreadPages.length === 2
                ? `${digits(spreadPages[0], language)}–${digits(spreadPages[1], language)}`
                : digits(spreadPages[0], language)}
            </span>
            <span className="opacity-45">/</span>
            <span>{digits(MUSHAF_TOTAL_PAGES, language)}</span>
            <span className="opacity-40">·</span>
            <span>
              {isAr ? "الجزء" : "Juz"} {digits(juzForPage(spreadPages[0]), language)}
            </span>
          </button>

          {onOpenRepeat ? (
            <button
              type="button"
              onClick={onOpenRepeat}
              className={cn(
                "inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[12px] font-medium transition",
                repeatStatus
                  ? "border-gold/70 bg-gold-soft/45 text-foreground"
                  : "border-border/75 bg-card/85 text-muted-foreground hover:text-foreground"
              )}
            >
              <Repeat className="h-3.5 w-3.5" strokeWidth={1.7} />
              {repeatStatus ? (
                <span className="tabular-nums">
                  {isAr
                    ? `آية ${digits(repeatStatus.ayah, language)} · ${digits(repeatStatus.ayahHit, language)}/${digits(repeatStatus.ayahRepeat, language)}`
                    : `Ayah ${repeatStatus.ayah} · ${repeatStatus.ayahHit}/${repeatStatus.ayahRepeat}`}
                </span>
              ) : isAr ? (
                "تكرار"
              ) : (
                "Repeat"
              )}
            </button>
          ) : null}
        </div>

        <button
          type="button"
          onClick={goNext}
          disabled={!canGoNext}
          className="inline-flex min-h-[42px] items-center gap-1 whitespace-nowrap px-2.5 text-muted-foreground transition hover:text-foreground disabled:opacity-30"
        >
          {isAr
            ? stepAmount === 2
              ? "صفحتان تاليتان"
              : "التالية"
            : stepAmount === 2
              ? "Next spread"
              : "Next"}
          <ChevronLeft className="h-4 w-4" strokeWidth={1.6} />
        </button>
      </div>

      {jumpOpen ? (
        <div className="mx-auto max-w-[680px] rounded-xl border border-border/80 bg-card p-3.5 shadow-sm">
          <div className="mb-3 flex gap-1.5">
            {[
              { id: "page", ar: "صفحة (1-604)", en: "Page (1–604)" },
              { id: "juz", ar: "جزء (1-30)", en: "Juz (1–30)" },
              { id: "surah", ar: "سورة (1-114)", en: "Surah (1–114)" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={jumpTab === tab.id}
                onClick={() => setJumpTab(tab.id)}
                className={
                  jumpTab === tab.id
                    ? "min-h-10 flex-1 rounded-lg border border-gold/60 bg-gold-soft/40 px-2 text-[11.5px] font-medium"
                    : "min-h-10 flex-1 rounded-lg border border-border/60 px-2 text-[11.5px] text-muted-foreground"
                }
              >
                {isAr ? tab.ar : tab.en}
              </button>
            ))}
          </div>

          {jumpTab === "page" ? (
            <form
              className="flex items-center gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                goToPage(Number(jumpPageInput));
                setJumpOpen(false);
              }}
            >
              <label htmlFor="mushaf-page-jump" className="flex-1 text-[12px] text-muted-foreground">
                {isAr ? "انتقل إلى صفحة المصحف" : "Jump to Mushaf page"}
              </label>
              <input
                id="mushaf-page-jump"
                type="number"
                inputMode="numeric"
                min={1}
                max={MUSHAF_TOTAL_PAGES}
                value={jumpPageInput}
                onChange={(event) => setJumpPageInput(event.target.value)}
                className="h-10 w-20 rounded-lg border border-border bg-background px-2 text-center text-[15px] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
              <button
                type="submit"
                className="min-h-10 rounded-lg bg-primary px-4 text-[12px] font-medium text-primary-foreground active:scale-95"
              >
                {isAr ? "اذهب" : "Go"}
              </button>
            </form>
          ) : null}

          {jumpTab === "juz" ? (
            <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-10">
              {Array.from({ length: 30 }, (_, idx) => idx + 1).map((j) => {
                const active = juzForPage(spreadPages[0]) === j;
                return (
                  <button
                    key={j}
                    type="button"
                    onClick={() => {
                      goToPage(pageForJuz(j));
                      setJumpOpen(false);
                    }}
                    className={
                      active
                        ? "min-h-10 rounded-lg border border-gold/60 bg-gold-soft/40 text-[12px] font-medium tabular-nums"
                        : "min-h-10 rounded-lg border border-border/60 text-[12px] tabular-nums text-muted-foreground hover:text-foreground"
                    }
                  >
                    {digits(j, language)}
                  </button>
                );
              })}
            </div>
          ) : null}

          {jumpTab === "surah" ? (
            <div className="max-h-56 space-y-1 overflow-y-auto pe-1">
              {meta.map((item) => {
                const active = spreadPages.some((p) =>
                  pagesByNum[p]?.surahNumbers?.includes(Number(item.id))
                );
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      goToPage(item.start_page);
                      setJumpOpen(false);
                    }}
                    className={cn(
                      "flex min-h-10 w-full items-center justify-between rounded-lg px-3 text-[12.5px] transition hover:bg-secondary",
                      active && "bg-gold-soft/35 font-medium"
                    )}
                  >
                    <span>
                      {digits(item.id, language)}. {isAr ? item.name : item.transliteration}
                    </span>
                    <span className="text-[11px] tabular-nums text-muted-foreground">
                      {isAr ? "ص" : "p."} {digits(item.start_page, language)}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );

  if (offlineFallback) {
    return (
      <div className="tazhib-scope mt-2 space-y-4">
        <div className="mx-auto flex max-w-[680px] flex-wrap items-center justify-between gap-2 rounded-lg border border-gold/40 bg-gold-soft/30 px-4 py-2.5 text-[12px] text-foreground">
          <span className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 shrink-0 text-gold" />
            {isAr
              ? "صور صفحات المصحف غير محفوظة محليًا الآن — يُعرض النص المتاح دون اتصال."
              : "Printed Mushaf page images aren't cached offline — showing cached text."}
          </span>
          <Link
            to="/settings"
            hash="offline"
            className="font-medium text-primary underline underline-offset-4"
          >
            {isAr ? "تنزيل المصحف" : "Download Mushaf"}
          </Link>
        </div>

        {fallbackPages.map((p) => (
          <div
            key={p.page}
            className="mx-auto max-w-[680px] rounded-md border border-[var(--tz-gold-deep)]/40 bg-[var(--tz-paper)] px-5 py-6 shadow-sm"
          >
            <div className="mb-3 flex items-center justify-between text-[11.5px] text-[var(--tz-numeral)]">
              <span>{isAr ? `الجزء ${digits(p.juz, language)}` : `Juz ${p.juz}`}</span>
              <span>{isAr ? `ص ${digits(p.page, language)}` : `Page ${p.page}`}</span>
            </div>
            <article
              dir="rtl"
              className="text-justify font-quran text-[var(--tz-text)] [text-align-last:center]"
              style={{ fontSize: `${Math.round(24 * fontScale)}px`, lineHeight }}
            >
              {p.ayahs.map((ayah) => (
                <span
                  key={`${ayah.surah}-${ayah.ayah}`}
                  onClick={() =>
                    onSelect?.({ ...ayah, surah: ayah.surah || surah?.number, page: p.page })
                  }
                  className="cursor-pointer rounded-sm px-0.5 hover:bg-[var(--tz-hover-bg)]"
                >
                  {normalizeMushafGlyphs(stripAyahMarker(ayah.text))} ﴿{digits(ayah.ayah, language)}﴾{" "}
                </span>
              ))}
            </article>
          </div>
        ))}
        {renderControls()}
      </div>
    );
  }

  const isPair = spreadPages.length === 2;
  const bookmarkLabel = isSpreadBookmarked
    ? isAr
      ? "إزالة علامة التوقف"
      : "Remove ribbon bookmark"
    : isAr
      ? "وضع علامة التوقف الحمراء"
      : "Place crimson ribbon bookmark";

  return (
    <div
      className="tazhib-scope mt-1"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {nonHafsNotice ? (
        <p className="mx-auto mb-2.5 max-w-[740px] rounded-full border border-gold/45 bg-gold-soft/35 px-3.5 py-1.5 text-center text-[11.5px] font-medium text-gold-ink">
          {isAr
            ? `تلاوة برواية ${nonHafsNotice} — تم إيقاف المزامنة التلقائية مع صفحات مصحف حفص لاختلاف الترقيم`
            : `Playing ${nonHafsNotice} — Hafs Mushaf page auto-sync paused due to verse-numbering differences`}
        </p>
      ) : null}

      {/* Open-book spread wrapper: RTL places odd page on the right, even page on the left */}
      <div
        dir="rtl"
        className={cn(
          "relative mx-auto flex w-full items-stretch justify-center",
          isPair ? "max-w-[970px] px-3 sm:px-5" : "max-w-[475px] px-2 sm:px-4"
        )}
      >
        {/* Interactive Crimson Silk Ribbon Bookmark perched cleanly at the top center spine */}
        <div
          className={cn(
            "absolute left-1/2 z-30 -translate-x-1/2",
            isPair ? "top-0" : "top-[1px]"
          )}
        >
          <CrimsonRibbonBookmark
            bookmarked={isSpreadBookmarked}
            onToggle={toggleRibbonBookmark}
            label={bookmarkLabel}
          />
        </div>

        {isPair ? (
          <div className="relative flex w-full items-stretch">
            {/* Right leaf (Odd page — RTL start) */}
            <div className="relative min-w-0 flex-1">
              <MushafPage
                pageNumber={spreadPages[0]}
                pageData={pagesByNum[spreadPages[0]]}
                language={language}
                selectedVerseKey={activeSelectedVerseKey}
                playingVerseKey={playingVerseKey}
                debugHitboxes={debugHitboxes}
                isLoading={loadingPages.has(spreadPages[0])}
                isError={failedPages.has(spreadPages[0])}
                onAyahSelect={handleAyahTap}
                onRetry={(p) => fetchSpreadPages([p])}
              />
            </div>

            {/* Subtle realistic open-book center spine gutter crease */}
            <div
              aria-hidden="true"
              className="pointer-events-none relative w-[10px] shrink-0"
              style={{
                background:
                  "linear-gradient(to left, transparent 0%, var(--tz-gutter-b) 25%, var(--tz-gutter-a) 50%, var(--tz-gutter-b) 75%, transparent 100%)",
              }}
            />

            {/* Left leaf (Even page — RTL end) */}
            <div className="relative min-w-0 flex-1">
              <MushafPage
                pageNumber={spreadPages[1]}
                pageData={pagesByNum[spreadPages[1]]}
                language={language}
                selectedVerseKey={activeSelectedVerseKey}
                playingVerseKey={playingVerseKey}
                debugHitboxes={debugHitboxes}
                isLoading={loadingPages.has(spreadPages[1])}
                isError={failedPages.has(spreadPages[1])}
                onAyahSelect={handleAyahTap}
                onRetry={(p) => fetchSpreadPages([p])}
              />
            </div>
          </div>
        ) : (
          <div className="w-full">
            <MushafPage
              pageNumber={spreadPages[0]}
              pageData={pagesByNum[spreadPages[0]]}
              language={language}
              selectedVerseKey={activeSelectedVerseKey}
              playingVerseKey={playingVerseKey}
              debugHitboxes={debugHitboxes}
              isLoading={loadingPages.has(spreadPages[0])}
              isError={failedPages.has(spreadPages[0])}
              onAyahSelect={handleAyahTap}
              onRetry={(p) => fetchSpreadPages([p])}
            />
          </div>
        )}
      </div>

      {renderControls()}
    </div>
  );
}
