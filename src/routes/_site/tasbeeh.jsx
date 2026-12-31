import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import confetti from "canvas-confetti";
import { Flame, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { account } from "@/lib/account";
import { usePrefs } from "@/lib/prefs";
import { hapticTick } from "@/lib/nativeBridge";
import { digits } from "@/lib/format";
import { cn } from "@/lib/utils";
import BackButton from "@/components/BackButton";
import { DiamondDivider } from "@/components/ui/IslamicPatterns";

export const Route = createFileRoute("/_site/tasbeeh")({
  head: () => ({ meta: [{ title: "Tasbeeh — Sakina by Nurway" }] }),
  component: TasbeehPage,
});

const ZIKR = [
  { id: "subhanallah", label: "سبحان الله", en: "SubhanAllah", arabic: "سُبْحَانَ ٱللَّهِ" },
  { id: "alhamdulillah", label: "الحمد لله", en: "Alhamdulillah", arabic: "ٱلْحَمْدُ لِلَّهِ" },
  { id: "allahuakbar", label: "الله أكبر", en: "Allahu Akbar", arabic: "ٱللَّهُ أَكْبَرُ" },
  { id: "astaghfirullah", label: "أستغفر الله", en: "Astaghfirullah", arabic: "أَسْتَغْفِرُ ٱللَّهَ" },
  { id: "lailahaillallah", label: "لا إله إلا الله", en: "La ilaha illallah", arabic: "لَا إِلَٰهَ إِلَّا ٱللَّهُ" },
];

const STORAGE = "sakina.tasbeeh";
const RING_RADIUS = 138;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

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
  const { prefs, t } = usePrefs();
  const isAr = prefs.language !== "en";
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
    try {
      const existing = await account.entities.TasbeehLog.filter({ day, zikr }, { limit: 1 });
      const record = existing?.[0] || existing?.items?.[0];
      if (record) {
        await account.entities.TasbeehLog.update(record.id, { count, target: goal });
      } else if (count > 0) {
        await account.entities.TasbeehLog.create({ zikr, count, target: goal, day });
      }
    } catch {
      /* stays in localStorage */
    }
  };

  useEffect(() => {
    if (!loaded) return undefined;
    saveTimerRef.current = window.setTimeout(() => {
      flushLog(state.day, state.zikr, state.count, target);
    }, 1000);
    return () => window.clearTimeout(saveTimerRef.current);
  }, [state.count, state.day, state.zikr, target, loaded]);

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
        colors: ["#c3a055", "#51b892", "#1b5e46"],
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
    toast(isAr ? "تم تصفير العدّاد" : "Counter reset", {
      action: {
        label: isAr ? "تراجع" : "Undo",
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

  const todayTotal = useMemo(
    () => Object.values(state.counts || {}).reduce((sum, n) => sum + (Number(n) || 0), 0),
    [state.counts]
  );

  const lap = Math.floor(state.count / target) + 1;
  const ringProgress = state.count > 0 && state.count % target === 0 ? 1 : (state.count % target) / target;
  const percent = Math.min(1, ringProgress);
  const currentZikr = ZIKR.find((item) => item.label === state.zikr) || ZIKR[0];

  const beadTicks = useMemo(() => {
    const count = target === 100 ? 50 : 33;
    return Array.from({ length: count }, (_, idx) => {
      const angle = (idx / count) * 360 - 90;
      const rad = (angle * Math.PI) / 180;
      const major = idx % 11 === 0 || (target === 100 && idx % 10 === 0);
      const inner = major ? 152 : 155;
      const outer = 160;
      return {
        idx,
        major,
        x1: Number((168 + Math.cos(rad) * inner).toFixed(2)),
        y1: Number((168 + Math.sin(rad) * inner).toFixed(2)),
        x2: Number((168 + Math.cos(rad) * outer).toFixed(2)),
        y2: Number((168 + Math.sin(rad) * outer).toFixed(2)),
      };
    });
  }, [target]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-32 pt-4 sm:px-6 lg:px-10 lg:pb-20">
      <div className="flex items-center justify-between gap-3">
        <BackButton fallback="/" />
        <p className="inline-flex items-center gap-1.5 text-[12.5px] font-medium tabular-nums text-gold-ink">
          <Flame className="h-4 w-4 text-gold" strokeWidth={1.7} />
          {isAr
            ? `${digits(streak, prefs.language)} يوم متتالٍ`
            : `${streak} day streak`}
        </p>
      </div>

      <div className="mt-4 grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
        {/* Primary 7-column tactile brass bead dial */}
        <section className="flex flex-col items-center lg:col-span-7">
          <header className="text-center">
            <p className="text-[12.5px] font-medium text-muted-foreground">{t("tasbeeh.title")}</p>
            <h1 className="mt-1.5 font-display text-[32px] font-normal leading-tight text-foreground sm:text-[38px]">
              {isAr ? "اذكر الله كثيرًا" : "Remember quietly."}
            </h1>
          </header>

          {/* Engraved tactile bead ring */}
          <div className="relative mt-7 flex h-[300px] w-[300px] items-center justify-center sm:h-[336px] sm:w-[336px]">
            <svg viewBox="0 0 336 336" className="pointer-events-none absolute inset-0 h-full w-full">
              {/* Outer hairline & engraved bead notches */}
              <circle
                cx="168"
                cy="168"
                r="164"
                fill="none"
                strokeWidth="0.9"
                style={{ stroke: "hsl(var(--gold) / 0.35)" }}
              />
              {beadTicks.map((tick) => (
                <line
                  key={tick.idx}
                  x1={tick.x1}
                  y1={tick.y1}
                  x2={tick.x2}
                  y2={tick.y2}
                  strokeWidth={tick.major ? 1.8 : 1}
                  strokeLinecap="round"
                  style={{
                    stroke: tick.major ? "hsl(var(--gold) / 0.85)" : "hsl(var(--border))",
                  }}
                />
              ))}
              {/* Base progress track */}
              <circle
                cx="168"
                cy="168"
                r={RING_RADIUS}
                fill="none"
                strokeWidth="2.5"
                style={{ stroke: "hsl(var(--border) / 0.7)" }}
              />
              {/* Animated gold sweep */}
              <circle
                cx="168"
                cy="168"
                r={RING_RADIUS}
                fill="none"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={RING_CIRCUMFERENCE * (1 - percent)}
                transform="rotate(-90 168 168)"
                style={{ stroke: "hsl(var(--gold))", transition: "stroke-dashoffset 260ms ease" }}
              />
            </svg>

            <button
              type="button"
              onClick={increment}
              aria-label={isAr ? "سبّح مرة" : "Count one dhikr"}
              className="group flex h-[242px] w-[242px] flex-col items-center justify-center rounded-full border border-gold/30 bg-card shadow-[inset_0_0_0_4px_hsl(var(--background)),inset_0_0_0_5px_hsl(var(--gold)/0.22),0_18px_40px_-28px_hsl(var(--foreground)/0.28)] transition duration-150 hover:border-gold/55 active:scale-[0.975] sm:h-[268px] sm:w-[268px]"
            >
              <p
                className="font-arabic text-[24px] font-bold leading-snug text-gold-ink sm:text-[26px]"
                dir="rtl"
              >
                {currentZikr.arabic}
              </p>
              <p className="mt-2 font-body text-[68px] font-normal leading-none tabular-nums text-foreground sm:text-[76px]">
                {digits(state.count, prefs.language)}
              </p>
              <span className="sr-only" role="status">
                {state.count > 0 && (state.count % 10 === 0 || state.count >= target)
                  ? `${isAr ? currentZikr.label : currentZikr.en}: ${state.count}`
                  : ""}
              </span>
              <p className="mt-3 text-[12px] tabular-nums text-muted-foreground">
                {isAr
                  ? `الهدف ${digits(target, prefs.language)}`
                  : `of ${target}`}
                {lap > 1
                  ? isAr
                    ? ` · الدورة ${digits(lap, prefs.language)}`
                    : ` · Round ${lap}`
                  : ""}
              </p>
              <p className="mt-1.5 text-[11.5px] text-muted-foreground/80">
                {isAr ? "المس للعدّ" : "Tap to count"}
              </p>
            </button>
          </div>

          <DiamondDivider className="mt-7 w-full max-w-xs" />

          {/* Calm hairline target selector & Reset control */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-6">
            <div className="flex items-center border-b border-border/80">
              {[33, 99, 100].map((value) => {
                const active = target === value;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTarget(value)}
                    className={cn(
                      "min-h-[44px] border-b-2 px-4 text-[13.5px] font-medium tabular-nums transition",
                      active
                        ? "border-gold text-foreground"
                        : "border-transparent text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {digits(value, prefs.language)}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={resetCount}
              disabled={state.count === 0}
              className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap px-3 text-[13px] font-medium text-muted-foreground transition hover:text-foreground disabled:opacity-40"
            >
              <RotateCcw className="h-4 w-4" strokeWidth={1.6} />
              {isAr ? "تصفير" : "Reset"}
            </button>
          </div>
        </section>

        {/* Secondary 5-column Dhikr ledger */}
        <aside className="lg:col-span-5 lg:border-s lg:border-border/70 lg:ps-10 lg:pt-8">
          <div className="flex items-baseline justify-between gap-3 border-b border-border/80 pb-3">
            <h2 className="font-display text-[20px] font-normal text-foreground">
              {isAr ? "الأذكار" : "Dhikr presets"}
            </h2>
            <p className="text-[12px] tabular-nums text-muted-foreground">
              {isAr
                ? `إجمالي اليوم ${digits(todayTotal, prefs.language)}`
                : `Today · ${todayTotal}`}
            </p>
          </div>

          <ul className="ledger-list">
            {ZIKR.map((zikr) => {
              const active = state.zikr === zikr.label;
              const zikrCount = state.counts?.[zikr.label] || 0;
              return (
                <li key={zikr.id} className="ledger-row">
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => switchZikr(zikr.label)}
                    className={cn(
                      "flex min-h-[64px] w-full items-center justify-between gap-4 py-3 text-start transition",
                      active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          "font-arabic text-[21px] leading-snug",
                          active ? "font-bold text-primary" : "font-normal text-foreground"
                        )}
                        dir="rtl"
                      >
                        {zikr.arabic}
                      </p>
                      <p className="mt-0.5 text-[12px] text-muted-foreground">
                        {isAr ? zikr.label : zikr.en}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span
                        className={cn(
                          "text-[15px] font-medium tabular-nums",
                          active ? "text-gold-ink" : "text-muted-foreground"
                        )}
                      >
                        {digits(zikrCount, prefs.language)}
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          "h-2 w-2 rotate-45 border transition",
                          active
                            ? "border-gold bg-gold"
                            : "border-border bg-transparent"
                        )}
                      />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

          <p className="mt-6 text-[12px] leading-relaxed text-muted-foreground">
            {isAr
              ? "يُحفظ ذكرك اليومي تلقائيًا على هذا الجهاز دون اتصال أو حساب."
              : "Your daily dhikr counts and streak save automatically on this device."}
          </p>
        </aside>
      </div>
    </div>
  );
}