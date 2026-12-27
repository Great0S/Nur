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
      <h2
        className="mb-3 text-[11px] uppercase tracking-[0.26em]"
        style={{ color: "hsl(var(--gold))" }}
      >
        {t("home.quickActions")}
      </h2>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {ACTIONS.map((action) => (
          <Link
            key={action.to}
            to={action.to}
            className="glass-scene group flex aspect-square flex-col items-center justify-center gap-2.5 rounded-[24px] transition duration-300 hover:-translate-y-0.5 hover:border-gold/50"
          >
            <action.icon className="h-6 w-6 text-scene-ink" strokeWidth={1.4} />
            <span className="text-[12px] tracking-wide text-scene-ink/75 transition group-hover:text-scene-ink">
              {t(action.key)}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}