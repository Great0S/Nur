import { usePrefs } from "@/lib/prefs";
import { CALCULATION_METHODS } from "@/lib/prayer";
import { reciterOptions } from "@/lib/reciters";
import SelectSheet from "@/components/ui/SelectSheet";

const BACKGROUNDS = [
  { id: "paper", label: "ورقي" },
  { id: "plain", label: "بسيط" },
  { id: "sepia", label: "بني فاتح" },
];

export default function ReaderSettingsSheet({ children, open }) {
  const { prefs, update } = usePrefs();

  return (
    <div className={open ? "space-y-6" : "space-y-6"}>
      <section>
        <p className="text-[12px] font-medium text-muted-foreground">حجم الخط</p>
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
            aria-label="حجم الخط"
          />
          <span className="text-[17px] text-muted-foreground">A</span>
        </div>
      </section>

      <section>
        <p className="text-[12px] font-medium text-muted-foreground">تباعد الأسطر</p>
        <div className="mt-3 flex gap-2">
          {[1.8, 2.1, 2.4, 2.7].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => update({ lineHeight: value })}
              className={
                prefs.lineHeight === value
                  ? "flex-1 rounded-xl border border-gold/60 bg-gold-soft/40 py-2 text-[12px]"
                  : "flex-1 rounded-xl border border-border/70 py-2 text-[12px] text-muted-foreground"
              }
            >
              {value}
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <Toggle
          label="الترجمة"
          description="إظهار المعنى تحت كل آية"
          checked={prefs.translationVisible}
          onChange={(value) => update({ translationVisible: value })}
        />
      </section>

      <section>
        <p className="text-[12px] font-medium text-muted-foreground">خلفية القراءة</p>
        <div className="mt-3 flex gap-2">
          {BACKGROUNDS.map((background) => (
            <button
              key={background.id}
              type="button"
              onClick={() => update({ readingBackground: background.id })}
              className={
                prefs.readingBackground === background.id
                  ? "flex-1 rounded-xl border border-gold/60 bg-gold-soft/40 py-2 text-[12px]"
                  : "flex-1 rounded-xl border border-border/70 py-2 text-[12px] text-muted-foreground"
              }
            >
              {background.label}
            </button>
          ))}
        </div>
      </section>

      <section>
        <p className="text-[12px] font-medium text-muted-foreground">قارئ التلاوة</p>
        <div className="mt-2">
          <SelectSheet
            value={prefs.reciter}
            onChange={(next) => update({ reciter: next })}
            title="قارئ التلاوة"
            searchable
            options={reciterOptions(prefs.language)}
          />
        </div>
      </section>

      <section>
        <p className="text-[12px] font-medium text-muted-foreground">حساب أوقات الصلاة</p>
        <div className="mt-2">
          <SelectSheet
            value={prefs.prayerMethod}
            onChange={(next) => update({ prayerMethod: Number(next) })}
            title="حساب أوقات الصلاة"
            searchable
            options={CALCULATION_METHODS.map((method) => ({
              value: method.id,
              label: method.label,
            }))}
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