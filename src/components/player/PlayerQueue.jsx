import { Trash2 } from "lucide-react";
import { usePlayer } from "@/lib/player";
import { usePrefs } from "@/lib/prefs";
import { digits } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function PlayerQueue() {
  const player = usePlayer();
  const { prefs, t } = usePrefs();
  const arabic = prefs.language === "ar";

  return (
    <div>
      <p className="text-[11px] uppercase tracking-[0.24em] text-white/70">
        {t("player.queue")} · {digits(player.queue.length, prefs.language)}
      </p>
      <div className="no-scrollbar mt-2 max-h-72 space-y-1 overflow-y-auto pb-6">
        {player.queue.length === 0 ? (
          <p className="py-4 text-[12px] text-white/45">{t("player.queueEmpty")}</p>
        ) : null}
        {player.queue.map((item, index) => {
          const active = index === player.index;
          const total = item.parts?.length || 0;
          const unit = item.kind === "hadith" ? (arabic ? "الحديث" : "Hadith") : arabic ? "الآية" : "Ayah";
          return (
            <div
              key={item.id}
              className={cn(
                "flex items-center gap-2 rounded-xl px-2.5 py-2.5 transition",
                active ? "bg-white/10" : "hover:bg-white/5"
              )}
            >
              <button
                type="button"
                onClick={() => player.jumpTo(index, 0)}
                className="flex min-w-0 flex-1 items-center gap-3 text-start"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/15 text-[10px] tabular-nums text-white/70">
                  {digits(index + 1, prefs.language)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] text-white/85">{item.title}</span>
                  <span className="mt-0.5 block truncate text-[10.5px] text-white/45">
                    {active && total > 1
                      ? `${unit} ${digits(player.partIndex + 1, prefs.language)} / ${digits(total, prefs.language)}`
                      : item.subtitle}
                  </span>
                </span>
                {active && player.isPlaying ? (
                  <span className="shrink-0 text-[10px] text-[hsl(41_55%_65%)]">
                    {t("player.playing")}
                  </span>
                ) : null}
              </button>
              <button
                type="button"
                onClick={() => player.removeAt(index)}
                aria-label={t("common.remove")}
                className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white/60 transition hover:text-white after:absolute after:-inset-[9px] after:content-['']"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}