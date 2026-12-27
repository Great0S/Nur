import { Leaf } from "lucide-react";
import { usePrefs } from "@/lib/prefs";

export default function VirtueCard({ text, ar, source, sourceAr }) {
  const { t, prefs } = usePrefs();
  const isArabic = prefs.language === "ar";

  return (
    <section className="glass-scene relative overflow-hidden rounded-[26px] p-6">
      <span
        aria-hidden="true"
        className="absolute inset-y-6 start-0 w-[3px] rounded-full"
        style={{ backgroundColor: "hsl(var(--gold))" }}
      />
      <div className="flex items-center gap-2">
        <Leaf className="h-3.5 w-3.5" strokeWidth={1.6} style={{ color: "hsl(var(--gold))" }} />
        <p className="text-[11px] uppercase tracking-[0.26em]" style={{ color: "hsl(var(--gold))" }}>
          {t("home.dailyVirtue")}
        </p>
      </div>
      <p className="mt-3 text-[15px] leading-[1.85] text-scene-ink/90">
        «{isArabic && ar ? ar : text}»
      </p>
      <p className="mt-3 text-[11px] tracking-[0.14em] text-scene-ink/60">
        {isArabic && sourceAr ? sourceAr : source}
      </p>
    </section>
  );
}