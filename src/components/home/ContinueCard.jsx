import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { usePrefs } from "@/lib/prefs";
import { formatNumber } from "@/lib/format";

export default function ContinueCard({ surahId, surahName, arabicName, ayah, totalAyahs }) {
  const { t, prefs } = usePrefs();
  const percent = Math.min(100, Math.round((ayah / totalAyahs) * 100));

  return (
    <Link
      to="/quran/$surahId"
      params={{ surahId: String(surahId) }}
      className="glass-scene group flex h-full flex-col justify-between rounded-[30px] p-6 transition duration-300 hover:border-gold/50"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p
            className="text-[11px] uppercase tracking-[0.26em]"
            style={{ color: "hsl(var(--gold))" }}
          >
            {t("home.continueReading")}
          </p>
          <p className="mt-3 truncate font-display text-[32px] font-light leading-tight text-scene-ink">
            {prefs.language === "ar" ? arabicName || surahName : surahName}
          </p>
          <p className="mt-1.5 text-[13.5px] text-scene-ink/70">
            {t("home.ayahOf", {
              n: formatNumber(ayah, prefs.language),
              total: formatNumber(totalAyahs, prefs.language),
            })}
          </p>
        </div>
        <span
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition group-hover:scale-105"
          style={{ backgroundColor: "hsl(var(--gold))", color: "hsl(var(--primary))" }}
        >
          <ArrowUpRight className="h-[18px] w-[18px]" strokeWidth={1.8} />
        </span>
      </div>

      <div className="mt-6 flex items-end justify-between gap-4">
        {prefs.language === "ar" ? null : (
          <p className="font-arabic text-2xl leading-none text-scene-ink/80" dir="rtl">
            {arabicName}
          </p>
        )}
        <div className="flex-1">
          <div className="h-[4px] w-full overflow-hidden rounded-full bg-scene-ink/20">
            <div
              className="h-full rounded-full transition-[width] duration-700"
              style={{ width: `${percent}%`, backgroundColor: "hsl(var(--gold))" }}
            />
          </div>
          <p className="mt-2 text-end text-[11px] tabular-nums text-scene-ink/60">
            {formatNumber(percent, prefs.language)}٪
          </p>
        </div>
      </div>
    </Link>
  );
}