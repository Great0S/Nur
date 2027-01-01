import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BookMarked, ChevronLeft, Copy, Loader2, Share2, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { account } from "@/lib/account";
import { useAsync } from "@/lib/useAsync";
import { cachedRead } from "@/lib/offlineCache";
import { getHadithSection } from "@/lib/server-fns";
import { saveProgress } from "@/lib/progress";
import { speak, stopSpeaking } from "@/lib/speech";
import { collectionLabel, sectionLabel } from "@/lib/hadith";
import { gradeLabel, scholarLabel } from "@/lib/labels";
import { digits } from "@/lib/format";
import { usePrefs } from "@/lib/prefs";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_site/hadith/$collection/$section")({
  validateSearch: (search) => ({ hadith: search.hadith ? Number(search.hadith) : undefined }),
  component: HadithSectionPage,
});

function IconButton({ children, onClick, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-secondary hover:text-foreground active:scale-95"
    >
      {children}
    </button>
  );
}

function HadithSectionPage() {
  const { collection, section } = Route.useParams();
  const { hadith: targetHadith } = Route.useSearch();
  const { prefs, update } = usePrefs();
  const isAr = prefs.language !== "en";
  const view = prefs.hadithView || "cards";
  const [speaking, setSpeaking] = useState(null);
  const savedRef = useRef("");

  const { data, loading, error, reload } = useAsync(
    () =>
      cachedRead(`hadith.${collection}.${section}`, () =>
        getHadithSection({ data: { collection, section: Number(section) } })
      ),
    [collection, section]
  );

  useEffect(() => {
    const saveKey = `${collection}:${section}`;
    if (!data || savedRef.current === saveKey) return;
    savedRef.current = saveKey;
    saveProgress(
      {
        kind: "hadith",
        collection,
        collection_name: collectionLabel(collection, data.collectionName),
        section: Number(section),
        section_name: sectionLabel(collection, Number(section), data.sectionName, "ar"),
        hadith_number: data.hadiths?.[0]?.number,
      },
      true
    );
  }, [data, collection, section]);

  useEffect(() => {
    if (!data || !targetHadith) return undefined;
    const timer = window.setTimeout(() => {
      const node = document.getElementById(`hadith-${targetHadith}`);
      if (node) node.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 140);
    return () => window.clearTimeout(timer);
  }, [data, targetHadith]);

  const copy = async (hadith) => {
    const text = `${hadith.arabic || hadith.text}\n\n— ${collectionLabel(collection, data.collectionName, prefs.language)} · ${hadith.number}`;
    await navigator.clipboard.writeText(text);
    toast.success(isAr ? "تم النسخ" : "Copied");
  };

  const share = async (hadith) => {
    const text = `${hadith.arabic || hadith.text}\n\n— ${collectionLabel(collection, data.collectionName, prefs.language)} · ${hadith.number}`;
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch {
        /* dismissed */
      }
    }
    await navigator.clipboard.writeText(text);
    toast.success(isAr ? "تم النسخ إلى الحافظة" : "Copied to clipboard");
  };

  const bookmark = async (hadith) => {
    try {
      await account.entities.Bookmark.create({
        kind: "hadith",
        collection,
        hadith_number: hadith.number,
        translation: hadith.text,
        arabic: hadith.arabic,
        reference: `${collectionLabel(collection, data.collectionName, prefs.language)} · ${hadith.number}`,
      });
      toast.success(isAr ? "حُفظ في المحفوظات" : "Saved to bookmarks");
    } catch {
      toast.error(isAr ? "تعذّر الحفظ" : "Could not save hadith");
    }
  };

  useEffect(() => () => stopSpeaking(), [collection, section]);

  const listen = (hadith) => {
    if (speaking === hadith.number) {
      stopSpeaking();
      setSpeaking(null);
      return;
    }
    const useArabic = Boolean(hadith.arabic && view !== "english");
    const targetText = useArabic ? hadith.arabic : hadith.text || hadith.arabic;
    const targetLang = useArabic ? "ar-SA" : "en-US";
    const ok = speak(targetText, targetLang, () => setSpeaking(null), {
      voiceURI: prefs.hadithVoiceURI || "",
      voice: useArabic ? prefs.ttsVoiceAr || "supertonic-3-int8:M1" : prefs.ttsVoiceEn || "supertonic-3-int8:M1",
      rate: Number(prefs.ttsSpeed || prefs.hadithSpeechRate) || 1,
      pitch: Number(prefs.hadithSpeechPitch) || 1,
      hadithMeta: { collection, hadithId: hadith.number },
      allowSystemFallback: prefs.ttsAutoFallback !== false,
      onQuranPause: (pauseInfo) => {
        setSpeaking(null);
        const ayahText = pauseInfo?.segment?.text || "";
        const ref = pauseInfo?.segment?.ref;
        toast.info(
          isAr
            ? `توقّفت القراءة عند آية قرآنية${ayahText ? `: «${ayahText.slice(0, 48)}…»` : ""}. يُرجى الاستماع للآية بصوت القارئ.`
            : `Paused at quoted Quranic ayah${ayahText ? `: "${ayahText.slice(0, 48)}..."` : ""}. Play via a Quran reciter instead.`,
          {
            duration: 9000,
            action: ref
              ? {
                  label: isAr ? "تشغيل القارئ" : "Open Reciter",
                  onClick: () => {
                    window.location.href = `/quran/${ref.surah}?ayah=${ref.ayah}`;
                  },
                }
              : pauseInfo?.resumeRemaining
                ? {
                    label: isAr ? "تجاوز الآية وأكمل" : "Skip ayah & continue",
                    onClick: () => {
                      setSpeaking(hadith.number);
                      pauseInfo.resumeRemaining();
                    },
                  }
                : undefined,
          }
        );
      },
      onError: (err) => {
        setSpeaking(null);
        toast.error(err?.message || (isAr ? "تعذّرت القراءة الصوتية" : "Narration failed"));
      },
    });
    if (ok) setSpeaking(hadith.number);
    else toast.error(isAr ? "القراءة الصوتية غير متاحة على هذا الجهاز" : "Speech is unavailable on this device");
  };

  const modes = [
    { id: "cards", ar: "بطاقات", en: "Editorial" },
    { id: "arabic", ar: "المتن وحده", en: "Arabic only" },
    { id: "plain", ar: "مسترسل", en: "Continuous" },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-32 pt-6 sm:px-6 lg:px-10 lg:pb-20 lg:pt-10">
      <Link
        to="/hadith/$collection"
        params={{ collection }}
        className="inline-flex min-h-[40px] items-center gap-1.5 text-[12.5px] font-medium text-muted-foreground transition hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
        <span>{collectionLabel(collection, data?.collectionName, prefs.language)}</span>
      </Link>

      <div className="mt-4 grid items-start gap-8 lg:grid-cols-12 lg:gap-10">
        {/* Main Reading Flow */}
        <div className="lg:col-span-8">
          <header className="border-b border-border/75 pb-6">
            <h1 className="font-arabic text-[clamp(26px,4.5vw,36px)] font-bold leading-snug text-foreground">
              {sectionLabel(collection, Number(section), data?.sectionName, prefs.language) || (isAr ? "باب" : "Chapter")}
            </h1>
            <p className="mt-1.5 text-[13px] text-muted-foreground tabular-nums">
              {digits(data?.hadiths?.length || 0, prefs.language)} {isAr ? "حديثًا" : "narrations"}
            </p>
            <div className="mt-4 inline-flex items-center gap-1 rounded-xl border border-border/80 bg-secondary/60 p-1">
              {modes.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  aria-pressed={view === mode.id}
                  onClick={() => update({ hadithView: mode.id })}
                  className={cn(
                    "min-h-[38px] whitespace-nowrap rounded-lg px-3.5 text-[12.5px] font-medium transition-colors",
                    view === mode.id
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {isAr ? mode.ar : mode.en}
                </button>
              ))}
            </div>
          </header>

          {loading && !data ? (
            <div className="mt-10 flex items-center gap-2 text-[13px] text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-gold" />
              <span>{isAr ? "جارٍ فتح الباب…" : "Opening chapter…"}</span>
            </div>
          ) : error ? (
            <div className="mt-8 border-y border-border/80 py-10 text-center">
              <p className="text-[14px] text-muted-foreground">
                {isAr ? "تعذّر تحميل هذا الباب." : "Could not load this chapter."}
              </p>
              <button
                type="button"
                onClick={reload}
                className="mt-4 min-h-[44px] rounded-xl bg-primary px-5 text-[13px] font-medium text-primary-foreground"
              >
                {isAr ? "أعد المحاولة" : "Retry"}
              </button>
            </div>
          ) : (
            <div className={view === "plain" ? "mt-2 divide-y divide-border/70" : "mt-6 space-y-5"}>
              {(data?.hadiths || []).map((hadith) => (
                <article
                  key={hadith.number}
                  id={`hadith-${hadith.number}`}
                  className={cn(
                    "scroll-mt-24",
                    view === "plain"
                      ? "py-6"
                      : "rounded-[18px] border border-border/80 bg-card p-5 sm:p-6",
                    targetHadith === hadith.number && "ring-1 ring-gold/70"
                  )}
                >
                  <div className="flex items-center justify-between gap-2 border-b border-border/55 pb-2.5">
                    <span className="text-[12px] font-medium tabular-nums text-gold-ink">
                      {isAr ? `حديث ${digits(hadith.number, prefs.language)}` : `Hadith ${hadith.number}`}
                    </span>
                    <div className="flex items-center">
                      <IconButton onClick={() => listen(hadith)} label={isAr ? "استمع" : "Listen"}>
                        <Volume2
                          className={cn("h-4 w-4", speaking === hadith.number && "text-gold-ink")}
                          strokeWidth={1.6}
                        />
                      </IconButton>
                      <IconButton onClick={() => copy(hadith)} label={isAr ? "نسخ" : "Copy"}>
                        <Copy className="h-4 w-4" strokeWidth={1.6} />
                      </IconButton>
                      <IconButton onClick={() => share(hadith)} label={isAr ? "مشاركة" : "Share"}>
                        <Share2 className="h-4 w-4" strokeWidth={1.6} />
                      </IconButton>
                      <IconButton onClick={() => bookmark(hadith)} label={isAr ? "حفظ" : "Bookmark"}>
                        <BookMarked className="h-4 w-4" strokeWidth={1.6} />
                      </IconButton>
                    </div>
                  </div>

                  {hadith.arabic ? (
                    <p
                      dir="rtl"
                      className={cn(
                        "mt-5 font-arabic text-foreground",
                        view === "arabic" ? "text-[24px] leading-[1.95]" : "text-[21px] leading-[1.9]"
                      )}
                    >
                      {hadith.arabic}
                    </p>
                  ) : null}

                  {view === "arabic" ? null : (
                    <p className="mt-4 max-w-[68ch] text-[15px] leading-[1.75] text-muted-foreground">
                      {hadith.text}
                    </p>
                  )}

                  {view !== "arabic" ? (
                    <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-border/50 pt-3 text-[12px] text-muted-foreground">
                      <span className="tabular-nums">
                        {collectionLabel(collection, data.collectionName, prefs.language)} · {digits(hadith.number, prefs.language)}
                      </span>
                      {hadith.grades.map((grade, index) => (
                        <span key={`${grade.scholar}-${index}`} className="font-medium text-gold-ink">
                          <span aria-hidden="true" className="me-2 text-border">·</span>
                          {gradeLabel(grade.grade, prefs.language)}
                          {grade.scholar ? ` (${scholarLabel(grade.scholar, prefs.language)})` : ""}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </article>
              ))}
            </div>
          )}
        </div>

        {/* Sticky Desktop Chapter Info Rail */}
        <aside className="hidden space-y-5 lg:sticky lg:top-8 lg:block lg:col-span-4">
          <div className="border-y border-gold/35 py-5">
            <p className="text-[12px] font-medium text-gold-ink">
              {isAr ? "المصدر" : "Source Collection"}
            </p>
            <p className="mt-1.5 font-arabic text-[22px] font-bold text-foreground">
              {collectionLabel(collection, data?.collectionName, prefs.language)}
            </p>
            <p className="mt-1 text-[13px] text-muted-foreground tabular-nums">
              {isAr ? `الباب ${digits(section, prefs.language)}` : `Chapter ${section}`}
            </p>
          </div>
          <p className="text-[12.5px] leading-relaxed text-muted-foreground">
            {isAr
              ? "تُحفظ الأحاديث في رفّك المحلي على هذا الجهاز مباشرة دون حاجة لتسجيل الدخول."
              : "Bookmarks save instantly to this device — no sign-in required."}
          </p>
        </aside>
      </div>
    </div>
  );
}