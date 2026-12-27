import { stripAyahMarker } from "@/lib/quran";
import { digits } from "@/lib/format";

// The mushaf page: one flowing text instead of a card per ayah.
export default function MushafView({ surah, language = "ar", fontScale = 1, lineHeight = 2.1, playingAyah, onSelect }) {
  return (
    <div className="mt-6 rounded-[26px] border border-gold/30 bg-card/70 p-5 shadow-[0_24px_60px_-40px_rgba(10,50,38,0.6)] sm:p-7">
      <div className="flex items-center justify-between text-[10px] tracking-[0.2em] text-muted-foreground">
        <span>{digits(surah.number, language)}</span>
        <span>{surah.name}</span>
      </div>
      <div className="mt-4 h-px w-full" style={{ background: "hsl(var(--gold) / 0.35)" }} />
      <article
        dir="rtl"
        className="mt-5 font-quran text-justify text-foreground"
        style={{ fontSize: `${25 * fontScale}px`, lineHeight }}
      >
        {surah.ayahs.map((ayah) => {
          const playing = playingAyah === ayah.ayah;
          return (
            <span
              key={ayah.ayah}
              id={`ayah-${ayah.ayah}`}
              data-ayah={ayah.ayah}
              onClick={() => onSelect(ayah)}
              className="scroll-mt-24 cursor-pointer rounded transition-colors hover:bg-gold-soft/40"
              style={playing ? { backgroundColor: "hsl(var(--gold-soft) / 0.7)" } : undefined}
            >
              {stripAyahMarker(ayah.text)}{" "}
              <span
                className="mx-1 inline-flex h-6 min-w-6 items-center justify-center rounded-full border align-middle text-[11px] tabular-nums"
                style={{
                  borderColor: "hsl(var(--gold) / 0.5)",
                  fontFamily: "var(--font-body)",
                  color: "hsl(var(--muted-foreground))",
                }}
              >
                {digits(ayah.ayah, language)}
              </span>{" "}
            </span>
          );
        })}
      </article>
      <div className="mt-5 h-px w-full" style={{ background: "hsl(var(--gold) / 0.35)" }} />
    </div>
  );
}