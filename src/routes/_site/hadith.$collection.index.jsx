import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeft, Loader2 } from "lucide-react";
import { useAsync } from "@/lib/useAsync";
import { cachedRead } from "@/lib/offlineCache";
import { getHadithSections } from "@/lib/server-fns";
import { collectionLabel, sectionLabel } from "@/lib/hadith";
import { digits } from "@/lib/format";
import { usePrefs } from "@/lib/prefs";
import PullToRefresh from "@/components/PullToRefresh";

export const Route = createFileRoute("/_site/hadith/$collection/")({
  component: HadithCollectionPage,
});

function HadithCollectionPage() {
  const { collection } = Route.useParams();
  const { prefs } = usePrefs();
  const isAr = prefs.language !== "en";
  const { data, loading, error, reload } = useAsync(
    () =>
      cachedRead(`hadith.sections.${collection}`, () => getHadithSections({ data: { collection } })),
    [collection]
  );

  return (
    <PullToRefresh onRefresh={reload}>
      <div className="mx-auto w-full max-w-5xl px-4 pb-32 pt-6 sm:px-6 lg:px-10 lg:pb-20 lg:pt-10">
        <Link
          to="/hadith"
          className="inline-flex min-h-[40px] items-center gap-1.5 text-[12.5px] font-medium text-muted-foreground transition hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
          <span>{isAr ? "مكتبة الحديث" : "Hadith Library"}</span>
        </Link>

        <header className="mt-4 border-b border-border/75 pb-6">
          <h1 className="font-arabic text-[clamp(28px,4.5vw,40px)] font-bold leading-snug text-foreground">
            {collectionLabel(collection, data?.name, prefs.language)}
          </h1>
          <p className="mt-1.5 text-[13.5px] text-muted-foreground">
            {isAr ? "اختر بابًا للقراءة" : "Choose a chapter to read"}
            {data?.sections?.length
              ? ` · ${digits(data.sections.length, prefs.language)} ${isAr ? "بابًا" : "chapters"}`
              : ""}
          </p>
        </header>

        {loading && !data ? (
          <div className="mt-10 flex items-center gap-2 text-[13px] text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin text-gold" />
            <span>{isAr ? "جارٍ تحميل الأبواب…" : "Loading chapters…"}</span>
          </div>
        ) : error ? (
          <div className="mt-8 border-y border-border/80 py-10 text-center">
            <p className="text-[14px] text-muted-foreground">
              {isAr ? "تعذّر تحميل هذه المجموعة." : "Could not load this collection."}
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
          <div className="mt-4 grid gap-x-10 sm:grid-cols-2">
            {(data?.sections || []).map((section) => (
              <Link
                key={section.id}
                to="/hadith/$collection/$section"
                params={{ collection, section: String(section.id) }}
                className="ledger-row group flex min-h-[56px] items-center gap-3.5 border-b border-border/65 px-2 py-3.5 transition"
              >
                <span className="w-8 shrink-0 text-[12px] font-medium tabular-nums text-gold-ink">
                  {digits(section.id, prefs.language)}
                </span>
                <span className="min-w-0 flex-1 truncate text-[14.5px] text-foreground">
                  {sectionLabel(collection, section.id, section.name, prefs.language)}
                </span>
                <ChevronLeft className="h-4 w-4 shrink-0 text-muted-foreground transition ltr:rotate-180 group-hover:text-foreground" />
              </Link>
            ))}
          </div>
        )}
      </div>
    </PullToRefresh>
  );
}