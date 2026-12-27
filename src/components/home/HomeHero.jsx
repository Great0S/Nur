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
  const nextIndex = next?.name ? PRAYER_ORDER.indexOf(next.name) : -1;

  return (
    <section className="flex flex-col pt-6 pb-8 sm:pt-10">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      >
        <p className="text-[14px] font-medium text-gold-ink">{t("common.greeting")}</p>
        <h1 className="mt-2 font-display text-[clamp(38px,11vw,72px)] font-light leading-[1.08] tracking-tight text-foreground">
          {t("home.title")}
        </h1>
        <p className="mt-2.5 text-[13.5px] leading-relaxed text-muted-foreground">
          {dateLine || "\u00A0"}
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
        className="mt-7"
      >
        {located ? (
          <div className="surface-tile relative overflow-hidden p-5 sm:p-6">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-gold/55 to-transparent"
            />
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-[12px] font-medium text-gold-ink">
                  {t("home.prayerTimes")}
                </p>
                <p className="mt-1 font-display text-[clamp(30px,8vw,48px)] font-light leading-none text-foreground">
                  {next?.name ? prayerLabel(next.name, t) : "—"}
                </p>
                {location ? (
                  <p className="mt-2 flex items-center gap-1.5 text-[12px] text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 text-gold-ink" strokeWidth={1.6} />
                    {location}
                  </p>
                ) : null}
              </div>

              <div className="text-end">
                <p className="text-[clamp(28px,7vw,40px)] font-light leading-none tabular-nums text-primary">
                  {countdown ? digits(countdown, prefs.language) : "··:··:··"}
                </p>
                <span className="mt-1 block text-[11.5px] text-muted-foreground">
                  {t("home.nextPrayer")}
                </span>
              </div>
            </div>

            <div className="mt-3">
              <PrayerArc progress={arcProgress} />
            </div>

            <div className="mt-2 grid grid-cols-5 gap-1.5">
              {times.map((prayer, index) => {
                const upcoming = prayer.name === next?.name;
                const past = nextIndex > -1 && index < nextIndex;
                return (
                  <div
                    key={prayer.name}
                    className={cn(
                      "relative rounded-2xl px-1 py-2.5 text-center transition-colors",
                      upcoming
                        ? "border border-gold/45 bg-gold-soft/45"
                        : "bg-secondary/45"
                    )}
                  >
                    <p
                      className={cn(
                        "text-[11px] font-medium",
                        upcoming
                          ? "text-foreground"
                          : past
                            ? "text-muted-foreground/70"
                            : "text-muted-foreground"
                      )}
                    >
                      {prayerLabel(prayer.name, t)}
                    </p>
                    <p
                      className={cn(
                        "mt-1 text-[12.5px] tabular-nums",
                        upcoming
                          ? "font-semibold text-gold-ink"
                          : past
                            ? "text-muted-foreground/70"
                            : "text-foreground"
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
          <div className="surface-tile p-6 text-center sm:p-8">
            <p className="font-display text-[clamp(24px,6.4vw,32px)] font-light leading-snug text-foreground">
              {t("home.shareLocation")}
            </p>
            <Link
              to="/prayer"
              className="mt-5 inline-flex min-h-[48px] items-center gap-2 rounded-full bg-primary px-6 text-[13.5px] font-medium text-primary-foreground shadow-sm transition active:scale-[0.97]"
            >
              <MapPin className="h-4 w-4" strokeWidth={1.8} />
              {t("home.setLocation")}
            </Link>
          </div>
        )}
      </motion.div>
    </section>
  );
}
