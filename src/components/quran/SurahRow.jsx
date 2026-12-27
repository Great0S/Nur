import { Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { usePrefs } from "@/lib/prefs";
import { formatNumber } from "@/lib/format";

export default function SurahRow({ surah }) {
  const { prefs } = usePrefs();
  const revelation = surah.revelation === "Medinan" ? "مدنية" : "مكية";

  return (
    <Link
      to="/quran/$surahId"
      params={{ surahId: String(surah.number) }}
      className="group flex items-center gap-4 px-1 py-3.5 transition hover:bg-secondary/40"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border/70 text-[11px] tabular-nums text-muted-foreground">
        {formatNumber(surah.number, prefs.language)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-medium">{surah.name}</p>
        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
          {prefs.language === "ar" ? "" : `${surah.englishName} · `}
          {formatNumber(surah.ayahs, prefs.language)} آية · {revelation}
        </p>
      </div>
      <ChevronLeft className="h-4 w-4 shrink-0 text-muted-foreground transition group-hover:text-foreground" />
    </Link>
  );
}