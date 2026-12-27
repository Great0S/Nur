import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Flame, RotateCcw } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import BackButton from "@/components/BackButton";

export const Route = createFileRoute("/_site/tasbeeh")({
  head: () => ({ meta: [{ title: "التسبيح — سكينة" }] }),
  component: TasbeehPage,
});

const ZIKR = [
  { label: "سبحان الله", arabic: "سُبْحَانَ ٱللَّهِ" },
  { label: "الحمد لله", arabic: "ٱلْحَمْدُ لِلَّهِ" },
  { label: "الله أكبر", arabic: "ٱللَّهُ أَكْبَرُ" },
  { label: "أستغفر الله", arabic: "أَسْتَغْفِرُ ٱللَّهَ" },
  { label: "لا إله إلا الله", arabic: "لَا إِلَٰهَ إِلَّا ٱللَّهُ" },
];

const STORAGE = "sakina.tasbeeh";

function todayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
}

function emptyState() {
  return { day: todayKey(), zikr: "سبحان الله", count: 0, log: {} };
}

function TasbeehPage() {
  const { isAuthenticated } = useAuth();
  const [state, setState] = useState(emptyState);
  const [target, setTarget] = useState(33);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE);
      if (raw) {
        const parsed = JSON.parse(raw);
        setState(parsed.day === todayKey() ? parsed : { ...parsed, day: todayKey(), count: 0 });
      }
    } catch {
      /* ignore */
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(STORAGE, JSON.stringify(state));
    } catch {
      /* ignore */
    }
  }, [state, loaded]);

  useEffect(() => {
    if (!isAuthenticated || !loaded || state.count === 0) return undefined;
    const timer = window.setTimeout(async () => {
      try {
        const existing = await base44.entities.TasbeehLog.filter(
          { day: state.day, zikr: state.zikr },
          { limit: 1 }
        );
        const record = existing?.[0] || existing?.items?.[0];
        if (record) {
          await base44.entities.TasbeehLog.update(record.id, { count: state.count, target });
        } else {
          await base44.entities.TasbeehLog.create({
            zikr: state.zikr,
            count: state.count,
            target,
            day: state.day,
          });
        }
      } catch {
        /* stays on this device */
      }
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [state.count, state.day, state.zikr, target, isAuthenticated, loaded]);

  const increment = () => {
    setState((current) => {
      const day = todayKey();
      const base = current.day === day ? current : { ...current, day, count: 0 };
      const count = base.count + 1;
      const log = { ...(base.log || {}), [day]: (base.log?.[day] || 0) + 1 };
      return { ...base, count, log };
    });
    if (navigator.vibrate) navigator.vibrate(8);
  };

  const streak = useMemo(() => {
    let total = 0;
    const cursor = new Date();
    for (let index = 0; index < 365; index += 1) {
      const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}-${String(
        cursor.getDate()
      ).padStart(2, "0")}`;
      if ((state.log?.[key] || 0) > 0) total += 1;
      else break;
      cursor.setDate(cursor.getDate() - 1);
    }
    return total;
  }, [state.log]);

  const percent = Math.min(1, state.count / target);
  const arabic = ZIKR.find((item) => item.label === state.zikr)?.arabic || ZIKR[0].arabic;

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-32 pt-3 sm:px-6 lg:pb-20">
      <BackButton fallback="/" />
      <header className="text-center">
        <p className="text-[11px] uppercase tracking-[0.32em] text-muted-foreground">التسبيح</p>
        <h1 className="mt-2 font-display text-[28px] font-light tracking-tight">اذكر كثيرًا.</h1>
      </header>

      <div className="mt-6 flex items-center justify-center gap-2">
        {[33, 99, 100].map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setTarget(value)}
            className={
              target === value
                ? "rounded-full bg-primary px-4 py-1.5 text-[12px] text-primary-foreground"
                : "rounded-full border border-border/70 px-4 py-1.5 text-[12px] text-muted-foreground"
            }
          >
            {value}
          </button>
        ))}
      </div>

      <div className="relative mx-auto mt-8 flex h-[280px] w-[280px] items-center justify-center">
        <svg viewBox="0 0 280 280" className="absolute inset-0 -rotate-90">
          <circle
            cx="140"
            cy="140"
            r="132"
            fill="none"
            strokeWidth="1.5"
            style={{ stroke: "hsl(var(--border))" }}
          />
          <circle
            cx="140"
            cy="140"
            r="132"
            fill="none"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray={2 * Math.PI * 132}
            strokeDashoffset={2 * Math.PI * 132 * (1 - percent)}
            style={{ stroke: "hsl(var(--gold))", transition: "stroke-dashoffset 300ms ease" }}
          />
        </svg>
        <button
          type="button"
          onClick={increment}
          aria-label="سبّح مرة"
          className="flex h-[240px] w-[240px] flex-col items-center justify-center rounded-full border border-border/60 bg-card/70 transition active:scale-[0.98]"
        >
          <p className="text-[11px] uppercase tracking-[0.24em] text-muted-foreground">{state.zikr}</p>
          <p className="mt-2 font-display text-[56px] font-light leading-none tabular-nums">
            {state.count}
          </p>
          <p className="mt-2 text-[11px] text-muted-foreground">من {target}</p>
          <p className="mt-4 font-arabic text-[20px]" dir="rtl">
            {arabic}
          </p>
        </button>
      </div>

      <div className="mt-6 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => setState((current) => ({ ...current, count: 0 }))}
          className="inline-flex items-center gap-1.5 rounded-full border border-border/70 px-4 py-2 text-[12px] text-muted-foreground"
        >
          <RotateCcw className="h-3.5 w-3.5" /> تصفير
        </button>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold-soft/40 px-4 py-2 text-[12px]">
          <Flame className="h-3.5 w-3.5" style={{ color: "hsl(var(--gold))" }} /> {streak} يوم متتالٍ
        </div>
      </div>

      <div className="no-scrollbar mt-6 flex gap-2 overflow-x-auto pb-1">
        {ZIKR.map((zikr) => (
          <button
            key={zikr.label}
            type="button"
            onClick={() => setState((current) => ({ ...current, zikr: zikr.label }))}
            className={
              state.zikr === zikr.label
                ? "shrink-0 rounded-full bg-secondary px-4 py-1.5 text-[12px] text-foreground"
                : "shrink-0 rounded-full border border-border/70 px-4 py-1.5 text-[12px] text-muted-foreground"
            }
          >
            {zikr.label}
          </button>
        ))}
      </div>

      <p className="mt-6 text-center text-[11px] text-muted-foreground">
        {isAuthenticated ? "يُحفظ عدّك اليومي في حسابك." : "محفوظ على هذا الجهاز."}
      </p>
    </div>
  );
}