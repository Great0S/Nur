import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { usePrefs } from "@/lib/prefs";

const ZIKR = ["سبحان الله", "الحمد لله", "الله أكبر", "أستغفر الله", "لا إله إلا الله"];

export default function ZikrStrip() {
  const { t } = usePrefs();

  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.4, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
      className="surface-tile p-6"
    >
      <div className="flex items-center justify-between">
        <p className="text-[12px] font-medium text-gold-ink">{t("home.remembrance")}</p>
        <Link
          to="/tasbeeh"
          className="inline-flex min-h-[36px] items-center px-1 text-[12px] font-medium text-primary underline-offset-4 hover:underline"
        >
          {t("home.counter")}
        </Link>
      </div>
      <div className="no-scrollbar -mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1">
        {ZIKR.map((item) => (
          <Link
            key={item}
            to="/tasbeeh"
            className="inline-flex min-h-[42px] shrink-0 items-center rounded-full border border-border/80 bg-secondary/70 px-4 py-1.5 font-arabic text-[14px] text-foreground transition hover:border-gold/55 hover:bg-gold-soft/40 active:scale-95"
          >
            {item}
          </Link>
        ))}
      </div>
    </motion.section>
  );
}
