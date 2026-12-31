import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Search } from "lucide-react";
import { useAsync } from "@/lib/useAsync";
import { cachedRead } from "@/lib/offlineCache";
import { listHadithCollections } from "@/lib/server-fns";
import { getLocalProgress } from "@/lib/progress";
import { usePrefs } from "@/lib/prefs";
import { collectionLabel, sectionLabel } from "@/lib/hadith";
import { digits } from "@/lib/format";
import PullToRefresh from "@/components/PullToRefresh";

export const Route = createFileRoute("/_site/hadith/")({
  head: () => ({
    meta: [
      { title: "Hadith Library — Sakina by Nurway" },
      { name: "description", content: "Browse and search authentic hadith collections with grading citations." },
    ],
  }),
  component: HadithIndexPage,
});

function HadithIndexPage() {
  const navigate = useNavigate();
  const { t, prefs } = usePrefs();
  const isAr = prefs.language !== "en";
  const [query, setQuery] = useState("");
  const { data: collections, loading, error, reload } = useAsync(
    () => cachedRead("hadith-collections", () => listHadithCollections()),
    [],
    { initial: [] }
  );
  const [progress, setProgress] = useState(null);
  useEffect(() => {
    setProgress(getLocalProgress("hadith"));
  }, []);

  return (
    <PullToRefresh onRefresh={reload}>
      <div className="mx-auto w-full max-w-7xl px-4 pb-32 pt-6 sm:px-6 lg:px-10 lg:pb-20 lg:pt-10">
        <header className="border-b border-border/75 pb-6">
          <p className="text-[12.5px] font-medium text-gold-ink">{t("nav.hadith")}</p>
          <h1 className="mt-2 font-display text-[clamp(30px,4.8vw,44px)] font-normal leading-tight text-foreground">
            {isAr ? "كلام النبي ﷺ." : "Words of the Prophet ﷺ."}
          </h1>
          <p className="mt-1.5 text-[14px] text-muted-foreground">{t("hadith.subtitle")}</p>
        </header>

        <div className="mt-8 grid items-start gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Primary 8-column Editorial Catalog */}
          <div className="lg:col-span-8">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const term = query.trim();
                if (term.length < 2) return;
                navigate({ to: "/search", search: { q: term } });
              }}
              className="flex items-center gap-2.5 rounded-xl border border-border/85 bg-card px-4 py-2.5 focus-within:border-gold"
            >
              <Search className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.6} />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("hadith.search")}
                className="w-full bg-transparent text-[15px] outline-none placeholder:text-muted-foreground"
              />
            </form>

            {loading && !collections?.length ? (
              <div className="mt-6 grid gap-x-8 sm:grid-cols-2">
                {Array.from({ length: 6 }).map((_, index) => (
                  <div key={index} className="h-[78px] border-b border-border/60 py-4">
                    <div className="h-4 w-36 shimmer rounded-full" />
                    <div className="mt-2 h-3 w-20 shimmer rounded-full" />
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="mt-8 border-y border-border/80 py-10 text-center">
                <p className="text-[14px] text-muted-foreground">
                  {isAr ? "تعذّر تحميل المكتبة." : "Could not load library."}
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
              <div className="mt-5 grid gap-x-8 sm:grid-cols-2">
                {(collections || []).map((collection, idx) => (
                  <Link
                    key={collection.id}
                    to="/hadith/$collection"
                    params={{ collection: collection.id }}
                    className="ledger-row group flex min-h-[82px] items-center justify-between gap-4 border-b border-border/75 px-2 py-4"
                  >
                    <div className="flex min-w-0 items-center gap-4">
                      <span className="w-7 shrink-0 text-[12px] font-medium tabular-nums text-gold-ink">
                        {digits(String(idx + 1).padStart(2, "0"), prefs.language)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-arabic text-[21px] font-bold leading-snug text-foreground">
                          {collectionLabel(collection.id, collection.name, prefs.language)}
                        </p>
                        <p className="mt-0.5 text-[12px] text-muted-foreground tabular-nums">
                          {isAr
                            ? `${digits(collection.sectionCount, prefs.language)} بابًا`
                            : `${collection.sectionCount} chapters`}
                        </p>
                      </div>
                    </div>
                    <ArrowLeft className="h-4 w-4 shrink-0 text-muted-foreground transition ltr:rotate-180 rtl:group-hover:-translate-x-0.5 ltr:group-hover:translate-x-0.5 group-hover:text-foreground" />
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Secondary 4-column Reading Context Rail */}
          <aside className="space-y-5 lg:sticky lg:top-8 lg:col-span-4">
            {progress ? (
              <Link
                to="/hadith/$collection/$section"
                params={{ collection: progress.collection, section: String(progress.section) }}
                className="folio-plate group block rounded-[20px] p-5 transition hover:border-gold/75"
              >
                <p className="text-[12px] font-medium text-gold-ink">
                  {t("quran.continue")}
                </p>
                <p className="mt-1.5 font-arabic text-[21px] font-bold leading-snug text-foreground">
                  {collectionLabel(progress.collection, progress.collection_name, prefs.language)}
                </p>
                <p className="mt-1 text-[13px] text-muted-foreground">
                  {sectionLabel(progress.collection, progress.section, progress.section_name, prefs.language)}
                </p>
                <div className="mt-4 flex items-center justify-between border-t border-gold/25 pt-3 text-[12.5px] font-medium text-primary dark:text-gold-ink">
                  <span>{isAr ? "استئناف القراءة" : "Resume chapter"}</span>
                  <ArrowLeft className="h-4 w-4 transition ltr:rotate-180" />
                </div>
              </Link>
            ) : null}

            <div className="border-t border-border/75 pt-5">
              <p className="text-[12px] font-medium text-gold-ink">
                {isAr ? "منهجية التوثيق" : "Grading & Attribution"}
              </p>
              <p className="mt-2 text-[13.5px] leading-[1.7] text-muted-foreground">
                {isAr
                  ? "تُعرض كل رواية مع رقمها ومصدرها وأحكام المحدثين المتاحة (مثل الألباني وشعيب الأرناؤوط) بوضوح دون تشتيت."
                  : "Every narration displays its collection reference and scholarly authenticity grading alongside Arabic matn and translation."}
              </p>
            </div>
          </aside>
        </div>
      </div>
    </PullToRefresh>
  );
}