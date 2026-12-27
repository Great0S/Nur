import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Search, Sparkles } from "lucide-react";
import SurahRow from "@/components/quran/SurahRow";
import { useAsync } from "@/lib/useAsync";
import { cachedRead } from "@/lib/offlineCache";
import { listSurahs } from "@/lib/server-fns";
import { getLocalProgress, loadRemoteProgress, newerProgress } from "@/lib/progress";
import { useAuth } from "@/lib/AuthContext";
import { usePrefs } from "@/lib/prefs";
import { editionLabel } from "@/lib/labels";
import { formatNumber } from "@/lib/format";
import PullToRefresh from "@/components/PullToRefresh";

export const Route = createFileRoute("/_site/quran/")({
  head: () => ({
    meta: [
      { title: "القرآن الكريم — سكينة" },
      { name: "description", content: "اقرأ القرآن كاملًا مع الترجمة والتفسير والتلاوة." },
    ],
  }),
  component: QuranIndexPage,
});

const FILTERS = [
  { id: "All", label: "الكل" },
  { id: "Meccan", label: "مكية" },
  { id: "Medinan", label: "مدنية" },
];

function QuranIndexPage() {
  const { prefs, t } = usePrefs();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const { data: surahs, loading, error, reload } = useAsync(
    () => cachedRead("surahs", () => listSurahs()),
    [],
    { initial: [] }
  );
  const { isAuthenticated } = useAuth();
  const [progress, setProgress] = useState(null);
  useEffect(() => {
    const local = getLocalProgress("quran");
    setProgress(local);
    if (!isAuthenticated) return undefined;
    let alive = true;
    loadRemoteProgress(true).then((remote) => {
      if (!alive || !remote?.quran) return;
      setProgress((current) => newerProgress(current ?? local, remote.quran));
    });
    return () => {
      alive = false;
    };
  }, [isAuthenticated]);

  const filtered = useMemo(() => {
    const list = surahs || [];
    const needle = query.trim().toLowerCase();
    return list.filter((surah) => {
      const matchesFilter = filter === "All" || surah.revelation === filter;
      const matchesQuery =
        !needle ||
        surah.name.includes(query.trim()) ||
        surah.englishName.toLowerCase().includes(needle) ||
        surah.meaning.toLowerCase().includes(needle) ||
        String(surah.number) === needle;
      return matchesFilter && matchesQuery;
    });
  }, [surahs, filter, query]);

  return (
    <PullToRefresh onRefresh={reload}>
      <div className="mx-auto w-full max-w-3xl px-4 pb-32 pt-6 sm:px-6 lg:pb-20">
      <header className="animate-fade-up">
        <p className="text-[10px] uppercase tracking-[0.32em] text-muted-foreground">
          {t("nav.quran")}
        </p>
        <h1 className="mt-2 font-display text-[30px] font-light tracking-tight sm:text-[36px]">
          اقرأ بحضور القلب.
        </h1>
        <p className="mt-1.5 text-[12.5px] text-muted-foreground">{t("quran.subtitle")}</p>
      </header>

      <div className="mt-5 flex items-center gap-2 rounded-2xl border border-border/70 bg-card/60 px-4 py-3">
        <Search className="h-4 w-4 text-muted-foreground" strokeWidth={1.6} />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="ابحث باسم السورة أو رقمها"
          className="w-full bg-transparent text-[13.5px] outline-none placeholder:text-muted-foreground"
        />
      </div>

      {progress ? (
        <Link
          to="/quran/$surahId"
          params={{ surahId: String(progress.surah_id) }}
          className="mt-3 flex items-center justify-between rounded-2xl border border-gold/30 bg-gold-soft/30 px-4 py-3"
        >
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.26em] text-muted-foreground">
              {t("quran.continue")} ·{" "}
              {prefs.language === "ar" ? progress.arabic_name || progress.surah_name : progress.surah_name}
            </p>
            <p className="mt-1 truncate text-[13px] text-foreground/85">
              {t("home.ayahOf", {
                n: formatNumber(progress.ayah_number, prefs.language),
                total: formatNumber(progress.total_ayahs, prefs.language),
              })}
            </p>
          </div>
          <Sparkles
            className="h-4 w-4 shrink-0"
            strokeWidth={1.5}
            style={{ color: "hsl(var(--gold))" }}
          />
        </Link>
      ) : null}

      <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={
              filter === item.id
                ? "shrink-0 rounded-full bg-primary px-4 py-1.5 text-[12px] text-primary-foreground"
                : "shrink-0 rounded-full border border-border/70 px-4 py-1.5 text-[12px] text-muted-foreground transition hover:text-foreground"
            }
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading && !surahs?.length ? (
        <div className="mt-5 space-y-2">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={index} className="flex items-center gap-4 px-3 py-3">
              <div className="h-10 w-10 shimmer rounded-full" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-32 shimmer rounded-full" />
                <div className="h-2.5 w-48 shimmer rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="mt-10 rounded-2xl border border-border/70 bg-card/60 p-6 text-center">
          <p className="text-[13px] text-muted-foreground">تعذّر تحميل قائمة السور.</p>
          <button
            type="button"
            onClick={reload}
            className="mt-3 rounded-full bg-primary px-4 py-1.5 text-[12px] text-primary-foreground"
          >
            {t("common.retry")}
          </button>
        </div>
      ) : (
        <div className="mt-4 divide-y divide-border/50">
          {filtered.map((surah) => (
            <SurahRow key={surah.number} surah={surah} />
          ))}
          {filtered.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-muted-foreground">
              لا توجد سورة تطابق «{query}».
            </p>
          ) : null}
        </div>
      )}

      <p className="mt-8 text-center text-[10px] tracking-[0.2em] text-muted-foreground/70">
        محفوظة للقراءة دون اتصال · {editionLabel(prefs.translation, prefs.translation, prefs.language)}
      </p>
      </div>
    </PullToRefresh>
  );
}