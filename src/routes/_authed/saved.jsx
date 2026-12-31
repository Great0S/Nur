import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Bookmark, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { account } from "@/lib/account";
import { usePrefs } from "@/lib/prefs";
import { useAsync } from "@/lib/useAsync";
import { digits } from "@/lib/format";
import { cn } from "@/lib/utils";
import PullToRefresh from "@/components/PullToRefresh";
import { CornerFiligree, DiamondDivider } from "@/components/ui/IslamicPatterns";

export const Route = createFileRoute("/_authed/saved")({
  head: () => ({ meta: [{ title: "Saved & Notes — Sakina by Nurway" }] }),
  component: SavedPage,
});

const FILTERS = [
  { id: "all", ar: "الكل", en: "All" },
  { id: "ayah", ar: "آيات", en: "Ayahs" },
  { id: "hadith", ar: "أحاديث", en: "Hadith" },
  { id: "notes", ar: "ملاحظات", en: "Notes" },
];

function SavedPage() {
  const { prefs } = usePrefs();
  const isAr = prefs.language !== "en";
  const [filter, setFilter] = useState("all");
  const { data, loading, error, reload } = useAsync(
    () => account.entities.Bookmark.list({ sort: "-created_date", limit: 200 }),
    []
  );

  const items = Array.isArray(data) ? data : data?.items || [];
  const counts = useMemo(
    () => ({
      all: items.length,
      ayah: items.filter((item) => item.kind === "ayah").length,
      hadith: items.filter((item) => item.kind !== "ayah").length,
      notes: items.filter((item) => Boolean(item.note)).length,
    }),
    [items]
  );

  const filtered = items.filter((item) => {
    if (filter === "all") return true;
    if (filter === "notes") return Boolean(item.note);
    return item.kind === filter;
  });

  const remove = async (item) => {
    try {
      await account.entities.Bookmark.delete(item.id);
      reload();
      toast(isAr ? "تمت الإزالة" : "Removed", {
        action: {
          label: isAr ? "تراجع" : "Undo",
          onClick: async () => {
            try {
              const {
                id: _id,
                entity: _e,
                storageKey: _s,
                created_by_id: _o,
                created_date: _c,
                updated_date: _u,
                ...rest
              } = item;
              await account.entities.Bookmark.create(rest);
              reload();
            } catch {
              toast.error(isAr ? "تعذّر التراجع" : "Could not restore item");
            }
          },
        },
      });
    } catch {
      toast.error(isAr ? "تعذّرت الإزالة" : "Could not remove item");
    }
  };

  return (
    <PullToRefresh onRefresh={reload}>
      <div className="mx-auto w-full max-w-6xl px-4 pb-32 pt-6 sm:px-6 lg:px-10 lg:pb-20">
        <header className="border-b border-border/70 pb-5">
          <p className="text-[12.5px] font-medium text-gold-ink">
            {isAr ? "المحفوظات والملاحظات" : "Saved & Notes"}
          </p>
          <h1 className="mt-1.5 font-display text-[32px] font-normal leading-tight text-foreground sm:text-[38px]">
            {isAr ? "رفّك الهادئ." : "Your quiet shelf."}
          </h1>
          <p className="mt-1.5 max-w-xl text-[13.5px] text-muted-foreground">
            {isAr
              ? "كل ما تحفظه يبقى على هذا الجهاز فورًا دون تسجيل دخول."
              : "Every bookmarked verse, hadith, and reflection stays immediately on this device."}
          </p>
        </header>

        <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
          {/* Primary 8-column saved manuscript ledger */}
          <section className="lg:col-span-8">
            {/* Mobile inline hairline tabs */}
            <div className="mb-6 flex items-center gap-2 overflow-x-auto border-b border-border/70 no-scrollbar lg:hidden">
              {FILTERS.map((item) => {
                const active = filter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFilter(item.id)}
                    className={cn(
                      "inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 text-[13px] transition",
                      active
                        ? "border-gold font-medium text-foreground"
                        : "border-transparent text-muted-foreground"
                    )}
                  >
                    <span>{isAr ? item.ar : item.en}</span>
                    <span className="text-[11.5px] tabular-nums opacity-75">
                      {digits(counts[item.id] || 0, prefs.language)}
                    </span>
                  </button>
                );
              })}
            </div>

            {loading ? (
              <p className="flex items-center gap-2 py-8 text-[13px] text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin text-gold" />
                {isAr ? "جارٍ تحميل محفوظاتك…" : "Loading your bookmarks…"}
              </p>
            ) : error ? (
              <p className="py-8 text-[13px] text-muted-foreground">
                {isAr ? "تعذّر تحميل المحفوظات." : "Could not load saved items."}
              </p>
            ) : filtered.length === 0 ? (
              <div className="folio-plate relative overflow-hidden px-6 py-12 text-center sm:px-10">
                <CornerFiligree className="absolute start-3 top-3 h-6 w-6 opacity-70" />
                <CornerFiligree className="absolute end-3 top-3 h-6 w-6 -scale-x-100 opacity-70" />
                <CornerFiligree className="absolute bottom-3 start-3 h-6 w-6 -scale-y-100 opacity-70" />
                <CornerFiligree className="absolute bottom-3 end-3 h-6 w-6 scale-[-1] opacity-70" />

                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-gold/40 bg-gold-soft/30 text-gold">
                  <Bookmark className="h-6 w-6" strokeWidth={1.5} />
                </div>
                <h2 className="mt-5 font-display text-[24px] font-normal text-foreground">
                  {isAr ? "لا محفوظات في هذا القسم بعد" : "Nothing saved here yet"}
                </h2>
                <p className="mx-auto mt-2 max-w-sm text-[13.5px] leading-relaxed text-muted-foreground">
                  {isAr
                    ? "اضغط أي آية أثناء القراءة واختر حفظ، أو احتفظ بحديث ليعود إليك هنا متى شئت."
                    : "Bookmark any ayah while reading or save a hadith narration to keep it close for reflection."}
                </p>
                <DiamondDivider className="mx-auto my-6 w-36" />
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <Link
                    to="/quran"
                    className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-full bg-primary px-5 text-[13px] font-medium text-primary-foreground transition hover:bg-primary/90"
                  >
                    {isAr ? "افتح القرآن" : "Open Quran"}
                  </Link>
                  <Link
                    to="/hadith"
                    className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-full border border-border/80 px-5 text-[13px] font-medium text-foreground transition hover:bg-secondary"
                  >
                    {isAr ? "تصفّح الحديث" : "Browse Hadith"}
                  </Link>
                </div>
              </div>
            ) : (
              <ul className="ledger-list">
                {filtered.map((item) => (
                  <li key={item.id} className="ledger-row py-6">
                    <article>
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-[12.5px] font-medium text-gold-ink">
                          {item.reference}
                          <span className="mx-2 text-border">·</span>
                          <span className="font-normal text-muted-foreground">
                            {item.kind === "ayah"
                              ? isAr
                                ? "آية"
                                : "Ayah"
                              : isAr
                                ? "حديث"
                                : "Hadith"}
                          </span>
                        </p>
                        <button
                          type="button"
                          onClick={() => remove(item)}
                          aria-label={isAr ? "إزالة الحفظ" : "Remove bookmark"}
                          className="-m-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-destructive active:scale-95"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.6} />
                        </button>
                      </div>

                      {item.arabic ? (
                        <p
                          dir="rtl"
                          className={cn(
                            "mt-3 leading-[2] text-foreground",
                            item.kind === "ayah"
                              ? "font-quran text-[24px]"
                              : "font-arabic text-[20px]"
                          )}
                        >
                          {item.arabic}
                        </p>
                      ) : null}

                      {item.translation ? (
                        <p className="mt-2.5 max-w-[68ch] text-[14px] leading-[1.7] text-muted-foreground">
                          {item.translation}
                        </p>
                      ) : null}

                      {item.note ? (
                        <div className="mt-3.5 rounded-lg border border-gold/30 bg-gold-soft/30 px-4 py-3 text-[13.5px] leading-relaxed text-foreground">
                          <span className="font-medium text-gold-ink">
                            {isAr ? "ملاحظة: " : "Note: "}
                          </span>
                          {item.note}
                        </div>
                      ) : null}

                      <div className="mt-3.5">
                        {item.kind === "ayah" ? (
                          <Link
                            to="/quran/$surahId"
                            params={{ surahId: String(item.surah_id) }}
                            search={{ ayah: item.ayah_number, page: item.page }}
                            className="inline-flex min-h-[36px] items-center text-[12.5px] font-medium text-primary underline-offset-4 hover:underline"
                          >
                            {isAr ? "افتح في المصحف" : "Open in Quran"}
                          </Link>
                        ) : (
                          <Link
                            to="/hadith/$collection"
                            params={{ collection: item.collection }}
                            className="inline-flex min-h-[36px] items-center text-[12.5px] font-medium text-primary underline-offset-4 hover:underline"
                          >
                            {isAr ? "افتح المجموعة" : "Open collection"}
                          </Link>
                        )}
                      </div>
                    </article>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Secondary 4-column filter & counts rail */}
          <aside className="hidden lg:col-span-4 lg:block lg:border-s lg:border-border/70 lg:ps-8">
            <div className="sticky top-8">
              <h2 className="font-display text-[19px] font-normal text-foreground">
                {isAr ? "تصنيف المحفوظات" : "Filter shelf"}
              </h2>
              <ul className="ledger-list mt-3">
                {FILTERS.map((item) => {
                  const active = filter === item.id;
                  return (
                    <li key={item.id} className="ledger-row">
                      <button
                        type="button"
                        aria-pressed={active}
                        onClick={() => setFilter(item.id)}
                        className={cn(
                          "flex min-h-[48px] w-full items-center justify-between py-2.5 text-start text-[13.5px] transition",
                          active
                            ? "font-medium text-primary"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        <span>{isAr ? item.ar : item.en}</span>
                        <span className="tabular-nums text-[12.5px]">
                          {digits(counts[item.id] || 0, prefs.language)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-5 text-[12px] leading-relaxed text-muted-foreground">
                {isAr
                  ? "يمكنك تصدير كل محفوظاتك وملاحظاتك كملف JSON من صفحة البيانات المحلية."
                  : "Export all bookmarks and notes anytime as a JSON backup from Local Data."}
              </p>
              <Link
                to="/profile"
                className="mt-3 inline-flex items-center text-[12.5px] font-medium text-primary underline-offset-4 hover:underline"
              >
                {isAr ? "إدارة النسخ الاحتياطي" : "Manage local backup"}
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </PullToRefresh>
  );
}