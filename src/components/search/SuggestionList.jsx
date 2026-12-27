import { useNavigate } from "@tanstack/react-router";
import { BookOpen, Loader2, Library } from "lucide-react";
import { usePrefs } from "@/lib/prefs";
import { collectionLabel } from "@/lib/hadith";
import { digits } from "@/lib/format";

export default function SuggestionList({ term, results, loading, onPick }) {
  const { t, prefs } = usePrefs();
  const navigate = useNavigate();
  const quran = results.quran || [];
  const hadith = results.hadith || [];

  const openQuran = (match) => {
    onPick?.();
    navigate({
      to: "/quran/$surahId",
      params: { surahId: String(match.surahId) },
      search: { ayah: match.ayah },
    });
  };

  const openHadith = (match) => {
    onPick?.();
    navigate({
      to: "/hadith/$collection/$section",
      params: { collection: match.collection, section: String(match.section || 0) },
      search: { hadith: match.number },
    });
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-border/70 bg-popover shadow-[0_24px_60px_-30px_rgba(8,40,30,0.45)]">
      <div className="flex items-center justify-between border-b border-border/50 px-3.5 py-2">
        <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          {t("search.suggestions")}
        </p>
        {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" /> : null}
      </div>

      <div className="max-h-[60vh] overflow-y-auto">
        {quran.length ? (
          <div className="border-b border-border/40 py-1.5">
            <p className="flex items-center gap-1.5 px-3.5 py-1 text-[9.5px] uppercase tracking-[0.18em] text-muted-foreground">
              <BookOpen className="h-3 w-3" /> {t("search.quran")}
            </p>
            {quran.map((match) => (
              <button
                key={`q-${match.number}`}
                type="button"
                onClick={() => openQuran(match)}
                className="block w-full px-3.5 py-2 text-start transition hover:bg-secondary/70"
              >
                <p className="text-[10px] text-muted-foreground">
                  {prefs.language === "ar" ? match.surahArabic || match.surahName : match.surahName} ·{" "}
                  {digits(match.surahId, prefs.language)}:{digits(match.ayah, prefs.language)}
                </p>
                {match.arabic ? (
                  <p
                    dir="rtl"
                    className="mt-0.5 line-clamp-2 font-quran text-[15px] leading-loose text-foreground/90"
                  >
                    {match.arabic}
                  </p>
                ) : (
                  <p
                    dir="auto"
                    className="mt-0.5 line-clamp-2 text-[12px] leading-relaxed text-muted-foreground"
                  >
                    {match.translation}
                  </p>
                )}
              </button>
            ))}
          </div>
        ) : null}

        {hadith.length ? (
          <div className="py-1.5">
            <p className="flex items-center gap-1.5 px-3.5 py-1 text-[9.5px] uppercase tracking-[0.18em] text-muted-foreground">
              <Library className="h-3 w-3" /> {t("search.hadith")}
            </p>
            {hadith.map((match) => (
              <button
                key={`h-${match.collection}-${match.number}`}
                type="button"
                onClick={() => openHadith(match)}
                className="block w-full px-3.5 py-2 text-start transition hover:bg-secondary/70"
              >
                <p className="text-[10px] text-muted-foreground">
                  {collectionLabel(match.collection, match.collectionName, prefs.language)} ·{" "}
                  {digits(match.number, prefs.language)}
                </p>
                {match.arabic ? (
                  <p dir="rtl" className="mt-0.5 line-clamp-2 font-arabic text-[14px] leading-loose text-foreground/90">
                    {match.arabic}
                  </p>
                ) : null}
                {match.text ? (
                  <p dir="auto" className="mt-0.5 line-clamp-1 text-[11.5px] leading-relaxed text-muted-foreground">
                    {match.text}
                  </p>
                ) : null}
              </button>
            ))}
          </div>
        ) : null}

        {!loading && !quran.length && !hadith.length ? (
          <p className="px-3.5 py-4 text-center text-[12px] text-muted-foreground">
            {t("search.nothing", { q: term })}
          </p>
        ) : null}
      </div>

      <button
        type="button"
        onClick={() => {
          onPick?.();
          navigate({ to: "/search", search: { q: term.trim() } });
        }}
        className="block w-full border-t border-border/50 px-3.5 py-2.5 text-center text-[11.5px] text-primary transition hover:bg-secondary/60"
      >
        {t("common.search")} · {term.trim()}
      </button>
    </div>
  );
}