import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BookMarked, ChevronLeft, Copy, Loader2, Share2, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { account } from "@/lib/account";
import { useAuth } from "@/lib/AuthContext";
import { useAsync } from "@/lib/useAsync";
import { cachedRead } from "@/lib/offlineCache";
import { getHadithSection } from "@/lib/server-fns";
import { saveProgress } from "@/lib/progress";
import { speak, stopSpeaking } from "@/lib/speech";
import { collectionLabel, sectionLabel } from "@/lib/hadith";
import { gradeLabel, scholarLabel } from "@/lib/labels";
import { digits } from "@/lib/format";
import { usePrefs } from "@/lib/prefs";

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
      className="relative flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-foreground after:absolute after:-inset-[6px] after:content-['']"
    >
      {children}
    </button>
  );
}

function HadithSectionPage() {
  const { collection, section } = Route.useParams();
  const { hadith: targetHadith } = Route.useSearch();
  const { isAuthenticated } = useAuth();
  const { prefs, update } = usePrefs();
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
    // Keyed by route+auth: the component is reused across sections, and a
    // plain boolean guard would never save progress for later sections (or
    // after signing in mid-session).
    const saveKey = `${collection}:${section}:${isAuthenticated ? "in" : "out"}`;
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
      isAuthenticated
    );
  }, [data, collection, section, isAuthenticated]);

  // Opened from a search result: bring that exact hadith into view. The short
  // delay lets the route's own scroll reset settle first when a cached chapter
  // renders instantly.
  useEffect(() => {
    if (!data || !targetHadith) return undefined;
    const timer = window.setTimeout(() => {
      const node = document.getElementById(`hadith-${targetHadith}`);
      if (node) node.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 140);
    return () => window.clearTimeout(timer);
  }, [data, targetHadith]);

  const copy = async (hadith) => {
    const text = `${hadith.arabic || hadith.text}\n\n— ${collectionLabel(collection, data.collectionName)} · ${hadith.number}`;
    await navigator.clipboard.writeText(text);
    toast.success("تم النسخ");
  };

  const share = async (hadith) => {
    const text = `${hadith.arabic || hadith.text}\n\n— ${collectionLabel(collection, data.collectionName)} · ${hadith.number}`;
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch {
        /* dismissed */
      }
    }
    await navigator.clipboard.writeText(text);
    toast.success("تم النسخ إلى الحافظة");
  };

  const bookmark = async (hadith) => {
    if (!isAuthenticated) {
      toast.error("سجّل الدخول لحفظ الحديث");
      return;
    }
    await account.entities.Bookmark.create({
      kind: "hadith",
      collection,
      hadith_number: hadith.number,
      translation: hadith.text,
      arabic: hadith.arabic,
      reference: `${collectionLabel(collection, data.collectionName)} · ${hadith.number}`,
    });
    toast.success("حُفظ في المحفوظات");
  };

  useEffect(
    () => () => {
      stopSpeaking();
    },
    [collection, section]
  );

  const listen = (hadith) => {
    if (speaking === hadith.number) {
      stopSpeaking();
      setSpeaking(null);
      return;
    }
    const ok = speak(hadith.arabic || hadith.text, "ar-SA", () => setSpeaking(null), {
      voiceURI: prefs.hadithVoiceMode === "device" ? prefs.hadithVoiceURI : "",
      voice: prefs.hadithVoiceMode === "open-source" ? prefs.hadithTtsVoice || "" : "",
      rate: prefs.hadithSpeechRate,
      pitch: prefs.hadithSpeechPitch,
      endpoint: prefs.hadithVoiceMode === "open-source" ? prefs.hadithTtsEndpoint : "",
    });
    if (ok) setSpeaking(hadith.number);
    else toast.error(prefs.language === "ar" ? "القراءة الصوتية غير متاحة على هذا الجهاز" : "Speech is unavailable on this device");
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-32 pt-5 sm:px-6 lg:pb-20">
      <Link
        to="/hadith/$collection"
        params={{ collection }}
        className="inline-flex items-center gap-1 text-[11px] tracking-[0.12em] text-muted-foreground"
      >
        <ChevronLeft className="h-3.5 w-3.5 rotate-180" />{" "}
        {collectionLabel(collection, data?.collectionName, prefs.language)}
      </Link>

      <header className="mt-4">
        <h1 className="font-arabic text-[24px] font-light leading-snug tracking-tight sm:text-[28px]">
          {sectionLabel(collection, Number(section), data?.sectionName, prefs.language) || "باب"}
        </h1>
        <p className="mt-1.5 text-[11px] tracking-[0.1em] text-muted-foreground">
          {data?.hadiths?.length || 0} حديثًا
        </p>
        <div className="mt-4 flex gap-2">
          {[
            { id: "cards", label: "بطاقات" },
            { id: "arabic", label: "المتن وحده" },
            { id: "plain", label: "مسترسل" },
          ].map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => update({ hadithView: mode.id })}
              className={
                view === mode.id
                  ? "rounded-full border border-gold/60 bg-gold-soft/40 px-3.5 py-1.5 text-[11.5px]"
                  : "rounded-full border border-border/70 px-3.5 py-1.5 text-[11.5px] text-muted-foreground"
              }
            >
              {mode.label}
            </button>
          ))}
        </div>
      </header>

      {loading && !data ? (
        <div className="mt-8 flex items-center gap-2 text-[12px] text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> جارٍ فتح الباب…
        </div>
      ) : error ? (
        <div className="mt-8 rounded-2xl border border-border/70 bg-card/60 p-6 text-center">
          <p className="text-[13px] text-muted-foreground">تعذّر تحميل هذا الباب.</p>
          <button
            type="button"
            onClick={reload}
            className="mt-3 rounded-full bg-primary px-4 py-1.5 text-[12px] text-primary-foreground"
          >
            أعد المحاولة
          </button>
        </div>
      ) : (
        <div className={view === "plain" ? "mt-5 divide-y divide-border/40" : "mt-5 space-y-3"}>
          {(data?.hadiths || []).map((hadith) => (
            <article
              key={hadith.number}
              id={`hadith-${hadith.number}`}
              className={
                view === "plain"
                  ? "scroll-mt-24 py-5"
                  : "card-soft scroll-mt-24 p-4 sm:p-5"
              }
              style={
                targetHadith === hadith.number
                  ? { boxShadow: "inset 0 0 0 1px hsl(var(--gold) / 0.55)" }
                  : undefined
              }
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] tracking-[0.12em] text-muted-foreground">
                  حديث {digits(hadith.number, prefs.language)}
                </span>
                <div className="flex items-center">
                  <IconButton onClick={() => listen(hadith)} label="استمع">
                    <Volume2
                      className="h-4 w-4"
                      strokeWidth={1.6}
                      style={speaking === hadith.number ? { color: "hsl(var(--gold))" } : undefined}
                    />
                  </IconButton>
                  <IconButton onClick={() => copy(hadith)} label="نسخ">
                    <Copy className="h-4 w-4" strokeWidth={1.6} />
                  </IconButton>
                  <IconButton onClick={() => share(hadith)} label="مشاركة">
                    <Share2 className="h-4 w-4" strokeWidth={1.6} />
                  </IconButton>
                  <IconButton onClick={() => bookmark(hadith)} label="حفظ">
                    <BookMarked className="h-4 w-4" strokeWidth={1.6} />
                  </IconButton>
                </div>
              </div>

              {hadith.arabic ? (
                <p
                  dir="rtl"
                  className={
                    view === "arabic"
                      ? "mt-3 font-arabic text-[21px] leading-loose text-foreground"
                      : "mt-3 font-arabic text-[17px] leading-loose text-foreground/90"
                  }
                >
                  {hadith.arabic}
                </p>
              ) : null}

              {view === "arabic" ? null : (
                <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">{hadith.text}</p>
              )}

              <div className={view === "arabic" ? "hidden" : "mt-3 flex flex-wrap items-center gap-2"}>
                <span className="rounded-full border border-border/70 px-2.5 py-0.5 text-[10px] text-muted-foreground">
                  {collectionLabel(collection, data.collectionName)} · {hadith.number}
                </span>
                {hadith.grades.map((grade, index) => (
                  <span
                    key={`${grade.scholar}-${index}`}
                    className="rounded-full border border-gold/40 bg-gold-soft/40 px-2.5 py-0.5 text-[10px] text-foreground/80"
                  >
                    {gradeLabel(grade.grade, prefs.language)}
                    {grade.scholar ? ` · ${scholarLabel(grade.scholar, prefs.language)}` : ""}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}