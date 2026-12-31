import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Search } from "lucide-react";
import SurahRow from "@/components/quran/SurahRow";
import { MushafPreviewMark } from "@/components/ui/IslamicPatterns";
import { useAsync } from "@/lib/useAsync";
import { cachedRead } from "@/lib/offlineCache";
import { listSurahs } from "@/lib/server-fns";
import { getLocalProgress } from "@/lib/progress";
import { usePrefs } from "@/lib/prefs";
import { editionLabel } from "@/lib/labels";
import { digits, formatNumber } from "@/lib/format";
import PullToRefresh from "@/components/PullToRefresh";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_site/quran/")({
  head: () => ({
    meta: [
      { title: "Quran — Sakina by Nurway" },
      { name: "description", content: "Read the complete Quran and 604-page Madinah Mushaf with translation, tafsir, and recitation." },
    ],
  }),
  component: QuranIndexPage,
});

const FILTERS = [
  { id: "All", ar: "الكل", en: "All" },
  { id: "Meccan", ar: "مكية", en: "Meccan" },
  { id: "Medinan", ar: "مدنية", en: "Medinan" },
];

const PINNED_SURAHS = [
  { id: 18, ar: "الكهف", en: "Al-Kahf" },
  { id: 36, ar: "يس", en: "Ya-Sin" },
  { id: 67, ar: "الملك", en: "Al-Mulk" },
  { id: 55, ar: "الرحمن", en: "Ar-Rahman" },
  { id: 56, ar: "الواقعة", en: "Al-Waqi'ah" },
];

function QuranIndexPage() {
  const { prefs, t } = usePrefs();
  const isAr = prefs.language !== "en";
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const { data: surahs, loading, error, reload } = useAsync(
    () => cachedRead("surahs", () => listSurahs()),
    [],
    { initial: [] }
  );
  const [progress, setProgress] = useState(null);
  useEffect(() => {
    setProgress(getLocalProgress("quran"));
  }, []);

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
      <div className="mx-auto w-full max-w-7xl px-4 pb-32 pt-6 sm:px-6 lg:px-10 lg:pb-20 lg:pt-10">
        <header className="border-b border-border/75 pb-6">
          <p className="text-[12.5px] font-medium text-gold-ink">{t("nav.quran")}</p>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-[clamp(30px,4.8vw,44px)] font-normal leading-tight text-foreground">
                {isAr ? "اقرأ بحضور القلب." : "Read with a quiet heart."}
              </h1>
              <p className="mt-1.5 text-[14px] text-muted-foreground">{t("quran.subtitle")}</p>
            </div>
            <p className="text-[12.5px] text-muted-foreground tabular-nums">
              {isAr ? "١١٤ سورة · ٣٠ جزءًا · ٦٠٤ صفحات" : "114 surahs · 30 juz · 604 pages"}
            </p>
          </div>
        </header>

        <div className="mt-8 grid items-start gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Primary 8-column Surah Directory */}
          <div className="lg:col-span-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="flex flex-1 items-center gap-2.5 rounded-xl border border-border/85 bg-card px-4 py-2.5 focus-within:border-gold">
                <Search className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.6} />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={isAr ? "ابحث باسم السورة أو رقمها" : "Search surah by name or number"}
                  className="w-full bg-transparent text-[15px] outline-none placeholder:text-muted-foreground"
                />
              </div>

              <div className="flex shrink-0 items-center gap-1 rounded-xl border border-border/80 bg-secondary/60 p-1">
                {FILTERS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={filter === item.id}
                    onClick={() => setFilter(item.id)}
                    className={cn(
                      "min-h-[38px] whitespace-nowrap rounded-lg px-3.5 text-[12.5px] font-medium transition-colors",
                      filter === item.id
                        ? "bg-card text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {isAr ? item.ar : item.en}
                  </button>
                ))}
              </div>
            </div>

            {loading && !surahs?.length ? (
              <div className="mt-6 grid gap-x-6 sm:grid-cols-2">
                {Array.from({ length: 10 }).map((_, index) => (
                  <div key={index} className="flex items-center gap-4 border-b border-border/60 py-4">
                    <div className="h-9 w-9 shimmer rounded-lg" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 w-28 shimmer rounded-full" />
                      <div className="h-2.5 w-44 shimmer rounded-full" />
                    </div>
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="mt-8 border-y border-border/80 py-10 text-center">
                <p className="text-[14px] text-muted-foreground">
                  {isAr ? "تعذّر تحميل قائمة السور." : "Could not load surah list."}
                </p>
                <button
                  type="button"
                  onClick={reload}
                  className="mt-4 min-h-[44px] rounded-xl bg-primary px-5 text-[13px] font-medium text-primary-foreground"
                >
                  {t("common.retry")}
                </button>
              </div>
            ) : (
              <div className="mt-4 grid gap-x-8 sm:grid-cols-2">
                {filtered.map((surah) => (
                  <div key={surah.number} className="border-b border-border/65">
                    <SurahRow surah={surah} />
                  </div>
                ))}
                {filtered.length === 0 ? (
                  <p className="col-span-full py-12 text-center text-[14px] text-muted-foreground">
                    {isAr
                      ? `لا توجد سورة تطابق «${query}».`
                      : `No surah matched “${query}”.`}
                  </p>
                ) : null}
              </div>
            )}
          </div>

          {/* Secondary 4-column Reading Desk Sidebar */}
          <aside className="order-first space-y-5 lg:order-none lg:sticky lg:top-8 lg:col-span-4">
            <Link
              to="/quran/$surahId"
              params={{ surahId: "1" }}
              search={{ page: 1, view: "mushaf" }}
              className="folio-plate group block rounded-[20px] p-5 transition hover:border-gold/75"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[12px] font-medium text-gold-ink">
                    {isAr ? "الطبعة المعيارية" : "Canonical Edition"}
                  </p>
                  <p className="mt-1.5 font-display text-[22px] font-normal leading-snug text-foreground">
                    {isAr ? "مصحف المدينة" : "Madinah Mushaf"}
                  </p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
                    {isAr
                      ? "تخطيط الصفحات الـ ٦٠٤ بكلمة بكلمة مع الانتقال بالصفحة والجزء."
                      : "604 word-level pages with juz and page jump navigation."}
                  </p>
                </div>
                <MushafPreviewMark className="hidden sm:block" />
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-gold/25 pt-3 text-[12.5px] font-medium text-primary dark:text-gold-ink">
                <span className="tabular-nums">
                  {isAr ? `صفحة ١ – ${digits(604, prefs.language)}` : "Pages 1 – 604"}
                </span>
                <ArrowLeft className="h-4 w-4 transition ltr:rotate-180 rtl:group-hover:-translate-x-0.5 ltr:group-hover:translate-x-0.5" />
              </div>
            </Link>

            {progress ? (
              <Link
                to="/quran/$surahId"
                params={{ surahId: String(progress.surah_id) }}
                search={{ ayah: progress.ayah_number }}
                className="block rounded-[18px] border border-border/85 bg-card p-5 transition hover:border-gold/55"
              >
                <p className="text-[12px] font-medium text-gold-ink">{t("quran.continue")}</p>
                <p className="mt-1.5 font-arabic text-[22px] font-bold text-foreground">
                  {isAr ? progress.arabic_name || progress.surah_name : progress.surah_name}
                </p>
                <p className="mt-1 text-[12.5px] text-muted-foreground tabular-nums">
                  {t("home.ayahOf", {
                    n: formatNumber(progress.ayah_number, prefs.language),
                    total: formatNumber(progress.total_ayahs, prefs.language),
                  })}
                </p>
              </Link>
            ) : null}

            <div className="border-t border-border/75 pt-5">
              <p className="text-[12px] font-medium text-gold-ink">
                {isAr ? "سور مختارة" : "Frequently Read"}
              </p>
              <ul className="ledger-list mt-2">
                {PINNED_SURAHS.map((s) => (
                  <li key={s.id}>
                    <Link
                      to="/quran/$surahId"
                      params={{ surahId: String(s.id) }}
                      className="ledger-row flex min-h-[44px] items-center justify-between gap-3 py-2.5 text-[14px]"
                    >
                      <span className="font-medium text-foreground">{isAr ? s.ar : s.en}</span>
                      <span className="font-arabic text-[16px] text-muted-foreground tabular-nums">
                        {isAr ? digits(s.id, prefs.language) : s.ar}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <p className="text-[12px] leading-relaxed text-muted-foreground">
              {isAr ? "محفوظة للقراءة دون اتصال" : "Cached for offline reading"}
              {" · "}
              {editionLabel(prefs.translation, prefs.translation, prefs.language)}
            </p>
          </aside>
        </div>
      </div>
    </PullToRefresh>
  );
}