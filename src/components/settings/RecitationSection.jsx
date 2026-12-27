import { Check } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { usePrefs } from "@/lib/prefs";
import { digits } from "@/lib/format";

// The reader sets the exact length themselves — the number they choose is the one
// the player uses, so nothing about the transition is fixed in code.
const MIN_MS = 0;
const MAX_MS = 2000;
const STEP_MS = 25;

export default function RecitationSection() {
  const { prefs, update } = usePrefs();
  const continuous = prefs.continuousPlayback !== false;
  const fade = Math.min(MAX_MS, Math.max(MIN_MS, Number(prefs.ayahFadeMs) || 0));

  const setFade = (value) => {
    const next = Math.round(Number(value));
    if (!Number.isFinite(next)) return;
    update({ ayahFadeMs: Math.min(MAX_MS, Math.max(MIN_MS, next)) });
  };

  return (
    <section className="card-soft p-5">
      <h2 className="text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
        التلاوة المتصلة
      </h2>
      <div className="mt-4 space-y-5">
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-[13px]">آية بعد آية</p>
            <span className="text-[10.5px] text-muted-foreground">
              {continuous ? "مفعّل" : "متوقف"}
            </span>
          </div>
          <div className="mt-1.5">
            <button
              type="button"
              onClick={() => update({ continuousPlayback: !continuous })}
              className={
                continuous
                  ? "flex w-full items-center justify-between gap-3 rounded-xl border border-gold/60 bg-gold-soft/40 px-3 py-2.5 text-[12.5px]"
                  : "flex w-full items-center justify-between gap-3 rounded-xl border border-border/70 px-3 py-2.5 text-[12.5px] text-muted-foreground"
              }
            >
              <span className="text-start">
                {continuous
                  ? "تنتقل التلاوة إلى الآية التالية تلقائيًا"
                  : "تتوقف التلاوة عند نهاية كل آية"}
              </span>
              {continuous ? <Check className="h-4 w-4 shrink-0" /> : null}
            </button>
          </div>
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-[13px]">نعومة بداية الآية</p>
            <span className="text-[11px] tabular-nums text-muted-foreground">
              {fade === 0 ? "بدون" : `${digits(fade)} مللي ثانية`}
            </span>
          </div>

          <div className="mt-3 px-0.5">
            <Slider
              value={[fade]}
              min={MIN_MS}
              max={MAX_MS}
              step={STEP_MS}
              onValueChange={([value]) => setFade(value)}
              aria-label="مدة تلاشي بداية الآية"
            />
          </div>

          <div className="mt-3 flex items-center gap-2">
            <input
              type="number"
              inputMode="numeric"
              min={MIN_MS}
              max={MAX_MS}
              step={STEP_MS}
              value={fade}
              onChange={(event) => setFade(event.target.value)}
              aria-label="مدة التلاشي بالمللي ثانية"
              className="w-24 rounded-xl border border-border/70 bg-background px-3 py-2 text-center text-[12.5px] tabular-nums outline-none focus:border-gold/60"
            />
            <span className="text-[10.5px] leading-relaxed text-muted-foreground">
              مللي ثانية، و{digits(0)} يجعل البدء فوريًا
            </span>
          </div>

          <p className="mt-2 text-[10.5px] leading-relaxed text-muted-foreground">
            يرفع الصوت تدريجيًا في أول الآية فيذهب النقر الذي يُسمع عند الانتقال. كلما زادت
            المدة صار الدخول أنعم.
          </p>
        </div>
      </div>
    </section>
  );
}