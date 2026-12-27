import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { setSystemBarColor } from "@/lib/nativeBridge";

const ThemeContext = createContext(null);
const STORAGE_KEY = "sakina.theme";
const MODES = ["light", "dark", "amoled"];
const THEME_COLORS = {
  light: "#faf8f5",
  dark: "#0e1514",
  amoled: "#000000",
};

function readSaved() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved && MODES.includes(saved) ? saved : null;
  } catch {
    return null;
  }
}

export function ThemeProvider({ children }) {
  const [mode, setMode] = useState("light");
  const [ready, setReady] = useState(false);
  const userPickedRef = useRef(false);

  // First run: a saved choice wins, otherwise follow the system appearance.
  useEffect(() => {
    const saved = readSaved();
    if (saved) {
      userPickedRef.current = true;
      setMode(saved);
    } else if (typeof window !== "undefined" && window.matchMedia) {
      setMode(window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    }
    setReady(true);
  }, []);

  // Keep following the system until the reader explicitly picks a mode.
  useEffect(() => {
    if (!ready || typeof window === "undefined" || !window.matchMedia) return undefined;
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (event) => {
      if (userPickedRef.current) return;
      setMode(event.matches ? "dark" : "light");
    };
    if (query.addEventListener) query.addEventListener("change", onChange);
    else if (query.addListener) query.addListener(onChange);
    return () => {
      if (query.removeEventListener) query.removeEventListener("change", onChange);
      else if (query.removeListener) query.removeListener(onChange);
    };
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    const root = document.documentElement;
    root.setAttribute("data-theme", mode);
    root.classList.toggle("dark", mode !== "light");
    root.style.colorScheme = mode === "light" ? "light" : "dark";
    if (THEME_COLORS[mode]) setSystemBarColor(THEME_COLORS[mode], mode === "light");
    if (!userPickedRef.current) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      /* storage unavailable */
    }
  }, [mode, ready]);

  const pick = useCallback((next) => {
    userPickedRef.current = true;
    setMode(next);
  }, []);

  const cycle = useCallback(() => {
    userPickedRef.current = true;
    setMode((current) => MODES[(MODES.indexOf(current) + 1) % MODES.length]);
  }, []);

  return (
    <ThemeContext.Provider value={{ mode, setMode: pick, cycle, modes: MODES }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}