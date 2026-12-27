import { Link } from "@tanstack/react-router";
import { usePrefs } from "@/lib/prefs";

const ZIKR = ["سبحان الله", "الحمد لله", "الله أكبر", "أستغفر الله", "لا إله إلا الله"];

export default function ZikrStrip() {
  const { t } = usePrefs();

  return (
    <section className="glass-scene rounded-[26px] p-5">
      <div className="flex items-center justify-between">
        <p className="text-[11px] uppercase tracking-[0.26em]" style={{ color: "hsl(var(--gold))" }}>
          {t("home.remembrance")}
        </p>
        <Link
          to="/tasbeeh"
          className="text-[11px] text-scene-ink/60 underline-offset-4 transition hover:text-scene-ink hover:underline"
        >
          {t("home.counter")}
        </Link>
      </div>
      <div className="no-scrollbar -mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1">
        {ZIKR.map((item) => (
          <Link
            key={item}
            to="/tasbeeh"
            className="shrink-0 rounded-full border border-scene-ink/25 bg-scene-ink/5 px-3.5 py-1.5 font-arabic text-[13px] text-scene-ink/75 transition hover:border-gold/60 hover:text-scene-ink"
          >
            {item}
          </Link>
        ))}
      </div>
    </section>
  );
}