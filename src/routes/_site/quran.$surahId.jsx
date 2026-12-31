import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronLeft,
  Eye,
  Headphones,
  Loader2,
  Pause,
  Play,
  Repeat,
  Settings2,
  Type,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { account } from "@/lib/account";
import { usePrefs } from "@/lib/prefs";
import { usePlayer } from "@/lib/player";
import { useAsync } from "@/lib/useAsync";
import { cachedRead } from "@/lib/offlineCache";
import { getSurahReader, listEditions } from "@/lib/server-fns";
import { stripBasmala, resolveSurahAudioItem, surahItem } from "@/lib/quran";
import { editionLabel } from "@/lib/labels";
import { isHafsCompatible, resolveReciter } from "@/lib/reciters";
import { digits } from "@/lib/format";
import { saveProgress } from "@/lib/progress";
import { cn } from "@/lib/utils";
import AyahBlock from "@/components/quran/AyahBlock";
import AyahActions from "@/components/quran/AyahActions";
import ReaderSettingsSheet from "@/components/quran/ReaderSettingsSheet";
import MushafView from "@/components/quran/MushafView";
import MushafRepeatSheet from "@/components/quran/MushafRepeatSheet";
import ReciterSelectSheet from "@/components/quran/ReciterSelectSheet";
import BottomSheet from "@/components/ui/BottomSheet";
import SelectSheet from "@/components/ui/SelectSheet";

export const Route = createFileRoute("/_site/quran/$surahId")({
  validateSearch: (search) => ({
    ayah: search.ayah ? Number(search.ayah) : undefined,
    page: search.page ? Number(search.page) : undefined,
    view: search.view === "mushaf" || search.view === "list" || search.view === "tafsir"
      ? search.view
      : undefined,
  }),
  component: ReaderPage,
});

function ReaderPage() {
  const { surahId } = Route.useParams();
  const { ayah: targetAyah, page: targetPage, view: routeView } = Route.useSearch();
  const id = Number(surahId);
  const { prefs, update } = usePrefs();
  const isAr = prefs.language !== "en";
  const player = usePlayer();
  const navigate = useNavigate();

  const [selected, setSelected] = useState(null);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [repeatOpen, setRepeatOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [barHidden, setBarHidden] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [activeMushafPage, setActiveMushafPage] = useState(targetPage || null);
  const progressRef = useRef(null);
  const savedRef = useRef("");
  const surahCacheRef = useRef(new Map());
  const selectedKeyRef = useRef("");

  const tafsirEdition = prefs.tafsir || "ar.muyassar";
  const view = routeView || prefs.quranView || "list";
  const tafsirOn = view === "tafsir";

  useEffect(() => {
    if (routeView && routeView !== prefs.quranView) {
      update({ quranView: routeView });
    }
  }, [routeView]);

  const { data: surah, loading, error, reload } = useAsync(
    () =>
      cachedRead(
        `surah.${id}.${prefs.translation}.${tafsirOn ? tafsirEdition : "none"}`,
        () =>
          getSurahReader({
            data: {
              surahId: id,
              translation: prefs.translation,
              tafsir: tafsirOn ? tafsirEdition : undefined,
            },
          })
      ),
    [id, prefs.translation, tafsirOn, tafsirEdition]
  );

  const { data: tafsirEditions } = useAsync(
    () => cachedRead("tafsir-editions", () => listEditions({ data: { type: "tafsir" } })),
    [],
    { initial: [] }
  );

  const viewSurah = useMemo(() => {
    if (!surah) return null;
    if (surah.number === 1) return surah;
    return {
      ...surah,
      ayahs: surah.ayahs
        .map((ayah) => ({ ...ayah, text: stripBasmala(ayah.text) }))
        .filter((ayah) => ayah.text.trim().length > 0),
    };
  }, [surah]);

  const surahTrack = useMemo(
    () => (surah ? surahItem(surah, prefs.reciter, prefs.downloadQuality, prefs.language) : null),
    [surah, prefs.reciter, prefs.downloadQuality, prefs.language]
  );

  useEffect(() => {
    if (!surah || !targetAyah || view === "mushaf") return undefined;
    const timer = window.setTimeout(() => {
      const node = document.getElementById(`ayah-${targetAyah}`);
      if (node) node.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 140);
    return () => window.clearTimeout(timer);
  }, [surah, targetAyah, view]);

  useEffect(() => {
    let lastY = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        const y = window.scrollY;
        const height = document.documentElement.scrollHeight - window.innerHeight;
        if (progressRef.current) {
          const pct = height > 0 ? Math.min(1, y / height) : 0;
          progressRef.current.style.transform = `scaleX(${pct})`;
        }
        if (Math.abs(y - lastY) > 18) {
          setBarHidden(y > lastY && y > 120);
          lastY = y;
        }
        ticking = false;
      });
    };
    if (progressRef.current) progressRef.current.style.transform = "scaleX(0)";
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [id]);

  // Save reading progress immediately to device-local storage.
  useEffect(() => {
    if (!surah || view === "mushaf" || typeof IntersectionObserver === "undefined") return undefined;
    const nodes = document.querySelectorAll("[data-ayah]");
    if (!nodes.length) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const visible = Number(entry.target.dataset.ayah);
          if (!visible) continue;
          const key = `${surah.number}:${visible}`;
          if (key !== savedRef.current) {
            savedRef.current = key;
            saveProgress(
              {
                kind: "quran",
                surah_id: surah.number,
                surah_name: surah.englishName,
                arabic_name: surah.name,
                ayah_number: visible,
                total_ayahs: surah.ayahCount,
              },
              true
            );
          }
        }
      },
      { rootMargin: "-220px 0px -72% 0px", threshold: 0 }
    );
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [surah, view]);

  const mushafSyncCompatible =
    player.item?.kind !== "quran" ||
    (!player.item?.ayahSystem || player.item.ayahSystem === "hafs-6236");
  const playingAyah =
    mushafSyncCompatible && player.track && player.track.surahId === id
      ? player.track.ayah
      : null;

  useEffect(() => {
    if (viewSurah?.number) {
      surahCacheRef.current.set(viewSurah.number, viewSurah);
    }
  }, [viewSurah]);

  const loadSurahById = useCallback(
    async (targetSurahId) => {
      const sId = Number(targetSurahId);
      if (surahCacheRef.current.has(sId)) return surahCacheRef.current.get(sId);
      const raw = await cachedRead(
        `surah.${sId}.${prefs.translation}.none`,
        () =>
          getSurahReader({
            data: {
              surahId: sId,
              translation: prefs.translation,
            },
          })
      );
      if (raw) {
        const cleaned =
          raw.number === 1
            ? raw
            : {
                ...raw,
                ayahs: raw.ayahs
                  .map((a) => ({ ...a, text: stripBasmala(a.text) }))
                  .filter((a) => a.text.trim().length > 0),
              };
        surahCacheRef.current.set(sId, cleaned);
        return cleaned;
      }
      return null;
    },
    [prefs.translation]
  );

  const handleSelect = useCallback(
    (picked) => {
      const sId = picked?.surah || surah?.number;
      const key = `${sId}:${picked?.ayah}`;
      selectedKeyRef.current = key;
      setSelected(picked);
      setActionsOpen(true);

      if (picked && !picked.text && sId) {
        loadSurahById(sId)
          .then((loaded) => {
            if (!loaded || selectedKeyRef.current !== key) return;
            const found = loaded.ayahs?.find((a) => a.ayah === picked.ayah);
            if (!found) return;
            setSelected((prev) => {
              if (!prev || `${prev.surah || surah?.number}:${prev.ayah}` !== key) return prev;
              return {
                ...prev,
                surahName: prev.surahName || loaded.englishName,
                arabicSurahName: prev.arabicSurahName || loaded.name,
                text: found.text,
                translation: prev.translation || found.translation || "",
              };
            });
          })
          .catch(() => {});
      }
    },
    [loadSurahById, surah?.number]
  );

  const handlePageChange = useCallback(
    (pageNum) => {
      setActiveMushafPage(pageNum);
      if (!surah) return;
      saveProgress(
        {
          kind: "quran",
          surah_id: surah.number,
          surah_name: surah.englishName,
          arabic_name: surah.name,
          ayah_number: 1,
          total_ayahs: surah.ayahCount,
          mushaf_page: pageNum,
        },
        true
      );
    },
    [surah]
  );

  const handleAction = useCallback(
    async (action, ayah) => {
      const refSurahId = ayah.surah || surah?.number;
      const refSurahName = ayah.surahName || surah?.englishName;
      let resolvedText = ayah.text;
      let resolvedTranslation = ayah.translation || "";
      let resolvedSurahName = refSurahName;
      let resolvedSurahObj = refSurahId === surah?.number ? surah : surahCacheRef.current.get(refSurahId);

      if ((!resolvedText || ((action === "listen" || action === "loop") && !resolvedSurahObj)) && refSurahId) {
        try {
          const loaded = await loadSurahById(refSurahId);
          if (loaded) {
            resolvedSurahObj = loaded;
            resolvedSurahName = resolvedSurahName || loaded.englishName;
            const found = loaded.ayahs?.find((a) => a.ayah === ayah.ayah);
            if (found) {
              resolvedText = resolvedText || found.text;
              resolvedTranslation = resolvedTranslation || found.translation || "";
            }
          }
        } catch {
          /* ignore network miss */
        }
      }

      const shareText = `${resolvedText || ""}${resolvedTranslation ? `\n\n${resolvedTranslation}` : ""}\n— ${resolvedSurahName} ${refSurahId}:${ayah.ayah}`;

      if (action === "copy") {
        await navigator.clipboard.writeText(shareText);
        toast.success(isAr ? "تم النسخ" : "Copied");
      } else if (action === "share") {
        if (navigator.share) {
          try {
            await navigator.share({ text: shareText });
          } catch {
            /* dismissed */
          }
        } else {
          await navigator.clipboard.writeText(shareText);
          toast.success(isAr ? "تم النسخ إلى الحافظة" : "Copied to clipboard");
        }
      } else if (action === "listen") {
        const targetSurahObj = resolvedSurahObj || (refSurahId === surah?.number ? surah : null);
        const targetTrack = targetSurahObj
          ? await resolveSurahAudioItem(
              targetSurahObj,
              prefs.reciter,
              prefs.downloadQuality,
              prefs.language
            )
          : null;
        if (targetTrack) {
          const startPart = Math.max(0, targetTrack.parts.findIndex((item) => item.ayah === ayah.ayah));
          player.playItem(targetTrack, startPart);
          toast.success(isAr ? "جارٍ تشغيل التلاوة" : "Playing recitation");
        } else {
          navigate({ to: "/quran/$surahId", params: { surahId: String(refSurahId) }, search: { ayah: ayah.ayah } });
        }
      } else if (action === "loop") {
        const targetSurahObj = resolvedSurahObj || (refSurahId === surah?.number ? surah : null);
        const targetTrack = targetSurahObj
          ? await resolveSurahAudioItem(
              targetSurahObj,
              prefs.reciter,
              prefs.downloadQuality,
              prefs.language
            )
          : null;
        const part = targetTrack?.parts.find((item) => item.ayah === ayah.ayah);
        if (targetTrack && part) {
          player.setLoop(true);
          player.playItem(
            {
              ...targetTrack,
              id: `${targetTrack.id}-a${ayah.ayah}`,
              title: `${targetTrack.title} · ${ayah.ayah}`,
              parts: [part],
            },
            0
          );
          toast.success(isAr ? "تكرار هذه الآية" : "Looping this ayah");
        }
      } else if (action === "bookmark") {
        await account.entities.Bookmark.create({
          kind: "ayah",
          surah_id: refSurahId,
          surah_name: resolvedSurahName,
          ayah_number: ayah.ayah,
          page: ayah.page || activeMushafPage || undefined,
          word: ayah.word || undefined,
          arabic: resolvedText || "",
          translation: resolvedTranslation || "",
          reference: `${resolvedSurahName} ${refSurahId}:${ayah.ayah}`,
        });
        toast.success(isAr ? "حُفظت في المحفوظات" : "Saved to bookmarks");
      } else if (action === "note") {
        setNoteDraft("");
        setNoteOpen(true);
        return;
      } else if (action === "tafsir") {
        update({ quranView: "tafsir" });
        toast.success(isAr ? "ظهر التفسير تحت كل آية" : "Tafsir enabled below each ayah");
      } else if (action === "hadith") {
        const term = (resolvedText || "").split(" ").slice(0, 3).join(" ");
        navigate({ to: "/search", search: { q: term } });
      } else if (action === "google") {
        const anchor = document.createElement("a");
        anchor.href = `https://www.google.com/search?q=${encodeURIComponent(`${resolvedSurahName} ${refSurahId}:${ayah.ayah} tafsir`)}`;
        anchor.target = "_blank";
        anchor.rel = "noopener noreferrer";
        anchor.click();
      } else if (action === "export") {
        const blob = new Blob([shareText], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `${resolvedSurahName}-${refSurahId}-${ayah.ayah}.txt`;
        anchor.click();
        URL.revokeObjectURL(url);
      }
      setActionsOpen(false);
    },
    [surahTrack, player, surah, activeMushafPage, update, navigate, isAr, loadSurahById, prefs.reciter, prefs.downloadQuality, prefs.language]
  );

  const saveNote = async () => {
    if (!selected) return;
    const refSurahId = selected.surah || surah.number;
    const refSurahName = selected.surahName || surah.englishName;
    await account.entities.Bookmark.create({
      kind: "ayah",
      surah_id: refSurahId,
      surah_name: refSurahName,
      ayah_number: selected.ayah,
      page: selected.page || activeMushafPage || undefined,
      word: selected.word || undefined,
      arabic: selected.text,
      translation: selected.translation || "",
      reference: `${refSurahName} ${refSurahId}:${selected.ayah}`,
      note: noteDraft.trim(),
    });
    toast.success(isAr ? "حُفظت الملاحظة" : "Note saved locally");
    setNoteOpen(false);
    setSelected(null);
  };

  if (loading && !surah) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        <p className="text-[12px] text-muted-foreground">
          {isAr ? "جارٍ فتح السورة…" : "Opening surah…"}
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background px-6 text-center">
        <p className="text-[14px]">
          {isAr ? "تعذّر تحميل هذه السورة." : "Could not load this surah."}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={reload}
            className="rounded-full bg-primary px-4 py-2 text-[12px] text-primary-foreground"
          >
            {isAr ? "أعد المحاولة" : "Retry"}
          </button>
          <Link to="/quran" className="rounded-full border border-border px-4 py-2 text-[12px]">
            {isAr ? "كل السور" : "All surahs"}
          </Link>
        </div>
      </div>
    );
  }

  if (!surah) return null;

  const readingBg = prefs.readingBackground === "sepia" ? "sepia" : undefined;
  const backgroundStyle =
    prefs.readingBackground === "sepia"
      ? undefined
      : prefs.readingBackground === "plain"
        ? { backgroundColor: "hsl(var(--background))" }
        : {
            backgroundImage:
              "radial-gradient(120% 80% at 50% 0%, hsl(var(--secondary) / 0.55), transparent 60%)",
          };

  return (
    <div className="min-h-[100dvh]" data-reading-bg={readingBg} style={backgroundStyle}>
      <div
        className="fixed inset-x-0 top-0 z-40 transition-transform duration-300"
        style={{ transform: focusMode || barHidden ? "translateY(-110%)" : "translateY(0)" }}
      >
        <div
          className="glass border-b border-border/45"
          style={{ paddingTop: "env(safe-area-inset-top)" }}
        >
          <div className={cn("mx-auto flex items-center gap-1 px-2", view === "mushaf" ? "max-w-[760px] py-1.5" : "max-w-3xl py-2.5")}>
            <Link
              to="/quran"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-secondary active:scale-95"
              aria-label={isAr ? "رجوع إلى السور" : "Back to surahs"}
            >
              <ChevronLeft className="h-5 w-5 ltr:rotate-180" strokeWidth={1.7} />
            </Link>

            <div className="min-w-0 flex-1 px-1">
              {view === "mushaf" ? (
                <p className="truncate text-[12.5px] font-medium text-muted-foreground tabular-nums">
                  {activeMushafPage
                    ? isAr
                      ? `ص ${digits(activeMushafPage, prefs.language)} · ${surah.name}`
                      : `Page ${activeMushafPage} · ${surah.englishName}`
                    : isAr
                      ? surah.name
                      : surah.englishName}
                </p>
              ) : (
                <>
                  <p className="truncate text-[13px] font-medium">
                    {isAr ? surah.name : surah.englishName}
                  </p>
                  <p className="truncate text-[11.5px] font-medium text-muted-foreground">
                    {isAr
                      ? `${digits(surah.ayahCount, prefs.language)} آية · ${surah.revelation === "Medinan" ? "مدنية" : "مكية"}`
                      : `${surah.meaning} · ${surah.revelation === "Medinan" ? "Medinan" : "Meccan"}`}
                  </p>
                </>
              )}
            </div>

            {/* Clear architectural switcher between Mushaf Edition and Flexible Reading Mode */}
            <div className="flex items-center rounded-full border border-border/70 bg-card/80 p-0.5 text-[11.5px]">
              <button
                type="button"
                onClick={() => update({ quranView: "mushaf" })}
                aria-pressed={view === "mushaf"}
                className={cn(
                  "min-h-[32px] whitespace-nowrap rounded-full px-2.5 font-medium transition",
                  view === "mushaf"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {isAr ? "مصحف" : "Mushaf"}
              </button>
              <button
                type="button"
                onClick={() => update({ quranView: view === "mushaf" ? "list" : view })}
                aria-pressed={view !== "mushaf"}
                className={cn(
                  "min-h-[32px] whitespace-nowrap rounded-full px-2.5 font-medium transition",
                  view !== "mushaf"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {isAr ? "قراءة" : "Read"}
              </button>
            </div>

            {view !== "mushaf" ? (
              <>
                <button
                  type="button"
                  onClick={() => update({ translationVisible: !prefs.translationVisible })}
                  aria-label={isAr ? "إظهار الترجمة" : "Toggle translation"}
                  aria-pressed={prefs.translationVisible}
                  className={
                    prefs.translationVisible
                      ? "flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-foreground active:scale-95"
                      : "flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground active:scale-95"
                  }
                >
                  <Type className="h-[16px] w-[16px]" strokeWidth={1.6} />
                </button>
                <button
                  type="button"
                  onClick={() => update({ quranView: tafsirOn ? "list" : "tafsir" })}
                  aria-label={isAr ? "إظهار التفسير" : "Toggle tafsir"}
                  aria-pressed={tafsirOn}
                  className={
                    tafsirOn
                      ? "flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-foreground active:scale-95"
                      : "flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground active:scale-95"
                  }
                >
                  <BookOpen className="h-[16px] w-[16px]" strokeWidth={1.6} />
                </button>
              </>
            ) : null}

            <button
              type="button"
              onClick={() => setFocusMode(true)}
              aria-label={isAr ? "وضع التركيز" : "Focus mode"}
              aria-pressed={focusMode}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-secondary active:scale-95"
            >
              <Eye className="h-[16px] w-[16px]" strokeWidth={1.6} />
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label={isAr ? "إعدادات القراءة" : "Reading settings"}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-secondary active:scale-95"
            >
              <Settings2 className="h-[16px] w-[16px]" strokeWidth={1.6} />
            </button>
          </div>
          <div className="h-[1.5px] w-full bg-transparent">
            <div
              ref={progressRef}
              className="h-full w-full"
              style={{
                transform: "scaleX(0)",
                transformOrigin: isAr ? "right" : "left",
                backgroundColor: "hsl(var(--gold))",
              }}
            />
          </div>
        </div>
      </div>

      {focusMode ? (
        <button
          type="button"
          onClick={() => setFocusMode(false)}
          aria-label={isAr ? "الخروج من وضع التركيز" : "Exit focus mode"}
          className="fixed end-4 z-40 flex h-10 items-center gap-1.5 rounded-full border border-border/60 bg-card/85 px-3.5 text-[12px] text-foreground backdrop-blur active:scale-95"
          style={{ top: "calc(0.75rem + env(safe-area-inset-top))" }}
        >
          <X className="h-3.5 w-3.5" /> {isAr ? "خروج" : "Exit"}
        </button>
      ) : null}

      <main
        className={
          view === "mushaf"
            ? focusMode
              ? "mx-auto max-w-[1280px] px-1.5 pb-16 pt-4 sm:px-4"
              : "mx-auto max-w-[1280px] px-1.5 pb-28 pt-16 sm:px-4 sm:pt-[70px]"
            : "mx-auto max-w-3xl px-2 pb-40 pt-24 sm:px-6"
        }
      >
        {view !== "mushaf" ? (
          <header className="border-b border-gold/30 px-3 pb-7 text-center">
            <p className="text-[12px] font-medium text-gold-ink tabular-nums">
              {isAr ? `سورة ${digits(surah.number, prefs.language)}` : `Surah ${surah.number}`}
              {" · "}
              {surah.revelation === "Medinan" ? (isAr ? "مدنية" : "Medinan") : (isAr ? "مكية" : "Meccan")}
              {" · "}
              {digits(surah.ayahCount, prefs.language)} {isAr ? "آية" : "ayahs"}
            </p>
            <h1 className="mt-3 font-arabic text-[clamp(30px,5.5vw,42px)] font-bold leading-tight text-foreground" dir="rtl">
              {surah.name}
            </h1>
            {isAr ? null : (
              <p className="mt-2 font-display text-[15px] text-muted-foreground">
                {surah.englishName} · {surah.meaning}
              </p>
            )}
          </header>
        ) : null}

        {/* Reciter selector sits inline in Reading mode only; in Mushaf mode it lives inside Settings so nothing competes with the Quran page. */}
        {view !== "mushaf" ? (
          <div className="mt-5 flex justify-center px-3">
            <div className="flex w-full max-w-[340px] items-center gap-1.5 rounded-xl border border-border/80 bg-card/85 py-1 ps-2.5 pe-1">
              <Headphones className="h-3.5 w-3.5 shrink-0 text-gold-ink" strokeWidth={1.6} />
              <ReciterSelectSheet
                value={prefs.reciter}
                onChange={(next) => update({ reciter: next })}
                title={isAr ? "قارئ التلاوة" : "Reciter"}
                className="border-0 bg-transparent px-1 py-1.5 text-[12.5px]"
              />
            </div>
          </div>
        ) : null}

        {view !== "mushaf" && surah.number !== 9 ? (
          <p className="mt-8 text-center font-quran text-[clamp(24px,5vw,30px)] leading-[1.9] text-foreground" dir="rtl">
            بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
          </p>
        ) : null}

        {view === "mushaf" ? (
          <MushafView
            surah={viewSurah}
            initialPage={targetPage}
            language={prefs.language}
            fontScale={prefs.fontScale}
            lineHeight={prefs.lineHeight}
            playingAyah={mushafSyncCompatible ? player.track?.ayah || null : null}
            playingSurahId={mushafSyncCompatible ? player.track?.surahId || null : null}
            nonHafsNotice={
              !mushafSyncCompatible
                ? player.item?.riwayahLabel?.[isAr ? "ar" : "en"] ||
                  resolveReciter(prefs.reciter)?.riwayahLabel?.[isAr ? "ar" : "en"] ||
                  (isAr ? "غير حفص" : "Non-Hafs")
                : !isHafsCompatible(resolveReciter(prefs.reciter)) && player.isPlaying
                  ? resolveReciter(prefs.reciter)?.riwayahLabel?.[isAr ? "ar" : "en"] || ""
                  : ""
            }
            selectionActive={actionsOpen}
            selectedVerseKey={
              selected ? `${selected.surah || surah.number}:${selected.ayah}` : ""
            }
            debugHitboxes={Boolean(prefs.debugMushafHitboxes)}
            repeatStatus={player.repeatStatus}
            onOpenRepeat={() => setRepeatOpen(true)}
            onSelect={handleSelect}
            onPageChange={handlePageChange}
          />
        ) : (
          <div className="mt-6 divide-y divide-border/40">
            {viewSurah.ayahs.map((ayah) => (
              <div key={ayah.ayah} data-ayah={ayah.ayah}>
                <AyahBlock
                  ayah={ayah}
                  playing={playingAyah === ayah.ayah && player.isPlaying}
                  selected={selected?.ayah === ayah.ayah && actionsOpen}
                  highlighted={targetAyah === ayah.ayah}
                  showTranslation={prefs.translationVisible}
                  tafsirText={tafsirOn ? ayah.tafsir : ""}
                  fontScale={prefs.fontScale}
                  lineHeight={prefs.lineHeight}
                  onSelect={handleSelect}
                />
              </div>
            ))}
          </div>
        )}

        {view !== "mushaf" ? (
          <div className="mt-10 flex items-center justify-between gap-3 px-3">
            {surah.number > 1 ? (
              <Link
                to="/quran/$surahId"
                params={{ surahId: String(surah.number - 1) }}
                className="flex min-h-11 items-center gap-1.5 rounded-full border border-border/70 px-4 py-2 text-[12px] text-muted-foreground"
              >
                <ArrowRight className="h-3.5 w-3.5 ltr:rotate-180" /> {isAr ? "السابقة" : "Previous"}
              </Link>
            ) : (
              <span />
            )}
            {surah.number < 114 ? (
              <Link
                to="/quran/$surahId"
                params={{ surahId: String(surah.number + 1) }}
                className="flex min-h-11 items-center gap-1.5 rounded-full border border-border/70 px-4 py-2 text-[12px] text-muted-foreground"
              >
                {isAr ? "التالية" : "Next"} <ArrowLeft className="h-3.5 w-3.5 ltr:rotate-180" />
              </Link>
            ) : (
              <span />
            )}
          </div>
        ) : null}
      </main>

      {/* Compact, context-aware bottom player bar */}
      {player.track && player.track.surahId === id && !focusMode ? (
        <div
          className="fixed inset-x-0 bottom-0 z-30 border-t border-border/50 bg-background/95 px-4 py-2 backdrop-blur"
          style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}
        >
          <div className="mx-auto flex max-w-[740px] items-center gap-3">
            <button
              type="button"
              onClick={player.toggle}
              aria-label={player.isPlaying ? (isAr ? "إيقاف مؤقت" : "Pause") : isAr ? "تشغيل" : "Play"}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground active:scale-95"
            >
              {player.isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <p className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-foreground">
              {isAr
                ? `الآية ${digits(player.track.ayah, prefs.language)} · ${surah.name}`
                : `Ayah ${player.track.ayah} · ${surah.englishName}`}
            </p>
            <button
              type="button"
              onClick={() => setRepeatOpen(true)}
              aria-label={isAr ? "تكرار الآيات للحفظ" : "Memorization repeat"}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-border/80 bg-card px-3 text-[12px] font-medium text-foreground transition hover:bg-secondary"
            >
              <Repeat className="h-3.5 w-3.5 text-gold-ink" />
              {player.repeatStatus
                ? `${digits(player.repeatStatus.ayahHit, prefs.language)}/${digits(player.repeatStatus.ayahRepeat, prefs.language)}`
                : isAr
                  ? "تكرار"
                  : "Repeat"}
            </button>
            <Link
              to="/player"
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-border/80 bg-card px-3.5 text-[12px] font-medium text-foreground transition hover:bg-secondary"
            >
              <Headphones className="h-3.5 w-3.5 text-gold-ink" />
              {isAr ? "المشغّل" : "Player"}
            </Link>
          </div>
        </div>
      ) : null}

      <AyahActions
        ayah={selected}
        open={actionsOpen}
        onClose={() => setActionsOpen(false)}
        onAction={handleAction}
      />

      <MushafRepeatSheet
        open={repeatOpen}
        onClose={() => setRepeatOpen(false)}
        surah={viewSurah}
        defaultFromAyah={playingAyah || targetAyah || viewSurah?.ayahs?.[0]?.ayah || 1}
        language={prefs.language}
        repeatConfig={player.repeatConfig}
        repeatStatus={player.repeatStatus}
        isPlaying={player.isPlaying}
        onTogglePlay={player.toggle}
        onStop={() => player.clearRepeat()}
        onStart={async (cfg) => {
          const maxAyah = viewSurah?.ayahCount || viewSurah?.ayahs?.length || 1;
          player.setRepeatConfig(cfg, maxAyah);
          const item = await resolveSurahAudioItem(
            viewSurah,
            prefs.reciter,
            prefs.downloadQuality,
            prefs.language
          );
          const startIdx = Math.max(0, (item?.parts || []).findIndex((p) => Number(p.ayah) === Number(cfg.fromAyah)));
          if (item) player.playItem(item, startIdx);
          toast.success(
            isAr
              ? `بدأ تكرار الآيات ${digits(cfg.fromAyah, prefs.language)}–${digits(cfg.toAyah, prefs.language)}`
              : `Repeating ayahs ${cfg.fromAyah}–${cfg.toAyah}`
          );
        }}
      />

      <BottomSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title={isAr ? "القراءة" : "Reading"}
      >
        <ReaderSettingsSheet open={settingsOpen}>
          <section>
            <p className="text-[12px] font-medium text-muted-foreground">
              {isAr ? "هيئة الصفحة" : "Page layout"}
            </p>
            <div className="mt-3 flex gap-2">
              {[
                { id: "list", ar: "آية آية", en: "Verse by verse" },
                { id: "mushaf", ar: "مصحف (604)", en: "Mushaf (604)" },
                { id: "tafsir", ar: "بالتفسير", en: "With tafsir" },
              ].map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  aria-pressed={view === mode.id}
                  onClick={() => update({ quranView: mode.id })}
                  className={
                    view === mode.id
                      ? "min-h-11 flex-1 rounded-xl border border-gold/60 bg-gold-soft/40 py-2 text-[12px] font-medium"
                      : "min-h-11 flex-1 rounded-xl border border-border/70 py-2 text-[12px] text-muted-foreground"
                  }
                >
                  {isAr ? mode.ar : mode.en}
                </button>
              ))}
            </div>
          </section>
          <section>
            <p className="text-[12px] font-medium text-muted-foreground">
              {isAr ? "قارئ التلاوة" : "Reciter"}
            </p>
            <div className="mt-2">
              <ReciterSelectSheet
                value={prefs.reciter}
                onChange={(next) => update({ reciter: next })}
                title={isAr ? "قارئ التلاوة" : "Reciter"}
              />
            </div>
          </section>
          <section>
            <p className="text-[12px] font-medium text-muted-foreground">
              {isAr ? "مصدر التفسير" : "Tafsir source"}
            </p>
            <div className="mt-2">
              <SelectSheet
                value={tafsirEdition}
                onChange={(next) => update({ tafsir: next, quranView: "tafsir" })}
                title={isAr ? "مصدر التفسير" : "Tafsir source"}
                searchable
                options={(tafsirEditions || []).map((edition) => ({
                  value: edition.id,
                  label: editionLabel(edition.id, edition.name || edition.englishName, prefs.language),
                }))}
              />
            </div>
          </section>
        </ReaderSettingsSheet>
      </BottomSheet>

      <BottomSheet
        open={noteOpen}
        onClose={() => setNoteOpen(false)}
        title={isAr ? "أضف ملاحظة" : "Add a note"}
      >
        <p dir="rtl" className="mb-3 line-clamp-3 font-quran text-[17px] leading-loose text-muted-foreground">
          {selected?.text}
        </p>
        <textarea
          value={noteDraft}
          onChange={(event) => setNoteDraft(event.target.value)}
          rows={4}
          placeholder={isAr ? "تأملك في هذه الآية…" : "Your reflection on this ayah…"}
          className="w-full resize-none rounded-2xl border border-border/70 bg-background px-4 py-3 text-[13.5px] outline-none"
        />
        <button
          type="button"
          onClick={saveNote}
          className="mt-3 min-h-11 w-full rounded-2xl bg-primary py-3 text-[13px] text-primary-foreground"
        >
          {isAr ? "حفظ الملاحظة" : "Save note"}
        </button>
      </BottomSheet>
    </div>
  );
}