import { Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { usePrefs } from "@/lib/prefs";
import { formatNumber } from "@/lib/format";

export default function SurahRow({ surah }) {
  const { prefs } = usePrefs();
  const isAr = prefs.language !== "en";
  const revelation = isAr
    ? surah.revelation === "Medinan" ? "مدنية" : "مكية"
    : surah.revelation === "Medinan" ? "Medinan" : "Meccan";

  return (
    <Link
      to="/quran/$surahId"
      params={{ surahId: String(surah.number) }}
      className="ledger-row group flex min-h-[64px] items-center gap-4 px-2 py-3.5"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-gold/35 bg-gold-soft/20 text-[12px] font-medium tabular-nums text-gold-ink transition group-hover:border-gold/65">
        {formatNumber(surah.number, prefs.language)}
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-[15px] text-foreground">
          {isAr ? surah.name : surah.englishName}
        </p>
        <p className="mt-0.5 truncate text-[12px] text-muted-foreground">
          {!isAr && surah.meaning ? `${surah.meaning} · ` : ""}
          <span className="tabular-nums">
            {formatNumber(surah.ayahs, prefs.language)} {isAr ? "آية" : "ayahs"}
          </span>
          {" · "}
          {revelation}
        </p>
      </div>

      {!isAr ? (
        <span className="shrink-0 font-arabic text-[21px] leading-none text-foreground/85" dir="rtl">
          {surah.name}
        </span>
      ) : (
        <ChevronLeft className="h-4 w-4 shrink-0 text-muted-foreground transition group-hover:text-foreground" strokeWidth={1.6} />
      )}
    </Link>
  );
}