import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { MapPin } from "lucide-react";
import PrayerArc from "@/components/home/PrayerArc";
import { usePrefs } from "@/lib/prefs";
import { PRAYER_ORDER, prayerLabel } from "@/lib/prayer";
import { digits, formatClock } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function HomeHero({ dateLine, located, next, countdown, times, location, arcProgress }) {
  const { t, prefs } = usePrefs();
  const isAr = prefs.language !== "en";
  const nextIndex = next?.name ? PRAYER_ORDER.indexOf(next.name) : -1;

  return (
    <section className="flex flex-col">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      >
        <p className="text-[13.5px] font-medium text-gold-ink">{t("common.greeting")}</p>
        <h1 className="mt-2 font-display text-[clamp(34px,6vw,58px)] font-normal leading-[1.15] text-foreground">
          {t("home.title")}
        </h1>
        <p className="mt-2 text-[13.5px] text-muted-foreground">
          {dateLine || "\u00A0"}
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
        className="mt-6"
      >
        {located ? (
          <div className="emerald-sanctuary rounded-[22px] p-5 sm:p-7">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-[12px] font-medium text-white/70">
                  {t("home.prayerTimes")}
                </p>
                <p className="mt-1 font-display text-[clamp(30px,6vw,44px)] font-normal leading-none text-white">
                  {next?.name ? prayerLabel(next.name, t) : "—"}
                </p>
                {location ? (
                  <p className="mt-2.5 flex items-center gap-1.5 text-[12.5px] text-white/75">
                    <MapPin className="h-3.5 w-3.5 text-scene-gold" strokeWidth={1.7} />
                    <span>{location}</span>
                  </p>
                ) : null}
              </div>

              <div className="text-end">
                <p className="font-display text-[clamp(30px,6vw,42px)] font-normal leading-none tabular-nums text-scene-gold">
                  {countdown ? digits(countdown, prefs.language) : "··:··:··"}
                </p>
                <span className="mt-1.5 block text-[12px] text-white/70">
                  {t("home.nextPrayer")}
                </span>
              </div>
            </div>

            <div className="mt-4">
              <PrayerArc progress={arcProgress} />
            </div>

            {/* Operational 5-prayer ribbon */}
            <div className="mt-3 grid grid-cols-5 divide-x divide-white/12 rtl:divide-x-reverse border-t border-white/15 pt-3.5">
              {times.map((prayer, index) => {
                const upcoming = prayer.name === next?.name;
                const past = nextIndex > -1 && index < nextIndex;
                return (
                  <div key={prayer.name} className="px-1 text-center">
                    <p
                      className={cn(
                        "text-[11px] sm:text-[12px] font-medium",
                        upcoming
                          ? "text-scene-gold"
                          : past
                            ? "text-white/45"
                            : "text-white/75"
                      )}
                    >
                      {prayerLabel(prayer.name, t)}
                    </p>
                    <p
                      className={cn(
                        "mt-1 text-[12px] sm:text-[13px] tabular-nums",
                        upcoming
                          ? "font-semibold text-white"
                          : past
                            ? "text-white/45"
                            : "text-white/90"
                      )}
                    >
                      {formatClock(prayer.time, prefs.language)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="folio-plate rounded-[22px] px-6 py-7 sm:px-8 sm:py-8">
            <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
              <div className="max-w-md">
                <p className="text-[12px] font-medium text-gold-ink">{t("home.prayerTimes")}</p>
                <p className="mt-1.5 font-display text-[clamp(22px,4vw,28px)] font-normal leading-snug text-foreground">
                  {t("home.shareLocation")}
                </p>
                <p className="mt-1.5 text-[13px] text-muted-foreground">
                  {isAr
                    ? "تُحسب الأوقات محليًا ويمكن تعديلها أو إدخالها يدويًا في أي وقت."
                    : "Calculated for your city with optional manual times and Azan alerts."}
                </p>
              </div>
              <Link
                to="/prayer"
                className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-primary px-5 text-[13px] font-medium text-primary-foreground shadow-sm transition hover:opacity-95 active:scale-[0.98]"
              >
                <MapPin className="h-4 w-4" strokeWidth={1.8} />
                <span>{t("home.setLocation")}</span>
              </Link>
            </div>
          </div>
        )}
      </motion.div>
    </section>
  );
}
