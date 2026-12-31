import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ArrowUpRight, BookOpen } from "lucide-react";
import { usePrefs } from "@/lib/prefs";
import { formatNumber } from "@/lib/format";

export default function ContinueCard({ surahId, surahName, arabicName, ayah, totalAyahs }) {
  const { t, prefs } = usePrefs();
  const isAr = prefs.language !== "en";
  const percent = Math.min(100, Math.round((ayah / Math.max(1, totalAyahs)) * 100));

  return (
    <motion.div whileTap={{ scale: 0.99 }} transition={{ duration: 0.16 }}>
      <Link
        to="/quran/$surahId"
        params={{ surahId: String(surahId) }}
        search={{ ayah }}
        className="folio-plate group block rounded-[22px] p-5 transition duration-200 hover:border-gold/70 sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[12px] font-medium text-gold-ink">
              {t("home.continueReading")}
            </p>
            <p className="mt-2 truncate font-arabic text-[clamp(26px,4.5vw,32px)] font-bold leading-tight text-foreground" dir={isAr ? "rtl" : undefined}>
              {isAr ? arabicName || surahName : surahName}
            </p>
            <p className="mt-1 text-[13px] text-muted-foreground tabular-nums">
              {t("home.ayahOf", {
                n: formatNumber(ayah, prefs.language),
                total: formatNumber(totalAyahs, prefs.language),
              })}
              {!isAr && arabicName ? (
                <>
                  <span aria-hidden="true" className="mx-1.5 text-border">·</span>
                  <span className="font-arabic text-[15px] text-foreground/80" dir="rtl">{arabicName}</span>
                </>
              ) : null}
            </p>
          </div>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-gold/45 bg-gold-soft/45 text-gold-ink transition group-hover:bg-primary group-hover:border-primary group-hover:text-primary-foreground">
            <ArrowUpRight className="h-[18px] w-[18px] rtl:-scale-x-100" strokeWidth={1.8} />
          </span>
        </div>

        <div className="mt-5 flex items-center gap-3">
          <div className="h-[4px] flex-1 overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full w-full rounded-full bg-primary transition-transform duration-500 ltr:origin-left rtl:origin-right"
              style={{ transform: `scaleX(${percent / 100})` }}
            />
          </div>
          <span className="shrink-0 text-[12px] font-medium tabular-nums text-muted-foreground">
            {formatNumber(percent, prefs.language)}{isAr ? "٪" : "%"}
          </span>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-border/65 pt-3.5 text-[12px]">
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <BookOpen className="h-3.5 w-3.5 text-gold-ink" strokeWidth={1.6} />
            {isAr ? "استئناف التلاوة من موضع التوقّف" : "Resume right where you paused"}
          </span>
          <span className="font-medium text-primary dark:text-gold-ink">
            {isAr ? "متابعة" : "Open"}
          </span>
        </div>
      </Link>
    </motion.div>
  );
}
