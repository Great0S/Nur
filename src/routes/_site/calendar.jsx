import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { usePrefs } from "@/lib/prefs";
import { ISLAMIC_EVENTS, hijriMonthName, hijriParts } from "@/lib/prayer";
import { digits } from "@/lib/format";
import BackButton from "@/components/BackButton";
import PrayerSubNav from "@/components/prayer/PrayerSubNav";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_site/calendar")({
  head: () => ({ meta: [{ title: "Hijri Calendar — Sakina by Nurway" }] }),
  component: CalendarPage,
});

const WEEKDAYS_AR = ["ح", "ن", "ث", "ر", "خ", "ج", "س"];
const WEEKDAYS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function CalendarPage() {
  const { prefs, t } = usePrefs();
  const isAr = prefs.language !== "en";
  const [today, setToday] = useState(null);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setToday(new Date());
  }, []);

  const days = useMemo(() => {
    if (!today) return [];
    const start = new Date(today);
    start.setHours(12, 0, 0, 0);
    start.setDate(start.getDate() - 40);
    const out = [];
    for (let step = 0; step < 440; step += 1) {
      const date = new Date(start);
      date.setDate(start.getDate() + step);
      const hijri = hijriParts(date);
      if (hijri) out.push({ date, hijri });
    }
    return out;
  }, [today]);

  const months = useMemo(() => {
    const seen = new Map();
    days.forEach((entry) => {
      const key = `${entry.hijri.year}-${entry.hijri.month}`;
      if (!seen.has(key)) seen.set(key, { year: entry.hijri.year, month: entry.hijri.month });
    });
    return Array.from(seen.values());
  }, [days]);

  useEffect(() => {
    if (!today || months.length === 0) return;
    const current = hijriParts(today);
    const found = months.findIndex(
      (month) => month.year === current?.year && month.month === current?.month
    );
    setIndex(found >= 0 ? found : 0);
  }, [months, today]);

  const active = months[index] || months[0];

  const grid = useMemo(() => {
    if (!active) return [];
    return days.filter(
      (entry) => entry.hijri.year === active.year && entry.hijri.month === active.month
    );
  }, [days, active]);

  const upcoming = useMemo(() => {
    if (!today) return [];
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const results = [];
    for (const entry of days) {
      if (entry.date < startOfToday) continue;
      const event = ISLAMIC_EVENTS.find(
        (item) => item.month === entry.hijri.month && item.day === entry.hijri.day
      );
      if (event) {
        const diffDays = Math.round((entry.date - startOfToday) / 86400000);
        results.push({ ...event, date: entry.date, year: entry.hijri.year, diffDays });
        if (results.length >= 6) break;
      }
    }
    return results;
  }, [days, today]);

  if (!today) {
    return <div className="min-h-[100dvh] bg-background" />;
  }

  const offset = grid.length ? grid[0].date.getDay() : 0;
  const weekdays = isAr ? WEEKDAYS_AR : WEEKDAYS_EN;
  const locale = isAr ? "ar-SA" : "en-US";

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-32 pt-6 sm:px-6 lg:px-10 lg:pb-20 lg:pt-8">
      <div className="mb-3">
        <BackButton fallback="/prayer" label={isAr ? "الصلاة" : "Prayer"} />
      </div>

      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border/75 pb-6">
        <div>
          <p className="text-[12.5px] font-medium text-gold-ink">{t("calendar.title")}</p>
          <h1 className="mt-2 font-display text-[clamp(30px,4.8vw,44px)] font-normal leading-tight text-foreground">
            {hijriMonthName(active?.month || 1, prefs.language)} {digits(active?.year || "", prefs.language)}
          </h1>
          <p className="mt-1.5 text-[13.5px] text-muted-foreground">
            {today.toLocaleDateString(locale, {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
        </div>
        <PrayerSubNav className="w-full sm:w-[320px]" />
      </header>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-12 lg:gap-12">
        {/* 7-column Calendar Folio */}
        <section className="folio-plate rounded-[22px] p-5 sm:p-7 lg:col-span-7">
          <div className="mb-5 flex items-center justify-between border-b border-gold/25 pb-4">
            <button
              type="button"
              onClick={() => setIndex((value) => Math.max(0, value - 1))}
              disabled={index <= 0}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-card text-foreground transition hover:border-gold/55 disabled:opacity-40"
              aria-label={isAr ? "الشهر السابق" : "Previous month"}
            >
              {isAr ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>

            <div className="text-center">
              <p className="font-display text-[20px] font-normal text-foreground">
                {hijriMonthName(active?.month || 1, prefs.language)}
              </p>
              <p className="text-[12px] text-muted-foreground tabular-nums">
                {digits(grid.length, prefs.language)} {t("calendar.days")}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIndex((value) => Math.min(months.length - 1, value + 1))}
              disabled={index >= months.length - 1}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-card text-foreground transition hover:border-gold/55 disabled:opacity-40"
              aria-label={isAr ? "الشهر التالي" : "Next month"}
            >
              {isAr ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center">
            {weekdays.map((day, weekdayIndex) => (
              <span key={`${day}-${weekdayIndex}`} className="pb-2 text-[12px] font-medium text-gold-ink">
                {day}
              </span>
            ))}
            {Array.from({ length: offset }).map((_, blank) => (
              <span key={`blank-${blank}`} />
            ))}
            {grid.map((entry) => {
              const isToday = entry.date.toDateString() === today.toDateString();
              const event = ISLAMIC_EVENTS.find(
                (item) => item.month === entry.hijri.month && item.day === entry.hijri.day
              );
              return (
                <div
                  key={entry.date.toISOString()}
                  title={event ? (isAr ? event.ar || event.name : event.name) : undefined}
                  className={cn(
                    "relative flex min-h-[54px] flex-col items-center justify-center rounded-xl py-1.5 transition-colors sm:min-h-[62px]",
                    isToday
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : event
                        ? "border border-gold/45 bg-gold-soft/30 text-foreground"
                        : "hover:bg-secondary/60"
                  )}
                >
                  <span className="text-[14px] font-medium tabular-nums">
                    {digits(entry.hijri.day, prefs.language)}
                  </span>
                  <span
                    className={cn(
                      "text-[11px] tabular-nums",
                      isToday ? "text-primary-foreground/80" : "text-muted-foreground"
                    )}
                  >
                    {digits(entry.date.getDate(), prefs.language)}
                  </span>
                  {event ? (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute bottom-1 h-1.5 w-1.5 rotate-45",
                        isToday ? "bg-scene-gold" : "bg-gold"
                      )}
                    />
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>

        {/* 5-column Upcoming Occasions Editorial Ledger */}
        <aside className="lg:col-span-5">
          <h2 className="text-[12.5px] font-medium text-gold-ink">{t("calendar.events")}</h2>
          <div className="ledger-list mt-3 border-y border-border/80">
            {upcoming.map((event) => (
              <div
                key={`${event.name}-${event.date.toISOString()}`}
                className="flex items-start justify-between gap-4 py-4"
              >
                <div className="min-w-0">
                  <p className="font-display text-[19px] font-normal leading-snug text-foreground">
                    {isAr ? event.ar || event.name : event.name}
                  </p>
                  <p className="mt-1 text-[12px] text-muted-foreground tabular-nums">
                    {hijriMonthName(event.month, prefs.language)} {digits(event.day, prefs.language)} ·{" "}
                    {digits(event.year, prefs.language)} {isAr ? "هـ" : "AH"}
                  </p>
                </div>
                <div className="shrink-0 text-end">
                  <p className="text-[13px] font-medium tabular-nums text-foreground">
                    {event.date.toLocaleDateString(locale, { day: "numeric", month: "short" })}
                  </p>
                  <p className="mt-0.5 text-[11.5px] tabular-nums text-gold-ink">
                    {event.diffDays === 0
                      ? isAr ? "اليوم" : "Today"
                      : isAr ? `بعد ${digits(event.diffDays, prefs.language)} يوم` : `In ${event.diffDays}d`}
                  </p>
                </div>
              </div>
            ))}
            {upcoming.length === 0 ? (
              <p className="py-6 text-[13px] text-muted-foreground">{t("calendar.noEvents")}</p>
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  );
}