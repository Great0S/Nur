import { ListMusic, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { usePlayer } from "@/lib/player";
import { usePrefs } from "@/lib/prefs";
import { digits } from "@/lib/format";
import { cn } from "@/lib/utils";

function EqualizerBars({ className }) {
  return (
    <span className={cn("inline-flex h-3.5 items-end gap-[2px]", className)} aria-hidden="true">
      <span className="eq-bar h-full w-[2.5px] rounded-full bg-gold" style={{ animationDelay: "0ms" }} />
      <span className="eq-bar h-full w-[2.5px] rounded-full bg-gold" style={{ animationDelay: "220ms" }} />
      <span className="eq-bar h-full w-[2.5px] rounded-full bg-gold" style={{ animationDelay: "440ms" }} />
    </span>
  );
}

export default function PlayerQueue({ onSelect }) {
  const player = usePlayer();
  const { prefs, t } = usePrefs();
  const arabic = prefs.language === "ar";

  const clearWithUndo = () => {
    const snapshot = {
      queue: player.queue,
      index: player.index,
      partIndex: player.partIndex,
      loop: player.loop,
      speed: player.speed,
    };
    player.clear();
    toast(arabic ? "تم مسح قائمة التلاوة" : "Queue cleared", {
      action: {
        label: arabic ? "تراجع" : "Undo",
        onClick: () => {
          player.replaceQueue(snapshot.queue);
          player.jumpTo(snapshot.index, snapshot.partIndex);
          player.setLoop(snapshot.loop);
          player.setSpeed(snapshot.speed);
        },
      },
    });
  };

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <p className="text-[12.5px] font-medium text-muted-foreground">
          {t("player.queue")} · {digits(player.queue.length, prefs.language)}
        </p>
        {player.queue.length > 0 ? (
          <button
            type="button"
            onClick={clearWithUndo}
            className="inline-flex min-h-[36px] items-center rounded-full px-3 text-[12px] text-muted-foreground transition hover:bg-secondary hover:text-destructive active:scale-95"
          >
            {arabic ? "مسح الكل" : "Clear all"}
          </button>
        ) : null}
      </div>

      {player.queue.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 px-4 py-8 text-center">
          <ListMusic className="h-5 w-5 text-muted-foreground" strokeWidth={1.5} />
          <p className="mt-2 text-[13px] text-muted-foreground">{t("player.queueEmpty")}</p>
        </div>
      ) : (
        <div className="space-y-1.5">
          {player.queue.map((item, index) => {
            const active = index === player.index;
            const total = item.parts?.length || 0;
            const unit =
              item.kind === "hadith" ? (arabic ? "الحديث" : "Hadith") : arabic ? "الآية" : "Ayah";
            return (
              <div
                key={item.id}
                className={cn(
                  "flex items-center gap-2 rounded-2xl border px-2 py-2 transition",
                  active
                    ? "border-gold/40 bg-gold-soft/35"
                    : "border-transparent bg-secondary/40 hover:bg-secondary/80"
                )}
              >
                <button
                  type="button"
                  onClick={() => {
                    player.jumpTo(index, 0);
                    onSelect?.();
                  }}
                  className="flex min-h-[44px] min-w-0 flex-1 items-center gap-3 px-1 text-start active:scale-[0.99]"
                >
                  <span
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[12px] tabular-nums",
                      active
                        ? "bg-primary/10 text-primary"
                        : "bg-background/80 text-muted-foreground"
                    )}
                  >
                    {active && player.isPlaying ? (
                      <EqualizerBars />
                    ) : (
                      digits(index + 1, prefs.language)
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={cn(
                        "block truncate text-[13.5px] font-medium",
                        active ? "text-foreground" : "text-foreground/85"
                      )}
                    >
                      {item.title}
                    </span>
                    <span className="mt-0.5 block truncate text-[11.5px] text-muted-foreground">
                      {active && total > 1
                        ? `${unit} ${digits(player.partIndex + 1, prefs.language)} / ${digits(total, prefs.language)}`
                        : item.subtitle}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => player.removeAt(index)}
                  aria-label={t("common.remove")}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-background hover:text-destructive active:scale-95"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.6} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
