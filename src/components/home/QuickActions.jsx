import { Link } from "@tanstack/react-router";
import { BookOpen, CalendarDays, Compass, Disc3, Fingerprint, Library } from "lucide-react";
import { usePrefs } from "@/lib/prefs";

const ACTIONS = [
  { to: "/quran", key: "nav.quran", icon: BookOpen },
  { to: "/hadith", key: "nav.hadith", icon: Library },
  { to: "/qibla", key: "prayer.qibla", icon: Compass },
  { to: "/tasbeeh", key: "tasbeeh.title", icon: Fingerprint },
  { to: "/calendar", key: "calendar.title", icon: CalendarDays },
  { to: "/player", key: "player.title", icon: Disc3 },
];

export default function QuickActions() {
  const { t } = usePrefs();

  return (
    <section>
      <h2 className="mb-3 text-[12.5px] font-medium text-gold-ink">
        {t("home.quickActions")}
      </h2>
      <div className="grid grid-cols-3 divide-x divide-y divide-border/70 rtl:divide-x-reverse overflow-hidden rounded-[18px] border border-border/80 bg-card/85">
        {ACTIONS.map((action) => (
          <Link
            key={action.to}
            to={action.to}
            className="group flex min-h-[78px] flex-col items-center justify-center gap-1.5 px-2 py-3 text-center transition-colors hover:bg-secondary/65 active:scale-[0.98]"
          >
            <action.icon
              className="h-[19px] w-[19px] text-primary dark:text-gold-ink transition-transform duration-150 group-hover:-translate-y-0.5"
              strokeWidth={1.6}
            />
            <span className="max-w-full truncate text-[12px] font-medium text-foreground">
              {t(action.key)}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
