import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { usePrefs } from "@/lib/prefs";
import { formatNumber } from "@/lib/format";

export default function ContinueCard({ surahId, surahName, arabicName, ayah, totalAyahs }) {
  const { t, prefs } = usePrefs();
  const percent = Math.min(100, Math.round((ayah / Math.max(1, totalAyahs)) * 100));

  return (
    <motion.div whileTap={{ scale: 0.985 }} transition={{ type: "spring", stiffness: 450, damping: 28 }}>
      <Link
        to="/quran/$surahId"
        params={{ surahId: String(surahId) }}
        search={{ ayah }}
        className="surface-tile group flex h-full flex-col justify-between p-5 transition duration-300 hover:border-gold/55 sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12px] font-medium text-gold-ink">
              {t("home.continueReading")}
            </p>
            <p className="mt-2 truncate font-display text-[28px] font-light leading-tight text-foreground sm:text-[32px]">
              {prefs.language === "ar" ? arabicName || surahName : surahName}
            </p>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {t("home.ayahOf", {
                n: formatNumber(ayah, prefs.language),
                total: formatNumber(totalAyahs, prefs.language),
              })}
            </p>
          </div>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gold text-gold-foreground shadow-sm transition group-hover:scale-105">
            <ArrowUpRight className="h-[18px] w-[18px] rtl:-scale-x-100" strokeWidth={1.8} />
          </span>
        </div>

        <div className="mt-5 flex items-end justify-between gap-4">
          {prefs.language === "ar" ? null : (
            <p className="font-arabic text-2xl leading-none text-foreground/85" dir="rtl">
              {arabicName}
            </p>
          )}
          <div className="flex-1">
            <div className="h-[5px] w-full overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full w-full rounded-full bg-gradient-to-l from-gold to-primary transition-transform duration-500 ltr:origin-left rtl:origin-right"
                style={{ transform: `scaleX(${percent / 100})` }}
              />
            </div>
            <p className="mt-1.5 text-end text-[11.5px] font-medium tabular-nums text-muted-foreground">
              {formatNumber(percent, prefs.language)}
              {prefs.language === "ar" ? "٪" : "%"}
            </p>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
