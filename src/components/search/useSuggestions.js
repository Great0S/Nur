import { useEffect, useRef, useState } from "react";
import { searchSuggestions } from "@/lib/server-fns";

// Debounced live suggestions for the Quran and hadith libraries.
export function useSuggestions(term, translation) {
  const [state, setState] = useState({ quran: [], hadith: [], loading: false });
  const timerRef = useRef(null);

  useEffect(() => {
    const query = (term || "").trim();
    if (query.length < 2) {
      setState({ quran: [], hadith: [], loading: false });
      return undefined;
    }
    setState((previous) => ({ ...previous, loading: true }));
    window.clearTimeout(timerRef.current);
    let active = true;
    timerRef.current = window.setTimeout(async () => {
      try {
        const result = await searchSuggestions({ data: { query, translation } });
        if (active) setState({ quran: result.quran || [], hadith: result.hadith || [], loading: false });
      } catch {
        if (active) setState({ quran: [], hadith: [], loading: false });
      }
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timerRef.current);
    };
  }, [term, translation]);

  return state;
}