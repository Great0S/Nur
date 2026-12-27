import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeft, Loader2 } from "lucide-react";
import { useAsync } from "@/lib/useAsync";
import { cachedRead } from "@/lib/offlineCache";
import { getHadithSections } from "@/lib/server-fns";
import { collectionLabel, sectionLabel } from "@/lib/hadith";
import { usePrefs } from "@/lib/prefs";
import PullToRefresh from "@/components/PullToRefresh";

export const Route = createFileRoute("/_site/hadith/$collection/")({
  component: HadithCollectionPage,
});

function HadithCollectionPage() {
  const { collection } = Route.useParams();
  const { prefs } = usePrefs();
  const { data, loading, error, reload } = useAsync(
    () =>
      cachedRead(`hadith.sections.${collection}`, () => getHadithSections({ data: { collection } })),
    [collection]
  );

  return (
    <PullToRefresh onRefresh={reload}>
      <div className="mx-auto w-full max-w-3xl px-4 pb-32 pt-5 sm:px-6 lg:pb-20">
      <Link
        to="/hadith"
        className="inline-flex items-center gap-1 text-[11px] tracking-[0.12em] text-muted-foreground"
      >
        <ChevronLeft className="h-3.5 w-3.5 rotate-180" /> المكتبة
      </Link>

      <header className="mt-4 animate-fade-up">
        <h1 className="font-arabic text-[26px] font-light tracking-tight sm:text-[32px]">
          {collectionLabel(collection, data?.name, prefs.language)}
        </h1>
        <p className="mt-1.5 text-[12px] text-muted-foreground">اختر بابًا للقراءة</p>
      </header>

      {loading && !data ? (
        <div className="mt-8 flex items-center gap-2 text-[12px] text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> جارٍ تحميل الأبواب…
        </div>
      ) : error ? (
        <div className="mt-8 rounded-2xl border border-border/70 bg-card/60 p-6 text-center">
          <p className="text-[13px] text-muted-foreground">تعذّر تحميل هذه المجموعة.</p>
          <button
            type="button"
            onClick={reload}
            className="mt-3 rounded-full bg-primary px-4 py-1.5 text-[12px] text-primary-foreground"
          >
            أعد المحاولة
          </button>
        </div>
      ) : (
        <div className="mt-5 divide-y divide-border/50">
          {(data?.sections || []).map((section) => (
            <Link
              key={section.id}
              to="/hadith/$collection/$section"
              params={{ collection, section: String(section.id) }}
              className="flex items-center gap-3 py-3.5 transition hover:text-foreground"
            >
              <span className="w-8 shrink-0 text-[11px] tabular-nums text-muted-foreground">
                {section.id}
              </span>
              <span className="min-w-0 flex-1 truncate text-[13.5px]">
                {sectionLabel(collection, section.id, section.name, prefs.language)}
              </span>
              <ChevronLeft className="h-4 w-4 shrink-0 text-muted-foreground" />
            </Link>
          ))}
        </div>
      )}
      </div>
    </PullToRefresh>
  );
}