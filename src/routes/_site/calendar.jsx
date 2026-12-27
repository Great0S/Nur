import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { usePrefs } from "@/lib/prefs";
import { ISLAMIC_EVENTS, hijriMonthName, hijriParts } from "@/lib/prayer";
import BackButton from "@/components/BackButton";
import PrayerSubNav from "@/components/prayer/PrayerSubNav";

export const Route = createFileRoute("/_site/calendar")({
  head: () => ({ meta: [{ title: "التقويم الهجري — سكينة" }] }),
  component: CalendarPage,
});

const WEEKDAYS = ["ح", "ن", "ث", "ر", "خ", "ج", "س"];

function CalendarPage() {
  const { t } = usePrefs();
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
        results.push({ ...event, date: entry.date, year: entry.hijri.year });
        if (results.length >= 5) break;
      }
    }
    return results;
  }, [days, today]);

  if (!today) {
    return <div className="min-h-[100dvh] bg-background" />;
  }

  const offset = grid.length ? grid[0].date.getDay() : 0;

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-32 pt-3 sm:px-6 lg:pb-20">
      <BackButton fallback="/prayer" />
      <PrayerSubNav className="mt-2 mb-5" />
      <header>
        <p className="text-[12px] font-medium text-muted-foreground">
          {t("calendar.title")}
        </p>
        <h1 className="mt-2 font-display text-[28px] font-light tracking-tight">
          {hijriMonthName(active?.month || 1, "ar")} {active?.year || ""}
        </h1>
        <p className="mt-1.5 text-[12px] text-muted-foreground">
          {today.toLocaleDateString("ar-SA", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </p>
      </header>

      <div className="mt-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setIndex((value) => Math.max(0, value - 1))}
          className="relative flex h-9 w-9 items-center justify-center rounded-full border border-border/70 text-muted-foreground after:absolute after:-inset-1 after:content-['']"
          aria-label="الشهر السابق"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
        <p className="text-[11px] tracking-[0.1em] text-muted-foreground">
          {grid.length} {t("calendar.days")}
        </p>
        <button
          type="button"
          onClick={() => setIndex((value) => Math.min(months.length - 1, value + 1))}
          className="relative flex h-9 w-9 items-center justify-center rounded-full border border-border/70 text-muted-foreground after:absolute after:-inset-1 after:content-['']"
          aria-label="الشهر التالي"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      </div>

      <div className="card-soft mt-3 p-4">
        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAYS.map((day, weekdayIndex) => (
            <span key={`${day}-${weekdayIndex}`} className="py-1 text-[11px] text-muted-foreground">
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
                className={
                  isToday
                    ? "relative flex flex-col items-center justify-center rounded-xl bg-primary py-2 text-primary-foreground"
                    : "relative flex flex-col items-center justify-center rounded-xl py-2"
                }
              >
                <span className="text-[13px] tabular-nums">{entry.hijri.day}</span>
                <span
                  className={
                    isToday
                      ? "text-[11px] text-primary-foreground/80"
                      : "text-[11px] text-muted-foreground"
                  }
                >
                  {entry.date.getDate()}
                </span>
                {event ? (
                  <span
                    className="absolute bottom-1 h-1 w-1 rounded-full"
                    style={{ backgroundColor: "hsl(var(--gold))" }}
                  />
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      <section className="mt-6">
        <h2 className="text-[12px] font-medium text-muted-foreground">
          {t("calendar.events")}
        </h2>
        <div className="mt-3 divide-y divide-border/50">
          {upcoming.map((event) => (
            <div
              key={`${event.name}-${event.date.toISOString()}`}
              className="flex items-center justify-between py-3"
            >
              <div>
                <p className="text-[13.5px]">{event.ar || event.name}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {hijriMonthName(event.month, "ar")} {event.day} · {event.year} هـ
                </p>
              </div>
              <p className="text-[12px] tabular-nums text-muted-foreground">
                {event.date.toLocaleDateString("ar-SA", { day: "numeric", month: "short" })}
              </p>
            </div>
          ))}
          {upcoming.length === 0 ? (
            <p className="py-4 text-[12.5px] text-muted-foreground">{t("calendar.noEvents")}</p>
          ) : null}
        </div>
      </section>
    </div>
  );
}