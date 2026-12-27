import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { usePrefs } from "@/lib/prefs";
import { useSuggestions } from "@/components/search/useSuggestions";
import SuggestionList from "@/components/search/SuggestionList";
import { cn } from "@/lib/utils";

export default function SearchField({ autoFocus = false, className = "", onSubmitted }) {
  const { t, prefs } = usePrefs();
  const navigate = useNavigate();
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const suggestions = useSuggestions(open ? term : "", prefs.translation);

  useEffect(() => {
    const onDown = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const submit = (event) => {
    event.preventDefault();
    const query = term.trim();
    if (query.length < 2) return;
    setOpen(false);
    onSubmitted?.();
    navigate({ to: "/search", search: { q: query } });
  };

  return (
    <div ref={wrapRef} className={cn("relative", className)}>
      <form
        onSubmit={submit}
        className="flex items-center gap-2 rounded-full border border-border/70 bg-card/60 px-4 py-2.5 text-[12px] text-muted-foreground transition focus-within:border-gold/60"
      >
        <Search className="h-4 w-4 shrink-0" strokeWidth={1.6} />
        <input
          value={term}
          autoFocus={autoFocus}
          onChange={(event) => {
            setTerm(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder={t("home.searchPlaceholder")}
          className="w-full min-w-0 bg-transparent text-[13px] text-foreground outline-none placeholder:text-muted-foreground"
        />
      </form>

      {open && term.trim().length >= 2 ? (
        <div className="absolute inset-x-0 top-[calc(100%+8px)] z-50">
          <SuggestionList
            term={term.trim()}
            results={suggestions}
            loading={suggestions.loading}
            onPick={() => setOpen(false)}
          />
        </div>
      ) : null}
    </div>
  );
}