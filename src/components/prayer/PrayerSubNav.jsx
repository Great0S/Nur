import { Link, useRouterState } from "@tanstack/react-router";
import { CalendarDays, Clock, Compass } from "lucide-react";
import { usePrefs } from "@/lib/prefs";
import { cn } from "@/lib/utils";

const ITEMS = [
  { to: "/prayer", icon: Clock, ar: "الأوقات", en: "Times" },
  { to: "/qibla", icon: Compass, ar: "القبلة", en: "Qibla" },
  { to: "/calendar", icon: CalendarDays, ar: "التقويم", en: "Calendar" },
];

export default function PrayerSubNav({ className }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { prefs } = usePrefs();
  const isAr = prefs.language !== "en";

  return (
    <nav
      aria-label={isAr ? "أدوات الصلاة" : "Prayer tools"}
      className={cn(
        "grid grid-cols-3 gap-1 rounded-2xl border border-border/60 bg-secondary/70 p-1",
        className
      )}
    >
      {ITEMS.map((item) => {
        const active = pathname === item.to;
        return (
          <Link
            key={item.to}
            to={item.to}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2 text-[12.5px] font-medium transition-colors active:scale-[0.98]",
              active
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <item.icon className="h-4 w-4 shrink-0" strokeWidth={active ? 2 : 1.6} />
            <span>{isAr ? item.ar : item.en}</span>
          </Link>
        );
      })}
    </nav>
  );
}
