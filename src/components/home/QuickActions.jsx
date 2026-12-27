import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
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
      <h2 className="mb-3 text-[12px] font-medium text-gold-ink">
        {t("home.quickActions")}
      </h2>
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6 sm:gap-3">
        {ACTIONS.map((action, index) => (
          <motion.div
            key={action.to}
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.35, delay: index * 0.04, ease: [0.22, 1, 0.36, 1] }}
            whileTap={{ scale: 0.94 }}
          >
            <Link
              to={action.to}
              className="surface-tile group flex aspect-square flex-col items-center justify-center gap-2 p-2 text-center transition hover:border-gold/55"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-secondary/80 text-primary transition group-hover:bg-gold-soft/55 group-hover:text-gold-ink">
                <action.icon className="h-5 w-5" strokeWidth={1.6} />
              </span>
              <span className="max-w-full truncate text-[12px] font-medium text-foreground">
                {t(action.key)}
              </span>
            </Link>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
