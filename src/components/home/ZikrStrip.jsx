import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { usePrefs } from "@/lib/prefs";

const ZIKR = [
  { ar: "سبحان الله", en: "SubhanAllah" },
  { ar: "الحمد لله", en: "Alhamdulillah" },
  { ar: "الله أكبر", en: "Allahu Akbar" },
  { ar: "أستغفر الله", en: "Astaghfirullah" },
  { ar: "لا إله إلا الله", en: "La ilaha illallah" },
];

export default function ZikrStrip() {
  const { t, prefs } = usePrefs();
  const isAr = prefs.language !== "en";

  return (
    <section className="flex flex-col justify-between border-y border-border/80 py-7 sm:py-8">
      <div>
        <div className="flex items-center justify-between gap-3">
          <p className="text-[12px] font-medium text-gold-ink">{t("home.remembrance")}</p>
          <Link
            to="/tasbeeh"
            className="inline-flex min-h-[36px] items-center gap-1 whitespace-nowrap text-[12.5px] font-medium text-primary dark:text-gold-ink underline-offset-4 hover:underline"
          >
            <span>{t("home.counter")}</span>
            <ArrowLeft className="h-3.5 w-3.5 ltr:rotate-180" strokeWidth={1.7} />
          </Link>
        </div>

        <ul className="ledger-list mt-3">
          {ZIKR.map((item) => (
            <li key={item.ar}>
              <Link
                to="/tasbeeh"
                className="ledger-row flex min-h-[44px] items-center justify-between gap-3 py-2.5 text-foreground"
              >
                <span className="font-arabic text-[18px] leading-snug" dir="rtl">
                  {item.ar}
                </span>
                {!isAr ? (
                  <span className="text-[12.5px] text-muted-foreground">{item.en}</span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
