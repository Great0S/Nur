import { useMemo, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import BottomSheet from "@/components/ui/BottomSheet";
import { usePrefs } from "@/lib/prefs";
import { cn } from "@/lib/utils";

export default function SelectSheet({
  value,
  onChange,
  options = [],
  placeholder,
  title,
  searchable = false,
  className,
  ariaLabel,
}) {
  const { prefs } = usePrefs();
  const resolvedPlaceholder = placeholder ?? (prefs.language === "en" ? "Select" : "اختر");
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");

  const selected = options.find((option) => String(option.value) === String(value));

  const filtered = useMemo(() => {
    const needle = term.trim().toLowerCase();
    if (!needle) return options;
    return options.filter((option) => String(option.label).toLowerCase().includes(needle));
  }, [options, term]);

  const choose = (next) => {
    onChange?.(next);
    setOpen(false);
    setTerm("");
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={ariaLabel || title || resolvedPlaceholder}
        aria-haspopup="listbox"
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-xl border border-border/70 bg-background px-3 py-2.5 text-start text-[13px] transition hover:border-border",
          className
        )}
      >
        <span className={cn("min-w-0 truncate", !selected && "text-muted-foreground")}>
          {selected?.label || resolvedPlaceholder}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
      </button>

      <BottomSheet open={open} onClose={() => setOpen(false)} title={title || resolvedPlaceholder}>
        {searchable || options.length > 8 ? (
          <div className="mb-2 flex items-center gap-2 rounded-xl border border-border/70 bg-background px-3 py-2">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.6} />
            <input
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="ابحث"
              className="w-full bg-transparent text-[16px] outline-none placeholder:text-muted-foreground sm:text-[13px]"
            />
          </div>
        ) : null}

        <div
          role="listbox"
          className="overscroll-contain -mx-1 max-h-[52vh] overflow-y-auto px-1"
          style={{ paddingBottom: "calc(0.5rem + env(safe-area-inset-bottom))" }}
        >
          {filtered.map((option) => {
            const active = String(option.value) === String(value);
            const isDisabled = Boolean(option.disabled);
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                disabled={isDisabled}
                aria-selected={active}
                aria-disabled={isDisabled}
                onClick={() => {
                  if (isDisabled) return;
                  choose(option.value);
                }}
                className={cn(
                  "flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-start text-[13.5px] transition",
                  isDisabled
                    ? "cursor-not-allowed text-muted-foreground/55 opacity-60"
                    : active
                      ? "bg-secondary text-foreground"
                      : "text-muted-foreground hover:bg-secondary/60"
                )}
              >
                <span className="min-w-0 truncate">{option.label}</span>
                {active && !isDisabled ? <Check className="h-4 w-4 shrink-0 text-gold" /> : null}
              </button>
            );
          })}
          {filtered.length === 0 ? (
            <p className="py-6 text-center text-[12.5px] text-muted-foreground">لا نتائج</p>
          ) : null}
        </div>
      </BottomSheet>
    </>
  );
}