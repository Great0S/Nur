import { createFileRoute, Link } from "@tanstack/react-router";
import { Bookmark, Flame, LogOut, Moon, Sun } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { useTheme } from "@/lib/theme";
import { useAsync } from "@/lib/useAsync";
import { base44 } from "@/api/base44Client";
import DeleteAccountDialog from "@/components/DeleteAccountDialog";

export const Route = createFileRoute("/_authed/profile")({
  head: () => ({ meta: [{ title: "الملف الشخصي — سكينة" }] }),
  component: ProfilePage,
});

function ProfilePage() {
  const { user, logout } = useAuth();
  const { mode, cycle } = useTheme();
  const { data: bookmarks } = useAsync(
    () => base44.entities.Bookmark.list({ sort: "-created_date", limit: 200 }),
    []
  );
  const { data: tasbeeh } = useAsync(
    () => base44.entities.TasbeehLog.list({ sort: "-created_date", limit: 60 }),
    []
  );

  const bookmarkItems = Array.isArray(bookmarks) ? bookmarks : bookmarks?.items || [];
  const tasbeehItems = Array.isArray(tasbeeh) ? tasbeeh : tasbeeh?.items || [];
  const totalCount = tasbeehItems.reduce((sum, item) => sum + (item.count || 0), 0);
  const days = new Set(tasbeehItems.map((item) => item.day)).size;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-32 pt-6 sm:px-6 lg:pb-20">
      <header className="animate-fade-up">
        <p className="text-[10px] uppercase tracking-[0.32em] text-muted-foreground">الملف الشخصي</p>
        <h1 className="mt-2 font-display text-[30px] font-light tracking-tight">
          {user?.full_name || "قارئ"}
        </h1>
        <p className="mt-1 text-[12.5px] text-muted-foreground">{user?.email}</p>
      </header>

      <div className="mt-5 grid grid-cols-3 gap-2.5">
        {[
          { label: "محفوظات", value: bookmarkItems.length, icon: Bookmark },
          { label: "ذكر", value: totalCount, icon: Flame },
          { label: "أيام", value: days, icon: Moon },
        ].map((stat) => (
          <div key={stat.label} className="card-soft px-3 py-4 text-center">
            <stat.icon className="mx-auto h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
            <p className="mt-2 font-display text-[22px] font-light tabular-nums">{stat.value}</p>
            <p className="mt-0.5 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              {stat.label}
            </p>
          </div>
        ))}
      </div>

      <div className="card-soft mt-3 divide-y divide-border/50">
        <Link to="/saved" className="flex items-center justify-between px-4 py-3.5">
          <span className="text-[13px]">المحفوظات والملاحظات</span>
          <span className="text-[11px] text-muted-foreground">{bookmarkItems.length}</span>
        </Link>
        <button
          type="button"
          onClick={cycle}
          className="flex w-full items-center justify-between px-4 py-3.5 text-left"
        >
          <span className="text-[13px]">المظهر</span>
          <span className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
            {mode === "light" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            {mode}
          </span>
        </button>
        <Link to="/settings" className="flex items-center justify-between px-4 py-3.5">
          <span className="text-[13px]">الإعدادات</span>
          <span className="text-[11px] text-muted-foreground">فتح</span>
        </Link>
        <button
          type="button"
          onClick={() => logout()}
          className="flex w-full items-center justify-between px-4 py-3.5 text-left text-muted-foreground"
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