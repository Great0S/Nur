import { Check } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { usePrefs } from "@/lib/prefs";
import { digits } from "@/lib/format";
import { cn } from "@/lib/utils";

const MIN_MS = 0;
const MAX_MS = 2000;
const STEP_MS = 25;

export default function RecitationSection() {
  const { prefs, update } = usePrefs();
  const isAr = prefs.language !== "en";
  const continuous = prefs.continuousPlayback !== false;
  const fade = Math.min(MAX_MS, Math.max(MIN_MS, Number(prefs.ayahFadeMs) || 0));

  const setFade = (value) => {
    const next = Math.round(Number(value));
    if (!Number.isFinite(next)) return;
    update({ ayahFadeMs: Math.min(MAX_MS, Math.max(MIN_MS, next)) });
  };

  return (
    <section id="recitation" className="scroll-mt-24 border-b border-border/70 pb-8">
      <h2 className="font-display text-[21px] font-normal text-foreground">
        {isAr ? "التلاوة المتصلة" : "Continuous recitation"}
      </h2>
      <div className="mt-5 space-y-6">
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-[13.5px] font-medium text-foreground">
              {isAr ? "آية بعد آية" : "Ayah by ayah"}
            </p>
            <span className="text-[11.5px] text-muted-foreground">
              {continuous ? (isAr ? "مفعّل" : "On") : isAr ? "متوقف" : "Off"}
            </span>
          </div>
          <div className="mt-2">
            <button
              type="button"
              aria-pressed={continuous}
              onClick={() => update({ continuousPlayback: !continuous })}
              className={cn(
                "flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-[13px] transition",
                continuous
                  ? "border-gold/60 bg-gold-soft/35 text-foreground"
                  : "border-border/70 text-muted-foreground hover:text-foreground"
              )}
            >
              <span className="text-start">
                {continuous
                  ? isAr
                    ? "تنتقل التلاوة إلى الآية التالية تلقائيًا"
                    : "Advance automatically to the next ayah"
                  : isAr
                    ? "تتوقف التلاوة عند نهاية كل آية"
                    : "Pause after each ayah"}
              </span>
              {continuous ? <Check className="h-4 w-4 shrink-0 text-gold-ink" /> : null}
            </button>
          </div>
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-[13.5px] font-medium text-foreground">
              {isAr ? "نعومة بداية الآية" : "Ayah fade-in"}
            </p>
            <span className="text-[12px] tabular-nums text-muted-foreground">
              {fade === 0
                ? isAr
                  ? "بدون"
                  : "None"
                : `${digits(fade, prefs.language)} ${isAr ? "مللي ثانية" : "ms"}`}
            </span>
          </div>

          <div className="mt-3 px-0.5">
            <Slider
              value={[fade]}
              min={MIN_MS}
              max={MAX_MS}
              step={STEP_MS}
              onValueChange={([value]) => setFade(value)}
              aria-label={isAr ? "مدة تلاشي بداية الآية" : "Ayah fade-in duration"}
            />
          </div>

          <div className="mt-3 flex items-center gap-2.5">
            <input
              type="number"
              inputMode="numeric"
              min={MIN_MS}
              max={MAX_MS}
              step={STEP_MS}
              value={fade}
              onChange={(event) => setFade(event.target.value)}
              aria-label={isAr ? "مدة التلاشي بالمللي ثانية" : "Fade duration in milliseconds"}
              className="min-h-[40px] w-24 rounded-lg border border-border/80 bg-card px-3 py-2 text-center text-[13px] tabular-nums outline-none focus:border-gold/70"
            />
            <span className="text-[12px] leading-relaxed text-muted-foreground">
              {isAr
                ? `مللي ثانية (${digits(0, "ar")} للبدء الفوري)`
                : "ms (0 starts immediately)"}
            </span>
          </div>

          <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
            {isAr
              ? "يرفع الصوت تدريجيًا في أول الآية فيذهب النقر الذي يُسمع عند الانتقال."
              : "Ramps volume smoothly at the start of each ayah to eliminate transition clicks."}
          </p>
        </div>
      </div>
    </section>
  );
}