import { Link } from "@tanstack/react-router";
import { ChevronLeft, Download } from "lucide-react";
import { usePrefs } from "@/lib/prefs";

export default function OfflineBanner() {
  const { t } = usePrefs();

  return (
    <Link
      to="/offline"
      className="surface-tile group flex items-center gap-3.5 px-5 py-4 transition hover:border-gold/55 active:scale-[0.99]"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gold-soft/55 text-gold-ink">
        <Download className="h-5 w-5" strokeWidth={1.6} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14.5px] font-medium text-foreground">{t("home.offline")}</span>
        <span className="mt-0.5 block text-[12px] leading-relaxed text-muted-foreground">
          {t("home.offlineHint")}
        </span>
      </span>
      <ChevronLeft className="h-4 w-4 shrink-0 text-muted-foreground transition ltr:rotate-180 rtl:group-hover:-translate-x-0.5 ltr:group-hover:translate-x-0.5 group-hover:text-foreground" />
    </Link>
  );
}