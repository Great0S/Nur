import { Link } from "@tanstack/react-router";
import { Bookmark, Sparkles } from "lucide-react";
import { usePrefs } from "@/lib/prefs";

export default function VerseCard({ arabic, translation, reference }) {
  const { t } = usePrefs();

  return (
    <section className="py-14 text-center">
      <div className="flex items-center justify-center gap-2">
        <Sparkles className="h-3 w-3" strokeWidth={1.6} style={{ color: "hsl(var(--gold))" }} />
        <span
          className="text-[11px] uppercase tracking-[0.26em]"
          style={{ color: "hsl(var(--gold))" }}
        >
          {t("home.verseOfDay")}
        </span>
      </div>

      <p
        className="mx-auto mt-8 max-w-[24ch] break-words font-quran text-[clamp(28px,8vw,50px)] leading-[1.9] text-scene-ink"
        dir="rtl"
        style={{ textShadow: "0 2px 20px rgba(0,0,0,0.35)" }}
      >
        {arabic}
      </p>

      <div className="mt-8 flex justify-center">
        <span className="h-px w-10" style={{ backgroundColor: "hsl(var(--gold) / 0.7)" }} />
      </div>

      <p className="mx-auto mt-6 max-w-xl break-words text-[15px] leading-[1.8] text-scene-ink/80">
        «{translation}»
      </p>
      <p className="mt-5 text-[12.5px] tracking-[0.1em]" style={{ color: "hsl(var(--gold))" }}>
        {reference}
      </p>

      <div className="mt-7 flex items-center justify-center gap-3">
        <button
          type="button"
          className="glass-scene flex min-h-[44px] items-center gap-2 rounded-full px-4 text-[11.5px] text-scene-ink/80 transition hover:border-gold/60 hover:text-scene-ink"
        >
          <Bookmark className="h-3.5 w-3.5" strokeWidth={1.6} />
          {t("common.save")}
        </button>
        <Link
          to="/quran"
          className="flex min-h-[44px] items-center px-2 text-[11.5px] text-scene-ink/60 underline-offset-4 transition hover:text-scene-ink hover:underline"
        >
          {t("common.read")}
        </Link>
      </div>
    </section>
  );
}