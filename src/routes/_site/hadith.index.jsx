import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Search } from "lucide-react";
import { useAsync } from "@/lib/useAsync";
import { cachedRead } from "@/lib/offlineCache";
import { listHadithCollections } from "@/lib/server-fns";
import { getLocalProgress } from "@/lib/progress";
import { usePrefs } from "@/lib/prefs";
import { collectionLabel, sectionLabel } from "@/lib/hadith";
import PullToRefresh from "@/components/PullToRefresh";

export const Route = createFileRoute("/_site/hadith/")({
  head: () => ({
    meta: [
      { title: "الحديث — سكينة" },
      { name: "description", content: "ابحث واقرأ مجموعات الحديث المعتمدة مع مصادرها." },
    ],
  }),
  component: HadithIndexPage,
});

function HadithIndexPage() {
  const navigate = useNavigate();
  const { t, prefs } = usePrefs();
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
      <div className="mx-auto w-full max-w-3xl px-4 pb-32 pt-6 sm:px-6 lg:pb-20">
      <header className="">
        <p className="text-[12px] font-medium text-muted-foreground">
          {t("nav.hadith")}
        </p>
        <h1 className="mt-2 font-display text-[30px] font-light tracking-tight sm:text-[36px]">
          كلام النبي ﷺ.
        </h1>
        <p className="mt-1.5 text-[12.5px] text-muted-foreground">{t("hadith.subtitle")}</p>
      </header>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          const term = query.trim();
          if (term.length < 2) return;
          navigate({ to: "/search", search: { q: term } });
        }}
        className="mt-5 flex items-center gap-2 rounded-2xl border border-border/70 bg-card/60 px-4 py-3 focus-within:border-ring"
      >
        <Search className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.6} />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("hadith.search")}
          className="w-full bg-transparent text-[16px] outline-none placeholder:text-muted-foreground sm:text-[13.5px]"
        />
      </form>

      {progress ? (
        <Link
          to="/hadith/$collection/$section"
          params={{ collection: progress.collection, section: String(progress.section) }}
          className="mt-3.5 flex items-center justify-between rounded-2xl border border-gold/35 bg-gold-soft/35 px-4 py-3.5 transition hover:border-gold/60 active:scale-[0.99]"
        >
          <div className="min-w-0">
            <p className="text-[12px] font-medium text-muted-foreground">
              {t("quran.continue")} ·{" "}
              {collectionLabel(progress.collection, progress.collection_name, prefs.language)}
            </p>
            <p className="mt-1 truncate text-[13.5px] font-medium text-foreground">
              {sectionLabel(progress.collection, progress.section, progress.section_name, prefs.language)}
            </p>
          </div>
          <ArrowLeft className="h-4 w-4 shrink-0 text-muted-foreground ltr:rotate-180" />
        </Link>
      ) : null}

      {loading && !collections?.length ? (
        <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="h-[74px] rounded-2xl shimmer" />
          ))}
        </div>
      ) : error ? (
        <div className="mt-8 rounded-2xl border border-border/70 bg-card/60 p-6 text-center">
          <p className="text-[13px] text-muted-foreground">
            {prefs.language === "ar" ? "تعذّر تحميل المكتبة." : "Could not load library."}
          </p>
          <button
            type="button"
            onClick={reload}
            className="mt-3 min-h-[44px] rounded-full bg-primary px-5 text-[12.5px] text-primary-foreground active:scale-95"
          >
            {t("common.retry")}
          </button>
        </div>
      ) : (
        <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
          {(collections || []).map((collection) => (
            <Link
              key={collection.id}
              to="/hadith/$collection"
              params={{ collection: collection.id }}
              className="group card-soft flex min-h-[74px] items-center justify-between gap-3 rounded-2xl px-4 py-4 transition hover:-translate-y-0.5 hover:border-gold/50 active:scale-[0.99]"
            >
              <div className="min-w-0">
                <p className="truncate font-arabic text-[16px] font-medium text-foreground">
                  {collectionLabel(collection.id, collection.name, prefs.language)}
                </p>
                <p className="mt-1 text-[11.5px] text-muted-foreground">
                  {prefs.language === "ar"
                    ? `${collection.sectionCount} بابًا`
                    : `${collection.sectionCount} chapters`}
                </p>
              </div>
              <ArrowLeft className="h-4 w-4 shrink-0 text-muted-foreground transition ltr:rotate-180 rtl:group-hover:-translate-x-0.5 ltr:group-hover:translate-x-0.5 group-hover:text-foreground" />
            </Link>
          ))}
        </div>
      )}
      </div>
    </PullToRefresh>
  );
}