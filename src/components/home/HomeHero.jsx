import { Link } from "@tanstack/react-router";
import { MapPin } from "lucide-react";
import PrayerArc from "@/components/home/PrayerArc";
import { usePrefs } from "@/lib/prefs";
import { PRAYER_ORDER, prayerLabel } from "@/lib/prayer";
import { digits, formatClock } from "@/lib/format";

export default function HomeHero({ dateLine, located, next, countdown, times, location, arcProgress }) {
  const { t, prefs } = usePrefs();
  const nextIndex = next?.name ? PRAYER_ORDER.indexOf(next.name) : -1;

  return (
    <section className="flex min-h-[calc(100svh-7rem)] flex-col pt-[4vh]">
      <div className="animate-fade-up">
        <p className="text-[15px] text-scene-ink/75">{t("common.greeting")}</p>
        <h1
          className="mt-3 font-display text-[clamp(44px,14vw,92px)] font-light leading-[1.04] tracking-tight text-scene-ink"
          style={{ textShadow: "0 2px 26px rgba(0,0,0,0.35)" }}
        >
          {t("home.title")}
        </h1>
        <p className="mt-4 text-[13.5px] leading-relaxed text-scene-ink/70">
          {dateLine || "\u00A0"}
        </p>
      </div>

      <div className="mt-auto pb-12">
        {located ? (
          <div className="animate-fade-up" style={{ animationDelay: "140ms" }}>
            <p
              className="text-[11px] uppercase tracking-[0.3em]"
              style={{ color: "hsl(var(--gold))" }}
            >
              {t("home.prayerTimes")}
            </p>
            <p className="mt-2 font-display text-[clamp(34px,10vw,62px)] font-light leading-none text-scene-ink">
              {next?.name ? prayerLabel(next.name, t) : "—"}
            </p>
            <div className="mt-3 flex items-end gap-2.5">
              <p
                className="text-[36px] font-light leading-none tabular-nums"
                style={{ color: "hsl(var(--gold))" }}
              >
                {countdown ? digits(countdown, prefs.language) : "··:··:··"}
              </p>
              <span className="pb-1.5 text-[11.5px] text-scene-ink/60">{t("home.nextPrayer")}</span>
            </div>

            <div className="mt-1.5">
              <PrayerArc progress={arcProgress} />
            </div>

            <div className="glass-scene grid grid-cols-5 gap-1 rounded-[26px] p-3">
              {times.map((prayer, index) => {
                const upcoming = prayer.name === next?.name;
                const past = nextIndex > -1 && index < nextIndex;
                return (
                  <div key={prayer.name} className="relative text-center">
                    <p
                      className={
                        upcoming
                          ? "text-[10px] text-scene-ink/80"
                          : past
                            ? "text-[10px] text-scene-ink/40"
                            : "text-[10px] text-scene-ink/60"
                      }
                    >
                      {prayerLabel(prayer.name, t)}
                    </p>
                    <p
                      className={
                        upcoming
                          ? "mt-1 text-[13px] font-medium tabular-nums"
                          : past
                            ? "mt-1 text-[13px] tabular-nums text-scene-ink/40"
                            : "mt-1 text-[13px] tabular-nums text-scene-ink/85"
                      }
                      style={upcoming ? { color: "hsl(var(--gold))" } : undefined}
                    >
                      {formatClock(prayer.time, prefs.language)}
                    </p>
                    {upcoming ? (
                      <span
                        className="mx-auto mt-1 block h-1 w-1 rounded-full"
                        style={{ backgroundColor: "hsl(var(--gold))" }}
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>

            {location ? (
              <p className="mt-3 flex items-center gap-1.5 text-[12.5px] text-scene-ink/70">
                <MapPin className="h-3.5 w-3.5" strokeWidth={1.6} />
                {location}
              </p>
            ) : null}
          </div>
        ) : (
          <div className="animate-fade-up" style={{ animationDelay: "140ms" }}>
            <p className="font-display text-[clamp(26px,7.4vw,34px)] font-light leading-snug text-scene-ink">
              {t("home.shareLocation")}
            </p>
            <Link
              to="/prayer"
              className="mt-5 inline-flex min-h-[52px] items-center gap-2 rounded-full px-6 text-[14px] font-medium"
              style={{ backgroundColor: "hsl(var(--gold))", color: "hsl(var(--primary))" }}
            >
              <MapPin className="h-4 w-4" strokeWidth={1.8} />
              {t("home.setLocation")}
            </Link>
          </div>
        )}

        <div className="mt-9 flex justify-center">
          <span
            className="h-7 w-px animate-pulse"
            style={{ backgroundColor: "hsl(var(--gold) / 0.7)" }}
          />
        </div>
      </div>
    </section>
  );
}