import { motion } from "framer-motion";
import { usePrefs } from "@/lib/prefs";

export default function VirtueCard({ text, ar, source, sourceAr }) {
  const { t, prefs } = usePrefs();
  const isArabic = prefs.language !== "en";

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
      className="border-y border-gold/35 py-7 sm:py-8"
    >
      <p className="text-[12px] font-medium text-gold-ink">{t("home.dailyVirtue")}</p>
      <p
        className="mt-3 select-text font-display text-[clamp(20px,3vw,25px)] font-normal leading-[1.85] text-foreground"
        dir={isArabic && ar ? "rtl" : undefined}
      >
        {isArabic && ar ? ar : text}
      </p>
      <p className="mt-3 text-[12.5px] text-muted-foreground">
        {isArabic && sourceAr ? sourceAr : source}
      </p>
    </motion.section>
  );
}
