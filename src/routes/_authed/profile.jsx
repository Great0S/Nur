import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Bookmark, Flame, LogOut, Moon, Sun } from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { useAuth } from "@/lib/AuthContext";
import { useTheme } from "@/lib/theme";
import { useAsync } from "@/lib/useAsync";
import { account } from "@/lib/account";
import DeleteAccountDialog from "@/components/DeleteAccountDialog";

export const Route = createFileRoute("/_authed/profile")({
  head: () => ({ meta: [{ title: "الملف الشخصي — سكينة" }] }),
  component: ProfilePage,
});

function ProfilePage() {
  const { user, logout } = useAuth();
  const { mode, cycle } = useTheme();
  const { data: bookmarks, loading: bookmarksLoading } = useAsync(
    () => account.entities.Bookmark.list({ sort: "-created_date", limit: 200 }),
    []
  );
  const { data: tasbeeh, loading: tasbeehLoading } = useAsync(
    () => account.entities.TasbeehLog.list({ sort: "-created_date", limit: 60 }),
    []
  );

  const bookmarkItems = Array.isArray(bookmarks) ? bookmarks : bookmarks?.items || [];
  const tasbeehItems = Array.isArray(tasbeeh) ? tasbeeh : tasbeeh?.items || [];
  const totalCount = tasbeehItems.reduce((sum, item) => sum + (item.count || 0), 0);
  const days = new Set(tasbeehItems.map((item) => item.day)).size;
  const themeLabel = mode === "light" ? "فاتح" : mode === "dark" ? "داكن" : "أسود";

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
        label: d.toLocaleDateString("ar-SA", { weekday: "short" }),
        count: byDay.get(key) || 0,
      });
    }
    return out;
  }, [tasbeehItems]);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-32 pt-6 sm:px-6 lg:pb-20">
      <header className="">
        <p className="text-[12px] font-medium text-muted-foreground">الملف الشخصي</p>
        <h1 className="mt-2 font-display text-[30px] font-light tracking-tight">
          {user?.full_name || "قارئ"}
        </h1>
        <p className="mt-1 text-[12.5px] text-muted-foreground">{user?.email}</p>
      </header>

      <div className="mt-5 grid grid-cols-3 gap-2.5">
        {[
          { label: "محفوظات", value: bookmarksLoading ? "—" : bookmarkItems.length, icon: Bookmark },
          { label: "ذكر", value: tasbeehLoading ? "—" : totalCount, icon: Flame },
          { label: "أيام", value: tasbeehLoading ? "—" : days, icon: Moon },
        ].map((stat) => (
          <div key={stat.label} className="card-soft px-3 py-4 text-center">
            <stat.icon className="mx-auto h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
            <p className="mt-2 font-display text-[22px] font-light tabular-nums">{stat.value}</p>
            <p className="mt-0.5 text-[12px] font-medium text-muted-foreground">
              {stat.label}
            </p>
          </div>
        ))}
      </div>

      <section className="card-soft mt-3 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[12.5px] font-medium text-muted-foreground">نشاط الذكر (آخر ٧ أيام)</h2>
          <span className="text-[11.5px] tabular-nums text-muted-foreground">{totalCount}</span>
        </div>
        <div className="h-[132px] w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weekly} margin={{ top: 6, right: 4, left: 4, bottom: 0 }}>
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
              />
              <Tooltip
                cursor={{ fill: "hsl(var(--secondary) / 0.6)" }}
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "12px",
                  fontSize: "12px",
                  color: "hsl(var(--foreground))",
                }}
              />
              <Bar dataKey="count" fill="hsl(var(--gold))" radius={[8, 8, 4, 4]} maxBarSize={32} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="card-soft mt-3 divide-y divide-border/50">
        <Link to="/saved" className="flex items-center justify-between px-4 py-3.5">
          <span className="text-[13px]">المحفوظات والملاحظات</span>
          <span className="text-[11px] text-muted-foreground">
            {bookmarksLoading ? "—" : bookmarkItems.length}
          </span>
        </Link>
        <button
          type="button"
          onClick={cycle}
          className="flex w-full items-center justify-between px-4 py-3.5 text-start"
        >
          <span className="text-[13px]">المظهر</span>
          <span className="flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground">
            {mode === "light" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            {themeLabel}
          </span>
        </button>
        <Link to="/settings" className="flex items-center justify-between px-4 py-3.5">
          <span className="text-[13px]">الإعدادات</span>
          <span className="text-[11px] text-muted-foreground">فتح</span>
        </Link>
        <button
          type="button"
          onClick={() => logout()}
          className="flex w-full items-center justify-between px-4 py-3.5 text-start text-muted-foreground"
        >
          <span className="text-[13px]">تسجيل الخروج</span>
          <LogOut className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4">
        <DeleteAccountDialog className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-destructive/40 py-2.5 text-[12px] text-destructive transition hover:bg-destructive/10" />
      </div>
    </div>
  );
}