import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import confetti from "canvas-confetti";
import { Flame, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { account } from "@/lib/account";
import { useAuth } from "@/lib/AuthContext";
import { hapticTick } from "@/lib/nativeBridge";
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
  return { day: todayKey(), zikr: "سبحان الله", count: 0, counts: {}, log: {} };
}

function TasbeehPage() {
  const { isAuthenticated } = useAuth();
  const [state, setState] = useState(emptyState);
  const [target, setTarget] = useState(33);
  const [loaded, setLoaded] = useState(false);
  const saveTimerRef = useRef(0);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.day === todayKey()) {
          const counts = parsed.counts || (parsed.zikr ? { [parsed.zikr]: parsed.count || 0 } : {});
          setState({ ...parsed, counts, count: counts[parsed.zikr] ?? parsed.count ?? 0 });
        } else {
          setState({ ...parsed, day: todayKey(), count: 0, counts: {} });
        }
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

  const flushLog = async (day, zikr, count, goal) => {
    if (!isAuthenticated) return;
    try {
      const existing = await account.entities.TasbeehLog.filter(
        { day, zikr },
        { limit: 1 }
      );
      const record = existing?.[0] || existing?.items?.[0];
      if (record) {
        // Update even at 0: after Reset the saved record must follow the
        // counter back down, not keep the pre-reset count forever.
        await account.entities.TasbeehLog.update(record.id, { count, target: goal });
      } else if (count > 0) {
        await account.entities.TasbeehLog.create({
          zikr,
          count,
          target: goal,
          day,
        });
      }
    } catch {
      /* stays on this device */
    }
  };

  useEffect(() => {
    if (!isAuthenticated || !loaded) return undefined;
    saveTimerRef.current = window.setTimeout(() => {
      flushLog(state.day, state.zikr, state.count, target);
    }, 1400);
    return () => window.clearTimeout(saveTimerRef.current);
  }, [state.count, state.day, state.zikr, target, isAuthenticated, loaded]);

  const increment = () => {
    const nextCount = state.day === todayKey() ? state.count + 1 : 1;
    setState((current) => {
      const day = todayKey();
      const base = current.day === day ? current : { ...current, day, count: 0, counts: {} };
      const count = base.count + 1;
      const counts = { ...(base.counts || {}), [base.zikr]: count };
      const log = { ...(base.log || {}), [day]: (base.log?.[day] || 0) + 1 };
      return { ...base, count, counts, log };
    });
    const completedRound = nextCount > 0 && nextCount % target === 0;
    hapticTick(completedRound ? "success" : "light");
    if (
      completedRound &&
      typeof window !== "undefined" &&
      !window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    ) {
      confetti({
        particleCount: 24,
        spread: 52,
        startVelocity: 22,
        scalar: 0.72,
        origin: { y: 0.48 },
        colors: ["#c3a055", "#51b892", "#114034"],
        disableForReducedMotion: true,
      });
    }
  };

  const resetCount = () => {
    const previous = state.count;
    if (previous === 0) return;
    const zikr = state.zikr;
    const day = state.day;
    setState((current) => ({
      ...current,
      count: 0,
      counts: { ...(current.counts || {}), [current.zikr]: 0 },
    }));
    toast("تم تصفير العدّاد", {
      action: {
        label: "تراجع",
        onClick: () => {
          setState((current) => ({
            ...current,
            count: current.zikr === zikr && current.day === day ? previous : current.count,
            counts: { ...(current.counts || {}), [zikr]: previous },
          }));
        },
      },
    });
  };

  const switchZikr = (label) => {
    if (label === state.zikr) return;
    window.clearTimeout(saveTimerRef.current);
    flushLog(state.day, state.zikr, state.count, target);
    setState((current) => {
      const counts = current.counts || {};
      return { ...current, zikr: label, count: counts[label] || 0 };
    });
  };

  const streak = useMemo(() => {
    let total = 0;
    const cursor = new Date();
    const todayStr = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}-${String(
      cursor.getDate()
    ).padStart(2, "0")}`;
    // If the user hasn't tapped yet today, keep yesterday's active streak visible.
    if (!((state.log?.[todayStr] || 0) > 0)) cursor.setDate(cursor.getDate() - 1);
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

  const lap = Math.floor(state.count / target) + 1;
  const ringProgress = state.count > 0 && state.count % target === 0 ? 1 : (state.count % target) / target;
  const percent = Math.min(1, ringProgress);
  const arabic = ZIKR.find((item) => item.label === state.zikr)?.arabic || ZIKR[0].arabic;

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-32 pt-3 sm:px-6 lg:pb-20">
      <BackButton fallback="/" />
      <header className="text-center">
        <p className="text-[12px] font-medium text-muted-foreground">التسبيح</p>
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
          <p className="text-[12px] font-medium text-muted-foreground">{state.zikr}</p>
          <p className="mt-2 font-display text-[56px] font-light leading-none tabular-nums">
            {state.count}
          </p>
          <span className="sr-only" role="status">
            {state.count > 0 && (state.count % 10 === 0 || state.count >= target)
              ? `${state.zikr}: ${state.count}`
              : ""}
          </span>
          <p className="mt-2 text-[11.5px] text-muted-foreground tabular-nums">
            من {target}
            {lap > 1 ? ` · الدورة ${lap}` : ""}
          </p>
          <p className="mt-4 font-arabic text-[20px]" dir="rtl">
            {arabic}
          </p>
        </button>
      </div>

      <div className="mt-6 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={resetCount}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-border/70 px-4 py-2 text-[12px] text-muted-foreground active:scale-95"
        >
          <RotateCcw className="h-3.5 w-3.5" /> تصفير
        </button>
        <div className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-gold/40 bg-gold-soft/40 px-4 py-2 text-[12px]">
          <Flame className="h-3.5 w-3.5 text-gold" /> {streak} يوم متتالٍ
        </div>
      </div>

      <div className="no-scrollbar mt-6 flex gap-2 overflow-x-auto pb-1">
        {ZIKR.map((zikr) => (
          <button
            key={zikr.label}
            type="button"
            aria-pressed={state.zikr === zikr.label}
            onClick={() => switchZikr(zikr.label)}
            className={
              state.zikr === zikr.label
                ? "min-h-[44px] shrink-0 rounded-full bg-secondary px-4 py-2 text-[12px] text-foreground active:scale-95"
                : "min-h-[44px] shrink-0 rounded-full border border-border/70 px-4 py-2 text-[12px] text-muted-foreground active:scale-95"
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