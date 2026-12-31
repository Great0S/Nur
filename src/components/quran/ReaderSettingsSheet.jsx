import { usePrefs } from "@/lib/prefs";
import { calculationMethodOptions } from "@/lib/prayer";
import SelectSheet from "@/components/ui/SelectSheet";
import ReciterSelectSheet from "@/components/quran/ReciterSelectSheet";

const BACKGROUNDS = [
  { id: "paper", ar: "ورقي", en: "Paper" },
  { id: "plain", ar: "بسيط", en: "Plain" },
  { id: "sepia", ar: "بني فاتح", en: "Sepia" },
];

export default function ReaderSettingsSheet({ children }) {
  const { prefs, update } = usePrefs();
  const isAr = prefs.language !== "en";

  return (
    <div className="space-y-6">
      <section>
        <p className="text-[12px] font-medium text-muted-foreground">
          {isAr ? "حجم الخط" : "Text size"}
        </p>
        <div className="mt-3 flex items-center gap-3">
          <span className="text-[11px] text-muted-foreground">A</span>
          <input
            type="range"
            min="0.8"
            max="1.8"
            step="0.05"
            value={prefs.fontScale}
            onChange={(event) => update({ fontScale: Number(event.target.value) })}
            className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-border accent-[hsl(var(--primary))]"
            aria-label={isAr ? "حجم الخط" : "Text size"}
          />
          <span className="text-[17px] text-muted-foreground">A</span>
        </div>
      </section>

      <section>
        <p className="text-[12px] font-medium text-muted-foreground">
          {isAr ? "تباعد الأسطر" : "Line spacing"}
        </p>
        <div className="mt-3 flex gap-2">
          {[1.8, 2.1, 2.4, 2.7].map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={prefs.lineHeight === value}
              onClick={() => update({ lineHeight: value })}
              className={
                prefs.lineHeight === value
                  ? "min-h-11 flex-1 rounded-xl border border-gold/60 bg-gold-soft/40 py-2 text-[12px] font-medium"
                  : "min-h-11 flex-1 rounded-xl border border-border/70 py-2 text-[12px] text-muted-foreground"
              }
            >
              {value}
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <Toggle
          label={isAr ? "الترجمة" : "Translation"}
          description={isAr ? "إظهار المعنى تحت كل آية" : "Show translation below each ayah"}
          checked={prefs.translationVisible}
          onChange={(value) => update({ translationVisible: value })}
        />
        <Toggle
          label={isAr ? "معايرة مناطق الآيات" : "Show ayah hitboxes"}
          description={
            isAr
              ? "إظهار حدود اللمس على صفحات المصحف المصوّرة"
              : "Outline clickable ayah regions on printed Mushaf pages"
          }
          checked={Boolean(prefs.debugMushafHitboxes)}
          onChange={(value) => update({ debugMushafHitboxes: value })}
        />
      </section>

      <section>
        <p className="text-[12px] font-medium text-muted-foreground">
          {isAr ? "خلفية القراءة" : "Reading background"}
        </p>
        <div className="mt-3 flex gap-2">
          {BACKGROUNDS.map((background) => (
            <button
              key={background.id}
              type="button"
              aria-pressed={prefs.readingBackground === background.id}
              onClick={() => update({ readingBackground: background.id })}
              className={
                prefs.readingBackground === background.id
                  ? "min-h-11 flex-1 rounded-xl border border-gold/60 bg-gold-soft/40 py-2 text-[12px] font-medium"
                  : "min-h-11 flex-1 rounded-xl border border-border/70 py-2 text-[12px] text-muted-foreground"
              }
            >
              {isAr ? background.ar : background.en}
            </button>
          ))}
        </div>
      </section>

      <section>
        <p className="text-[12px] font-medium text-muted-foreground">
          {isAr ? "قارئ التلاوة" : "Reciter"}
        </p>
        <div className="mt-2">
          <ReciterSelectSheet
            value={prefs.reciter}
            onChange={(next) => update({ reciter: next })}
            title={isAr ? "قارئ التلاوة" : "Reciter"}
          />
        </div>
      </section>

      <section>
        <p className="text-[12px] font-medium text-muted-foreground">
          {isAr ? "حساب أوقات الصلاة" : "Prayer calculation method"}
        </p>
        <div className="mt-2">
          <SelectSheet
            value={prefs.prayerMethod}
            onChange={(next) => update({ prayerMethod: Number(next) })}
            title={isAr ? "حساب أوقات الصلاة" : "Prayer calculation method"}
            searchable
            options={calculationMethodOptions(prefs.language)}
          />
        </div>
      </section>

      {children}
    </div>
  );
}

function Toggle({ label, description, checked, onChange }) {
  return (
    <label className="flex items-center justify-between gap-4 rounded-xl border border-border/60 px-3 py-3">
      <span>
        <span className="block text-[13px]">{label}</span>
        {description ? (
          <span className="mt-0.5 block text-[11px] text-muted-foreground">{description}</span>
        ) : null}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={
          checked
            ? "relative h-7 w-12 shrink-0 rounded-full bg-primary transition-colors after:absolute after:-inset-y-2 after:inset-x-0 after:content-['']"
            : "relative h-7 w-12 shrink-0 rounded-full bg-border transition-colors after:absolute after:-inset-y-2 after:inset-x-0 after:content-['']"
        }
      >
        <span
          className={
            checked
              ? "absolute start-1 top-1 h-5 w-5 rounded-full bg-primary-foreground transition-transform duration-200 ltr:translate-x-5 rtl:-translate-x-5"
              : "absolute start-1 top-1 h-5 w-5 translate-x-0 rounded-full bg-background transition-transform duration-200"
          }
        />
      </button>
    </label>
  );
}