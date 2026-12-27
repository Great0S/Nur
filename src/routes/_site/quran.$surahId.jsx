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
  Settings2,
  Sparkles,
  Type,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { account } from "@/lib/account";
import { useAuth } from "@/lib/AuthContext";
import { usePrefs } from "@/lib/prefs";
import { usePlayer } from "@/lib/player";
import { useAsync } from "@/lib/useAsync";
import { cachedRead } from "@/lib/offlineCache";
import { getSurahReader, listEditions } from "@/lib/server-fns";
import { stripBasmala, surahItem } from "@/lib/quran";
import { editionLabel } from "@/lib/labels";
import { reciterOptions } from "@/lib/reciters";
import { digits } from "@/lib/format";
import { saveProgress } from "@/lib/progress";
import AyahBlock from "@/components/quran/AyahBlock";
import AyahActions from "@/components/quran/AyahActions";
import ReaderSettingsSheet from "@/components/quran/ReaderSettingsSheet";
import MushafView from "@/components/quran/MushafView";
import BottomSheet from "@/components/ui/BottomSheet";
import SelectSheet from "@/components/ui/SelectSheet";

export const Route = createFileRoute("/_site/quran/$surahId")({
  validateSearch: (search) => ({ ayah: search.ayah ? Number(search.ayah) : undefined }),
  component: ReaderPage,
});

function ReaderPage() {
  const { surahId } = Route.useParams();
  const { ayah: targetAyah } = Route.useSearch();
  const id = Number(surahId);
  const { prefs, update } = usePrefs();
  const { isAuthenticated } = useAuth();
  const player = usePlayer();
  const navigate = useNavigate();

  const [selected, setSelected] = useState(null);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [barHidden, setBarHidden] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const progressRef = useRef(null);
  const [currentAyah, setCurrentAyah] = useState(1);
  const savedRef = useRef("");

  const tafsirEdition = prefs.tafsir || "ar.muyassar";
  const view = prefs.quranView || "list";
  const tafsirOn = view === "tafsir";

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

  // The basmala is printed once above every surah except Al-Fatiha, where it IS
  // ayah 1 and must stay selectable, playable, and bookmarkable.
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
    if (!surah || !targetAyah) return undefined;
    const timer = window.setTimeout(() => {
      const node = document.getElementById(`ayah-${targetAyah}`);
      if (node) node.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 140);
    return () => window.clearTimeout(timer);
  }, [surah, targetAyah]);

  useEffect(() => {
    let lastY = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        const y = window.scrollY;
        const height = document.documentElement.scrollHeight - window.innerHeight;
        // Drive the progress bar by ref: setState here re-rendered all ayahs
        // on every scroll frame. transform (not width) avoids layout work.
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

  // Track the ayah under the probe line with an observer; saves are keyed by
  // surah+ayah so navigating to another surah never inherits a stale guard.
  useEffect(() => {
    if (!surah || typeof IntersectionObserver === "undefined") return undefined;
    const nodes = document.querySelectorAll("[data-ayah]");
    if (!nodes.length) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const visible = Number(entry.target.dataset.ayah);
          if (!visible) continue;
          setCurrentAyah(visible);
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
              isAuthenticated
            );
          }
        }
      },
      { rootMargin: "-220px 0px -72% 0px", threshold: 0 }
    );
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [surah, isAuthenticated]);

  const playingAyah =
    player.track && player.track.surahId === id ? player.track.ayah : null;

  // Stable callback identity so memoized AyahBlock rows do not re-render when
  // unrelated reader state (scroll bar, settings sheets) changes.
  const handleSelect = useCallback((picked) => {
    setSelected(picked);
    setActionsOpen(true);
  }, []);

  const handleAction = useCallback(
    async (action, ayah) => {
      const shareText = `${ayah.text}\n\n${ayah.translation}\n— ${surah?.englishName} ${surah?.number}:${ayah.ayah}`;
      if (action === "copy") {
        await navigator.clipboard.writeText(shareText);
        toast.success("تم النسخ");
      } else if (action === "share") {
        if (navigator.share) {
          try {
            await navigator.share({ text: shareText });
          } catch {
            /* dismissed */
          }
        } else {
          await navigator.clipboard.writeText(shareText);
          toast.success("تم النسخ إلى الحافظة");
        }
      } else if (action === "listen") {
        const startPart = surahTrack
          ? Math.max(0, surahTrack.parts.findIndex((item) => item.ayah === ayah.ayah))
          : 0;
        player.playItem(surahTrack, startPart);
        toast.success("جارٍ تشغيل التلاوة");
      } else if (action === "loop") {
        const part = surahTrack?.parts.find((item) => item.ayah === ayah.ayah);
        if (part) {
          player.setLoop(true);
          player.playItem(
            {
              ...surahTrack,
              id: `${surahTrack.id}-a${ayah.ayah}`,
              title: `${surahTrack.title} · ${ayah.ayah}`,
              parts: [part],
            },
            0
          );
          toast.success("تكرار هذه الآية");
        }
      } else if (action === "bookmark") {
        if (!isAuthenticated) {
          toast.error("سجّل الدخول لحفظ الآيات");
        } else {
          await account.entities.Bookmark.create({
            kind: "ayah",
            surah_id: surah.number,
            surah_name: surah.englishName,
            ayah_number: ayah.ayah,
            arabic: ayah.text,
            translation: ayah.translation,
            reference: `${surah.englishName} ${surah.number}:${ayah.ayah}`,
          });
          toast.success("حُفظت في المحفوظات");
        }
      } else if (action === "note") {
        setNoteDraft("");
        setNoteOpen(true);
        return;
      } else if (action === "tafsir") {
        update({ quranView: "tafsir" });
        toast.success("ظهر التفسير تحت كل آية");
      } else if (action === "hadith") {
        const term = (ayah.text || "").split(" ").slice(0, 3).join(" ");
        navigate({ to: "/search", search: { q: term } });
      } else if (action === "google") {
        window.open(
          `https://www.google.com/search?q=${encodeURIComponent(`${surah?.englishName} ${surah?.number}:${ayah.ayah} tafsir`)}`,
          "_blank",
          "noopener"
        );
      } else if (action === "export") {
        const blob = new Blob([shareText], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `${surah?.englishName}-${surah?.number}-${ayah.ayah}.txt`;
        anchor.click();
        URL.revokeObjectURL(url);
      }
      setActionsOpen(false);
    },
    [surahTrack, player, surah, isAuthenticated, update]
  );

  const saveNote = async () => {
    if (!selected) return;
    if (!isAuthenticated) {
      toast.error("سجّل الدخول لحفظ الملاحظات");
      return;
    }
    await account.entities.Bookmark.create({
      kind: "ayah",
      surah_id: surah.number,
      surah_name: surah.englishName,
      ayah_number: selected.ayah,
      arabic: selected.text,
      translation: selected.translation,
      reference: `${surah.englishName} ${surah.number}:${selected.ayah}`,
      note: noteDraft.trim(),
    });
    toast.success("حُفظت الملاحظة");
    setNoteOpen(false);
    setSelected(null);
  };

  if (loading && !surah) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        <p className="text-[12px] text-muted-foreground">جارٍ فتح السورة…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background px-6 text-center">
        <p className="text-[14px]">تعذّر تحميل هذه السورة.</p>
        <div className="flex gap-2">
          <button type="button" onClick={reload} className="rounded-full bg-primary px-4 py-2 text-[12px] text-primary-foreground">
            أعد المحاولة
          </button>
          <Link to="/quran" className="rounded-full border border-border px-4 py-2 text-[12px]">
            كل السور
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
          className="glass border-b border-border/50"
          style={{ paddingTop: "env(safe-area-inset-top)" }}
        >
          <div className="mx-auto flex max-w-3xl items-center gap-1 px-2 py-2.5">
            <Link
              to="/quran"
              className="flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition hover:bg-secondary active:scale-95"
              aria-label="رجوع إلى السور"
            >
              <ChevronLeft className="h-5 w-5 ltr:rotate-180" strokeWidth={1.7} />
            </Link>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium">
                {prefs.language === "ar" ? surah.name : surah.englishName}
              </p>
              <p className="truncate text-[12px] font-medium text-muted-foreground">
                {prefs.language === "ar"
                  ? `${digits(surah.ayahCount, prefs.language)} آية · ${surah.revelation === "Medinan" ? "مدنية" : "مكية"}`
                  : `${surah.meaning} · ${surah.revelation === "Medinan" ? "Medinan" : "Meccan"}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => update({ translationVisible: !prefs.translationVisible })}
              aria-label="إظهار الترجمة"
              aria-pressed={prefs.translationVisible}
              className={
                prefs.translationVisible
                  ? "flex h-11 w-11 items-center justify-center rounded-full bg-secondary text-foreground active:scale-95"
                  : "flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground active:scale-95"
              }
            >
              <Type className="h-[17px] w-[17px]" strokeWidth={1.6} />
            </button>
            <button
              type="button"
              onClick={() => update({ quranView: tafsirOn ? "list" : "tafsir" })}
              aria-label="إظهار التفسير"
              aria-pressed={tafsirOn}
              className={
                tafsirOn
                  ? "flex h-11 w-11 items-center justify-center rounded-full bg-secondary text-foreground active:scale-95"
                  : "flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground active:scale-95"
              }
            >
              <BookOpen className="h-[17px] w-[17px]" strokeWidth={1.6} />
            </button>
            <button
              type="button"
              onClick={() => setFocusMode(true)}
              aria-label="وضع التركيز"
              aria-pressed={focusMode}
              className="flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground active:scale-95"
            >
              <Eye className="h-[17px] w-[17px]" strokeWidth={1.6} />
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="إعدادات القراءة"
              className="flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground active:scale-95"
            >
              <Settings2 className="h-[17px] w-[17px]" strokeWidth={1.6} />
            </button>
          </div>
          <div className="h-[2px] w-full bg-transparent">
            <div
              ref={progressRef}
              className="h-full w-full"
              style={{
                transform: "scaleX(0)",
                transformOrigin: prefs.language === "ar" ? "right" : "left",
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
          aria-label="الخروج من وضع التركيز"
          className="fixed end-4 z-40 flex h-11 items-center gap-1.5 rounded-full border border-border/60 bg-card/85 px-4 text-[12px] text-foreground backdrop-blur active:scale-95"
          style={{ top: "calc(0.75rem + env(safe-area-inset-top))" }}
        >
          <X className="h-4 w-4" /> خروج
        </button>
      ) : null}

      <main className="mx-auto max-w-3xl px-2 pb-40 pt-24 sm:px-4">
        <header className="px-3 text-center">
          <p className="text-[12px] font-medium text-muted-foreground">
            سورة {surah.number}
          </p>
          <h1 className="mt-3 font-quran text-[30px] leading-tight" dir="rtl">
            {surah.name}
          </h1>
          {prefs.language === "ar" ? null : (
            <p className="mt-2 text-[13px] text-muted-foreground">
              {surah.englishName} · {surah.meaning}
            </p>
          )}
        </header>

        <div className="mt-5 flex justify-center px-3">
          <div className="flex w-full max-w-[330px] items-center gap-1.5 rounded-full border border-border/60 bg-card/60 py-1 ps-2 pe-1">
            <Headphones className="h-3.5 w-3.5 shrink-0 text-muted-foreground" strokeWidth={1.6} />
            <SelectSheet
              value={prefs.reciter}
              onChange={(next) => update({ reciter: next })}
              title="قارئ التلاوة"
              searchable
              className="border-0 bg-transparent px-1 py-1.5 text-[12px]"
              options={reciterOptions(prefs.language)}
            />
          </div>
        </div>

        {surah.number !== 9 ? (
          <p className="mt-8 text-center font-quran text-[22px]" dir="rtl">
            بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
          </p>
        ) : null}

        {view === "mushaf" ? (
          <MushafView
            surah={viewSurah}
            language={prefs.language}
            fontScale={prefs.fontScale}
            lineHeight={prefs.lineHeight}
            playingAyah={playingAyah}
            onSelect={handleSelect}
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

        <div className="mt-10 flex items-center justify-between gap-3 px-3">
          {surah.number > 1 ? (
            <Link
              to="/quran/$surahId"
              params={{ surahId: String(surah.number - 1) }}
              className="flex items-center gap-1.5 rounded-full border border-border/70 px-4 py-2 text-[12px] text-muted-foreground"
            >
              <ArrowRight className="h-3.5 w-3.5" /> السابقة
            </Link>
          ) : (
            <span />
          )}
          {surah.number < 114 ? (
            <Link
              to="/quran/$surahId"
              params={{ surahId: String(surah.number + 1) }}
              className="flex items-center gap-1.5 rounded-full border border-border/70 px-4 py-2 text-[12px] text-muted-foreground"
            >
              التالية <ArrowLeft className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <span />
          )}
        </div>
      </main>

      {player.track && player.track.surahId === id && !focusMode ? (
        <div
          className="fixed inset-x-0 bottom-0 z-30 border-t border-border/50 bg-background/95 px-4 pt-3 backdrop-blur"
          style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
        >
          <div className="mx-auto flex max-w-3xl items-center gap-3">
            <button
              type="button"
              onClick={player.toggle}
              aria-label={player.isPlaying ? "إيقاف مؤقت" : "تشغيل"}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground active:scale-95"
            >
              {player.isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-medium">
                الآية {digits(player.track.ayah, prefs.language)} · {surah.name}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">تلاوة متزامنة مع الآيات</p>
            </div>
            <Link
              to="/player"
              className="flex min-h-[44px] items-center gap-1.5 rounded-full bg-primary px-4 text-[12px] text-primary-foreground active:scale-95"
            >
              <Sparkles className="h-3.5 w-3.5" /> المشغّل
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

      <BottomSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} title="القراءة">
        <ReaderSettingsSheet open={settingsOpen}>
          <section>
            <p className="text-[12px] font-medium text-muted-foreground">هيئة الصفحة</p>
            <div className="mt-3 flex gap-2">
              {[
                { id: "list", label: "آية آية" },
                { id: "mushaf", label: "مصحف" },
                { id: "tafsir", label: "بالتفسير" },
              ].map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => update({ quranView: mode.id })}
                  className={
                    view === mode.id
                      ? "flex-1 rounded-xl border border-gold/60 bg-gold-soft/40 py-2 text-[12px]"
                      : "flex-1 rounded-xl border border-border/70 py-2 text-[12px] text-muted-foreground"
                  }
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </section>
          <section>
            <p className="text-[12px] font-medium text-muted-foreground">مصدر التفسير</p>
            <div className="mt-2">
              <SelectSheet
                value={tafsirEdition}
                onChange={(next) => update({ tafsir: next, quranView: "tafsir" })}
                title="مصدر التفسير"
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

      <BottomSheet open={noteOpen} onClose={() => setNoteOpen(false)} title="أضف ملاحظة">
        <p dir="rtl" className="mb-3 line-clamp-3 font-quran text-[17px] leading-loose text-muted-foreground">
          {selected?.text}
        </p>
        <textarea
          value={noteDraft}
          onChange={(event) => setNoteDraft(event.target.value)}
          rows={4}
          placeholder="تأملك في هذه الآية…"
          className="w-full resize-none rounded-2xl border border-border/70 bg-background px-4 py-3 text-[13.5px] outline-none"
        />
        <button
          type="button"
          onClick={saveNote}
          className="mt-3 w-full rounded-2xl bg-primary py-3 text-[13px] text-primary-foreground"
        >
          حفظ الملاحظة
        </button>
      </BottomSheet>
    </div>
  );
}