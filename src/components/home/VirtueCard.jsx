import { motion } from "framer-motion";
import { Leaf } from "lucide-react";
import { usePrefs } from "@/lib/prefs";

export default function VirtueCard({ text, ar, source, sourceAr }) {
  const { t, prefs } = usePrefs();
  const isArabic = prefs.language === "ar";

  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="surface-tile relative overflow-hidden p-6"
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-6 start-0 w-[3px] rounded-full bg-gold"
      />
      <div className="flex items-center gap-2">
        <Leaf className="h-3.5 w-3.5 text-gold-ink" strokeWidth={1.6} />
        <p className="text-[12px] font-medium text-gold-ink">{t("home.dailyVirtue")}</p>
      </div>
      <p className="mt-3 select-text text-[15px] leading-[1.85] text-foreground">
        «{isArabic && ar ? ar : text}»
      </p>
      <p className="mt-3 text-[11.5px] font-medium text-muted-foreground">
        {isArabic && sourceAr ? sourceAr : source}
      </p>
    </motion.section>
  );
}
