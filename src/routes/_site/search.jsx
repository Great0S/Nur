import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Loader2, Search } from "lucide-react";
import { useAsync } from "@/lib/useAsync";
import { searchHadith, searchQuran, warmHadithIndex } from "@/lib/server-fns";
import { stripAyahMarker } from "@/lib/quran";
import { collectionLabel } from "@/lib/hadith";
import { digits, formatNumber } from "@/lib/format";
import { usePrefs } from "@/lib/prefs";
import { useSuggestions } from "@/components/search/useSuggestions";
import SuggestionList from "@/components/search/SuggestionList";
import PullToRefresh from "@/components/PullToRefresh";
import BackButton from "@/components/BackButton";

export const Route = createFileRoute("/_site/search")({
  validateSearch: (search) => ({ q: typeof search.q === "string" ? search.q : "" }),
  head: () => ({ meta: [{ title: "بحث — سكينة" }] }),
  component: SearchPage,
});

function SearchPage() {
  const { q } = Route.useSearch();
  const navigate = useNavigate();
  const { prefs, t } = usePrefs();
  const [term, setTerm] = useState(q || "");
  const [tab, setTab] = useState("quran");
  const [focused, setFocused] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    setTerm(q || "");
  }, [q]);

  useEffect(() => {
    warmHadithIndex().catch(() => {});
  }, []);

  useEffect(() => {
    const onDown = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) setFocused(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const typing = term.trim().length >= 2 && term.trim() !== q;
  const suggestions = useSuggestions(focused && typing ? term : "", prefs.translation);

  const quran = useAsync(
    () =>
      q && q.length >= 2
        ? searchQuran({ data: { query: q, translation: prefs.translation } })
        : Promise.resolve(null),
    [q, prefs.translation]
  );

  const hadith = useAsync(
    () => (tab === "hadith" && q && q.length >= 2 ? searchHadith({ data: { query: q } }) : Promise.resolve(null)),
    [q, tab]
  );

  const submit = (event) => {
    event.preventDefault();
    const next = term.trim();
    if (next.length < 2) return;
    setFocused(false);
    navigate({ to: "/search", search: { q: next } });
  };

  return (
    <PullToRefresh
      onRefresh={async () => {
        quran.reload();
        hadith.reload();
      }}
    >
      <div className="mx-auto w-full max-w-3xl px-4 pb-32 pt-3 sm:px-6 lg:pb-20">
      <BackButton fallback="/" />
      <header>
        <p className="text-[10px] uppercase tracking-[0.32em] text-muted-foreground">
          {t("search.title")}
        </p>
        <h1 className="mt-2 font-display text-[28px] font-light tracking-tight">
          {t("search.heading")}
        </h1>
      </header>

      <div ref={wrapRef} className="relative mt-5">
        <form
          onSubmit={submit}
          className="flex items-center gap-2 rounded-2xl border border-border/70 bg-card/60 px-4 py-3"
        >
          <Search className="h-4 w-4 text-muted-foreground" strokeWidth={1.6} />
          <input
            value={term}
            onChange={(event) => {
              setTerm(event.target.value);
              setFocused(true);
            }}
            onFocus={() => setFocused(true)}
            placeholder={t("search.placeholder")}
            className="w-full bg-transparent text-[13.5px] outline-none placeholder:text-muted-foreground"
            autoFocus
          />
        </form>
        {focused && typing ? (
          <div className="absolute inset-x-0 top-[calc(100%+8px)] z-50">
            <SuggestionList
              term={term.trim()}
              results={suggestions}
              loading={suggestions.loading}
              onPick={() => setFocused(false)}
            />
          </div>
        ) : null}
      </div>

      <div className="mt-4 flex gap-2">
        {[
          { id: "quran", label: t("search.quran") },
          { id: "hadith", label: t("search.hadith") },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={
              tab === item.id
                ? "rounded-full bg-primary px-4 py-1.5 text-[12px] text-primary-foreground"
                : "rounded-full border border-border/70 px-4 py-1.5 text-[12px] text-muted-foreground"
            }
          >
            {item.label}
          </button>
        ))}
      </div>

      {!q ? (
        <p className="mt-10 text-center text-[12.5px] text-muted-foreground">
          {t("search.typeMore")}
        </p>
      ) : null}

      {q && tab === "quran" ? (
        <section className="mt-5">
          {quran.loading ? (
            <p className="flex items-center gap-2 text-[12px] text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> {t("search.searching")}
            </p>
          ) : quran.error ? (
            <p className="text-[12.5px] text-muted-foreground">{t("search.unavailable")}</p>
          ) : (
            <>
              <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
                {t("search.matches", {
                  count: formatNumber(quran.data?.count || 0, prefs.language),
                })}
              </p>
              <div className="mt-3 space-y-2">
                {(quran.data?.matches || []).map((match) => (
                  <Link
                    key={match.number}
                    to="/quran/$surahId"
                    params={{ surahId: String(match.surahId) }}
                    search={{ ayah: match.ayah }}
                    className="block rounded-2xl border border-border/60 bg-card/60 px-4 py-3 transition hover:border-gold/50"
                  >
                    <p className="text-[10px] text-muted-foreground">
                      {prefs.language === "ar" ? match.surahArabic || match.surahName : match.surahName} ·{" "}
                      {digits(match.surahId, prefs.language)}:{digits(match.ayah, prefs.language)}
                    </p>
                    {match.arabic ? (
                      <p
                        dir="rtl"
                        className="mt-1.5 line-clamp-3 font-quran text-[17px] leading-loose text-foreground/90"
                      >
                        {stripAyahMarker(match.arabic)}
                      </p>
                    ) : null}
                    {match.translation ? (
                      <p
                        dir="auto"
                        className="mt-1.5 line-clamp-3 text-[12.5px] leading-relaxed text-muted-foreground"
                      >
                        {match.translation}
                      </p>
                    ) : null}
                  </Link>
                ))}
                {quran.data && quran.data.matches.length === 0 ? (
                  <p className="py-6 text-center text-[12.5px] text-muted-foreground">
                    {t("search.nothing", { q })}
                  </p>
                ) : null}
              </div>
            </>
          )}
        </section>
      ) : null}

      {q && tab === "hadith" ? (
        <section className="mt-5">
          {hadith.loading ? (
            <p className="flex items-center gap-2 text-[12px] text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> {t("search.searchingHadith")}
            </p>
          ) : hadith.error ? (
            <p className="text-[12.5px] text-muted-foreground">{t("search.unavailable")}</p>
          ) : (
            <div className="space-y-2">
              {(hadith.data?.matches || []).map((match) => (
                <Link
                  key={`${match.collection}-${match.number}`}
                  to="/hadith/$collection/$section"
                  params={{ collection: match.collection, section: String(match.section || 0) }}
                  search={{ hadith: match.number }}
                  className="block rounded-2xl border border-border/60 bg-card/60 px-4 py-3 transition hover:border-gold/50"
                >
                  <p className="text-[10px] text-muted-foreground">
                    {collectionLabel(match.collection, match.collectionName, prefs.language)} ·{" "}
                    {digits(match.number, prefs.language)}
                  </p>
                  {match.arabic ? (
                    <p
                      dir="rtl"
                      className="mt-1.5 line-clamp-3 font-arabic text-[15px] leading-loose text-foreground/90"
                    >
                      {match.arabic}
                    </p>
                  ) : null}
                  {match.english ? (
                    <p
                      dir="auto"
                      className="mt-1.5 line-clamp-2 text-[12.5px] leading-relaxed text-muted-foreground"
                    >
                      {match.english}
                    </p>
                  ) : null}
                </Link>
              ))}
              {hadith.data && hadith.data.matches.length === 0 ? (
                <p className="py-6 text-center text-[12.5px] text-muted-foreground">
                  {t("search.nothing", { q })}
                </p>
              ) : null}
            </div>
          )}
        </section>
      ) : null}
      </div>
    </PullToRefresh>
  );
}