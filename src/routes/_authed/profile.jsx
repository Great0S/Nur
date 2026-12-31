import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Bookmark,
  Database,
  Download,
  Flame,
  HardDrive,
  Moon,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { toast } from "sonner";
import { usePrefs } from "@/lib/prefs";
import { useTheme } from "@/lib/theme";
import { useAsync } from "@/lib/useAsync";
import {
  account,
  clearAllLocalData,
  exportLocalBackup,
  getStorageSummary,
  importLocalBackup,
} from "@/lib/account";
import { cacheClearAsync } from "@/lib/offlineCache";
import { formatBytes } from "@/lib/storageSchema";
import { MUSHAF_TOTAL_PAGES } from "@/lib/mushafModel";
import { digits } from "@/lib/format";
import { CornerFiligree, DiamondDivider } from "@/components/ui/IslamicPatterns";

export const Route = createFileRoute("/_authed/profile")({
  head: () => ({ meta: [{ title: "Local Data & Backup — Sakina by Nurway" }] }),
  component: ProfilePage,
});

function ProfilePage() {
  const { prefs } = usePrefs();
  const isAr = prefs.language !== "en";
  const { mode, cycle } = useTheme();
  const fileRef = useRef(null);
  const [summary, setSummary] = useState(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const { data: bookmarks, loading: bookmarksLoading, reload: reloadBookmarks } = useAsync(
    () => account.entities.Bookmark.list({ sort: "-created_date", limit: 200 }),
    []
  );
  const { data: tasbeeh, loading: tasbeehLoading, reload: reloadTasbeeh } = useAsync(
    () => account.entities.TasbeehLog.list({ sort: "-created_date", limit: 60 }),
    []
  );

  const refreshSummary = () => {
    getStorageSummary().then(setSummary).catch(() => {});
  };

  useEffect(() => {
    refreshSummary();
  }, []);

  const bookmarkItems = Array.isArray(bookmarks) ? bookmarks : bookmarks?.items || [];
  const tasbeehItems = Array.isArray(tasbeeh) ? tasbeeh : tasbeeh?.items || [];
  const totalCount = tasbeehItems.reduce((sum, item) => sum + (item.count || 0), 0);
  const days = new Set(tasbeehItems.map((item) => item.day)).size;
  const themeLabel =
    mode === "light"
      ? isAr
        ? "ورقي فاتح"
        : "Warm Paper"
      : mode === "dark"
        ? isAr
          ? "مخطوطة داكنة"
          : "Manuscript Dark"
        : isAr
          ? "أسود خالص"
          : "AMOLED";

  const weekly = useMemo(() => {
    const byDay = new Map();
    for (const row of tasbeehItems) {
      if (!row?.day) continue;
      byDay.set(row.day, (byDay.get(row.day) || 0) + (row.count || 0));
    }
    const out = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - offset);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate()
      ).padStart(2, "0")}`;
      out.push({
        label: d.toLocaleDateString(isAr ? "ar-SA" : "en-US", { weekday: "short" }),
        count: byDay.get(key) || 0,
      });
    }
    return out;
  }, [tasbeehItems, isAr]);

  const handleExport = async () => {
    try {
      const envelope = await exportLocalBackup();
      const blob = new Blob([JSON.stringify(envelope, null, 2)], {
        type: "application/json;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      const stamp = new Date().toISOString().slice(0, 10);
      anchor.href = url;
      anchor.download = `sakina-backup-${stamp}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      toast.success(isAr ? "تم تصدير النسخة الاحتياطية" : "Backup exported as JSON.");
    } catch {
      toast.error(isAr ? "تعذّر التصدير" : "Could not export backup.");
    }
  };

  const handleImportFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const result = await importLocalBackup(text, { replace: false });
      if (!result.ok) {
        toast.error(result.error || (isAr ? "ملف غير صالح" : "Invalid backup file."));
        return;
      }
      reloadBookmarks();
      reloadTasbeeh();
      refreshSummary();
      toast.success(
        isAr
          ? `تمت استعادة ${digits(result.totalRecords, prefs.language)} سجل بنجاح`
          : `Imported ${result.totalRecords} records.`
      );
    } catch {
      toast.error(isAr ? "تعذّرت قراءة الملف" : "Could not read backup file.");
    }
  };

  const handleResetLocalData = async () => {
    await clearAllLocalData();
    setConfirmClear(false);
    reloadBookmarks();
    reloadTasbeeh();
    refreshSummary();
    toast.success(isAr ? "تم مسح البيانات المحلية" : "Local records cleared.");
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-32 pt-6 sm:px-6 lg:px-10 lg:pb-20">
      <header className="border-b border-border/70 pb-5">
        <p className="text-[12.5px] font-medium text-gold-ink">
          {isAr ? "البيانات المحلية والنسخ الاحتياطي" : "Local Data & Backup"}
        </p>
        <h1 className="mt-1.5 font-display text-[32px] font-normal leading-tight text-foreground sm:text-[38px]">
          {isAr ? "بياناتك لك وحدك." : "Your data stays yours."}
        </h1>
        <p className="mt-1.5 max-w-xl text-[13.5px] text-muted-foreground">
          {isAr
            ? "سكينة من Nurway تحفظ كل شيء على جهازك في IndexedDB دون حساب أو تتبّع أو سحابة."
            : "Sakina by Nurway stores everything locally in IndexedDB — no account, no cloud, no tracking."}
        </p>
      </header>

      <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
        {/* Primary 7-column activity metrics & device storage breakdown */}
        <section className="space-y-8 lg:col-span-7">
          {/* Open hairline-divided summary strip */}
          <div className="grid grid-cols-3 divide-x divide-border/70 border-y border-border/70 rtl:divide-x-reverse">
            {[
              {
                label: isAr ? "محفوظات" : "Bookmarks",
                value: bookmarksLoading ? "—" : digits(bookmarkItems.length, prefs.language),
                icon: Bookmark,
              },
              {
                label: isAr ? "ذكر" : "Dhikr",
                value: tasbeehLoading ? "—" : digits(totalCount, prefs.language),
                icon: Flame,
              },
              {
                label: isAr ? "أيام" : "Days",
                value: tasbeehLoading ? "—" : digits(days, prefs.language),
                icon: Moon,
              },
            ].map((stat) => (
              <div key={stat.label} className="px-3 py-5 text-center">
                <stat.icon className="mx-auto h-4 w-4 text-gold" strokeWidth={1.6} />
                <p className="mt-2 font-display text-[28px] font-normal leading-none tabular-nums text-foreground">
                  {stat.value}
                </p>
                <p className="mt-1.5 text-[12px] text-muted-foreground">{stat.label}</p>
              </div>
            ))}
          </div>

          {/* 7-day Dhikr Recharts bar visualization */}
          <div>
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h2 className="font-display text-[20px] font-normal text-foreground">
                {isAr ? "نشاط الذكر (آخر ٧ أيام)" : "Dhikr activity (last 7 days)"}
              </h2>
              <span className="text-[12.5px] tabular-nums text-muted-foreground">
                {digits(totalCount, prefs.language)}
              </span>
            </div>
            <div className="h-[168px] w-full border-b border-border/70 pb-3" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weekly} margin={{ top: 10, right: 6, left: 6, bottom: 0 }}>
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11.5, fill: "hsl(var(--muted-foreground))" }}
                  />
                  <Tooltip
                    cursor={{ fill: "hsl(var(--secondary) / 0.55)" }}
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "10px",
                      fontSize: "12px",
                      color: "hsl(var(--foreground))",
                    }}
                  />
                  <Bar
                    dataKey="count"
                    fill="hsl(var(--gold))"
                    radius={[6, 6, 2, 2]}
                    maxBarSize={36}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Hairline <dl> device storage breakdown */}
          <div>
            <div className="flex items-center gap-2.5">
              <HardDrive className="h-[18px] w-[18px] text-gold" strokeWidth={1.7} />
              <h2 className="font-display text-[20px] font-normal text-foreground">
                {isAr ? "مساحة التخزين على الجهاز" : "Device storage breakdown"}
              </h2>
            </div>
            <dl className="ledger-list mt-3 text-[13.5px]">
              <div className="ledger-row flex items-center justify-between gap-4 py-3.5">
                <dt className="text-muted-foreground">
                  {isAr ? "النصوص والترجمات والتفسير" : "Text & translation cache"}
                </dt>
                <dd className="tabular-nums text-foreground">
                  {formatBytes(summary?.textCacheBytes || 0, prefs.language)}
                </dd>
              </div>
              <div className="ledger-row flex items-center justify-between gap-4 py-3.5">
                <dt className="text-muted-foreground">
                  {isAr ? "صفحات مصحف المدينة" : "Madinah Mushaf pages"}
                </dt>
                <dd className="tabular-nums text-foreground">
                  {digits(summary?.mushafPagesCount || 0, prefs.language)} /{" "}
                  {digits(MUSHAF_TOTAL_PAGES, prefs.language)} ·{" "}
                  {formatBytes(summary?.mushafBytes || 0, prefs.language)}
                </dd>
              </div>
              <div className="ledger-row flex items-center justify-between gap-4 py-3.5">
                <dt className="text-muted-foreground">
                  {isAr ? "التلاوات المحفوظة" : "Downloaded audio"}
                </dt>
                <dd className="tabular-nums text-foreground">
                  {digits(summary?.audioCount || 0, prefs.language)} ·{" "}
                  {formatBytes(summary?.audioBytes || 0, prefs.language)}
                </dd>
              </div>
            </dl>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={async () => {
                  await cacheClearAsync();
                  refreshSummary();
                  toast.success(isAr ? "تم مسح ذاكرة النصوص" : "Text cache cleared.");
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full border border-border/80 px-4 text-[12.5px] text-muted-foreground transition hover:text-foreground"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {isAr ? "مسح ذاكرة النصوص" : "Clear text cache"}
              </button>
              <Link
                to="/offline"
                className="inline-flex min-h-[40px] items-center whitespace-nowrap rounded-full border border-border/80 px-4 text-[12.5px] text-foreground transition hover:bg-secondary"
              >
                {isAr ? "إدارة التلاوات" : "Manage audio"}
              </Link>
            </div>
          </div>
        </section>

        {/* Secondary 5-column Backup & Restore folio + Danger Zone */}
        <aside className="space-y-6 lg:col-span-5">
          <div className="folio-plate relative overflow-hidden p-5 sm:p-6">
            <CornerFiligree className="absolute start-2.5 top-2.5 h-5 w-5 opacity-70" />
            <CornerFiligree className="absolute end-2.5 top-2.5 h-5 w-5 -scale-x-100 opacity-70" />

            <div className="flex items-center gap-2.5">
              <Database className="h-[18px] w-[18px] text-primary" strokeWidth={1.7} />
              <h2 className="font-display text-[20px] font-normal text-foreground">
                {isAr ? "النسخ الاحتياطي والاستعادة" : "Backup & restore"}
              </h2>
            </div>
            <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
              {isAr
                ? "صدّر محفوظاتك وملاحظاتك وسجل التسبيح وتفضيلاتك إلى ملف JSON لنقله أو حفظه بأمان."
                : "Export bookmarks, notes, tasbeeh history, and preferences to a portable JSON file."}
            </p>

            <div className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-primary px-4 text-[13px] font-medium text-primary-foreground transition hover:bg-primary/90 active:scale-[0.98]"
              >
                <Download className="h-4 w-4 shrink-0" />
                {isAr ? "تصدير نسخة" : "Export backup"}
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-border/80 bg-card px-4 text-[13px] font-medium text-foreground transition hover:bg-secondary active:scale-[0.98]"
              >
                <Upload className="h-4 w-4 shrink-0" />
                {isAr ? "استيراد نسخة" : "Import backup"}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>

            <DiamondDivider className="my-5" />

            <ul className="ledger-list">
              <li className="ledger-row">
                <Link
                  to="/saved"
                  className="flex min-h-[46px] items-center justify-between text-[13.5px] transition hover:text-primary"
                >
                  <span>{isAr ? "المحفوظات والملاحظات" : "Saved & Notes"}</span>
                  <span className="tabular-nums text-[12.5px] text-muted-foreground">
                    {bookmarksLoading ? "—" : digits(bookmarkItems.length, prefs.language)}
                  </span>
                </Link>
              </li>
              <li className="ledger-row">
                <button
                  type="button"
                  onClick={cycle}
                  className="flex min-h-[46px] w-full items-center justify-between text-start text-[13.5px] transition hover:text-primary"
                >
                  <span>{isAr ? "المظهر" : "Theme"}</span>
                  <span className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
                    {mode === "light" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                    {themeLabel}
                  </span>
                </button>
              </li>
              <li className="ledger-row">
                <Link
                  to="/settings"
                  className="flex min-h-[46px] items-center justify-between text-[13.5px] transition hover:text-primary"
                >
                  <span>{isAr ? "الإعدادات" : "Settings"}</span>
                  <span className="text-[12.5px] text-muted-foreground">
                    {isAr ? "فتح" : "Open"}
                  </span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Protected Reset confirmation */}
          <div className="pt-1">
            {confirmClear ? (
              <div className="rounded-lg border border-destructive/45 bg-destructive/5 px-4 py-4">
                <p className="text-[13px] leading-relaxed text-destructive">
                  {isAr
                    ? "هل تريد مسح جميع المحفوظات وسجل التسبيح من هذا الجهاز نهائيًا؟"
                    : "Permanently remove all bookmarks, notes, and tasbeeh logs from this device?"}
                </p>
                <div className="mt-3 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleResetLocalData}
                    className="min-h-10 whitespace-nowrap rounded-full bg-destructive px-4 text-[12.5px] font-medium text-destructive-foreground"
                  >
                    {isAr ? "تأكيد المسح" : "Delete"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="min-h-10 whitespace-nowrap rounded-full border border-border px-4 text-[12.5px] text-foreground"
                  >
                    {isAr ? "إلغاء" : "Cancel"}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-destructive/35 px-4 text-[13px] text-destructive transition hover:bg-destructive/10"
              >
                <Trash2 className="h-4 w-4 shrink-0" />
                {isAr ? "مسح جميع السجلات المحلية" : "Clear all local records"}
              </button>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}