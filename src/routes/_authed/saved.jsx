import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Bookmark, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { account } from "@/lib/account";
import { useAsync } from "@/lib/useAsync";
import PullToRefresh from "@/components/PullToRefresh";

export const Route = createFileRoute("/_authed/saved")({
  head: () => ({ meta: [{ title: "المحفوظات — سكينة" }] }),
  component: SavedPage,
});

const FILTERS = [
  { id: "all", label: "الكل" },
  { id: "ayah", label: "آيات" },
  { id: "hadith", label: "أحاديث" },
  { id: "notes", label: "ملاحظات" },
];

function SavedPage() {
  const [filter, setFilter] = useState("all");
  const { data, loading, error, reload } = useAsync(
    () => account.entities.Bookmark.list({ sort: "-created_date", limit: 200 }),
    []
  );

  const items = Array.isArray(data) ? data : data?.items || [];
  const filtered = items.filter((item) => {
    if (filter === "all") return true;
    if (filter === "notes") return Boolean(item.note);
    return item.kind === filter;
  });

  const remove = async (item) => {
    try {
      await account.entities.Bookmark.delete(item.id);
      reload();
      toast("تمت الإزالة", {
        action: {
          label: "تراجع",
          onClick: async () => {
            try {
              const { id: _id, created_by_id: _o, created_date: _c, updated_date: _u, ...rest } = item;
              await account.entities.Bookmark.create(rest);
              reload();
            } catch {
              toast.error("تعذّر التراجع");
            }
          },
        },
      });
    } catch {
      toast.error("تعذّرت الإزالة");
    }
  };

  return (
    <PullToRefresh onRefresh={reload}>
      <div className="mx-auto w-full max-w-3xl px-4 pb-32 pt-6 sm:px-6 lg:pb-20">
      <header>
        <p className="text-[12px] font-medium text-muted-foreground">المحفوظات</p>
        <h1 className="mt-2 font-display text-[30px] font-light tracking-tight">رفّك الهادئ.</h1>
      </header>

      <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={
              filter === item.id
                ? "shrink-0 rounded-full bg-primary px-4 py-1.5 text-[12px] text-primary-foreground"
                : "shrink-0 rounded-full border border-border/70 px-4 py-1.5 text-[12px] text-muted-foreground"
            }
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="mt-8 flex items-center gap-2 text-[12px] text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> جارٍ تحميل محفوظاتك…
        </p>
      ) : error ? (
        <p className="mt-8 text-[12.5px] text-muted-foreground">تعذّر تحميل المحفوظات.</p>
      ) : filtered.length === 0 ? (
        <div className="mt-12 text-center">
          <Bookmark className="mx-auto h-5 w-5 text-muted-foreground" strokeWidth={1.5} />
          <p className="mt-3 text-[13.5px]">لا محفوظات بعد</p>
          <p className="mx-auto mt-1 max-w-xs text-[11.5px] leading-relaxed text-muted-foreground">
            اضغط أي آية أثناء القراءة واختر حفظ، أو احفظ حديثًا ليبقى هنا.
          </p>
          <Link
            to="/quran"
            className="mt-5 inline-block rounded-full bg-primary px-5 py-2 text-[12px] text-primary-foreground"
          >
            افتح القرآن
          </Link>
        </div>
      ) : (
        <div className="mt-4 space-y-2.5">
          {filtered.map((item) => (
            <article key={item.id} className="card-soft p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="text-[12px] font-medium text-muted-foreground">
                  {item.reference}
                </p>
                <button
                  type="button"
                  onClick={() => remove(item)}
                  aria-label="إزالة الحفظ"
                  className="flex h-11 w-11 -m-2 items-center justify-center rounded-full text-muted-foreground transition hover:text-destructive active:scale-95"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {item.arabic ? (
                <p dir="rtl" className="mt-2 line-clamp-2 font-quran text-[19px] leading-loose">
                  {item.arabic}
                </p>
              ) : null}
              {item.translation ? (
                <p className="mt-2 line-clamp-3 text-[13px] leading-relaxed text-muted-foreground">
                  {item.translation}
                </p>
              ) : null}
              {item.note ? (
                <p className="mt-3 rounded-xl border border-gold/30 bg-gold-soft/30 px-3 py-2 text-[12.5px]">
                  {item.note}
                </p>
              ) : null}

              <div className="mt-3">
                {item.kind === "ayah" ? (
                  <Link
                    to="/quran/$surahId"
                    params={{ surahId: String(item.surah_id) }}
                    search={{ ayah: item.ayah_number }}
                    className="text-[11.5px] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                  >
                    افتح في القرآن
                  </Link>
                ) : (
                  <Link
                    to="/hadith/$collection"
                    params={{ collection: item.collection }}
                    className="text-[11.5px] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                  >
                    افتح المجموعة
                  </Link>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      </div>
    </PullToRefresh>
  );
}