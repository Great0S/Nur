import { Link } from "@tanstack/react-router";
import { ChevronLeft, Download } from "lucide-react";
import { usePrefs } from "@/lib/prefs";

export default function OfflineBanner() {
  const { t } = usePrefs();

  return (
    <Link
      to="/offline"
      className="glass-scene group flex items-center gap-3.5 rounded-[26px] border-gold/40 px-5 py-4 transition hover:border-gold/70"
    >
      <span
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
        style={{ backgroundColor: "hsl(var(--gold) / 0.16)" }}
      >
        <Download className="h-5 w-5" strokeWidth={1.6} style={{ color: "hsl(var(--gold))" }} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium text-scene-ink">{t("home.offline")}</span>
        <span className="mt-0.5 block text-[12.5px] leading-relaxed text-scene-ink/70">
          {t("home.offlineHint")}
        </span>
      </span>
      <ChevronLeft className="h-4 w-4 shrink-0 text-scene-ink/60 transition group-hover:-translate-x-0.5" />
    </Link>
  );
}