import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { BookOpen, Compass, Home as HomeIcon, Library, Moon, Search, Settings2, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/lib/theme";
import { usePrefs } from "@/lib/prefs";
import MiniPlayer from "@/components/MiniPlayer";

const NAV = [
  { to: "/", key: "nav.home", icon: HomeIcon },
  { to: "/quran", key: "nav.quran", icon: BookOpen },
  { to: "/hadith", key: "nav.hadith", icon: Library },
  { to: "/prayer", key: "nav.prayer", icon: Compass },
  { to: "/settings", key: "nav.settings", icon: Settings2 },
];

function isActive(pathname, to) {
  if (to === "/") return pathname === "/";
  return pathname === to || pathname.startsWith(`${to}/`);
}

export default function AppShell({ children }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { mode, cycle } = useTheme();
  const { prefs, t } = usePrefs();
  const navigate = useNavigate();
  const [navHidden, setNavHidden] = useState(false);
  const lastPathRef = useRef({});

  const immersive = pathname === "/player" || /^\/quran\/[^/]+$/.test(pathname);
  // The home screen floats on its own nature scene, so its chrome turns to glass.
  const onHome = pathname === "/";

  useEffect(() => {
    if (prefs.ready && !prefs.onboarded && pathname === "/") {
      navigate({ to: "/onboarding", replace: true });
    }
  }, [prefs.ready, prefs.onboarded, pathname, navigate]);

  // Remember where each tab was left, so a second tap can return to its root.
  useEffect(() => {
    const tab = NAV.find((item) => isActive(pathname, item.to));
    if (tab) lastPathRef.current[tab.to] = pathname;
  }, [pathname]);

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) < 12) return;
      setNavHidden(y > last && y > 140);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const onTabClick = (event, item) => {
    if (!isActive(pathname, item.to)) return;
    event.preventDefault();
    navigate({ to: item.to, replace: true });
  };

  if (immersive) return <>{children}</>;

  const ThemeIcon = mode === "light" ? Moon : Sun;

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[88px] flex-col items-center justify-between border-r border-border/60 bg-card/40 py-7 backdrop-blur-xl lg:flex">
        <Link to="/" className="flex flex-col items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.4">
              <path d="M12 3c-1.8 2.6-4.5 4.3-7.5 4.6 1 5.6 4.2 10.4 7.5 13.4 3.3-3 6.5-7.8 7.5-13.4C16.5 7.3 13.8 5.6 12 3Z" />
            </svg>
          </span>
          <span className="text-[11px] uppercase tracking-[0.28em] text-muted-foreground">Sakina</span>
        </Link>

        <nav className="flex flex-1 flex-col items-center justify-center gap-1">
          {NAV.map((item) => {
            const active = isActive(pathname, item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={(event) => onTabClick(event, item)}
                className={cn(
                  "relative flex w-16 flex-col items-center gap-1 rounded-2xl px-1 py-2.5 text-[11px] tracking-wide transition-colors",
                  active ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {active && (
                  <span
                    className="absolute left-0 top-1/2 h-6 w-[2px] -translate-y-1/2 rounded-full"
                    style={{ backgroundColor: "hsl(var(--gold))" }}
                  />
                )}
                <item.icon className="h-[18px] w-[18px]" strokeWidth={1.6} />
                {t(item.key)}
              </Link>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={cycle}
          aria-label="Change theme"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-border/70 text-muted-foreground transition hover:text-foreground"
        >
          <ThemeIcon className="h-[18px] w-[18px]" strokeWidth={1.6} />
        </button>
      </aside>

      <header
        className={cn(
          "sticky top-0 z-30 flex items-center justify-between gap-3 border-b px-4 py-2.5 backdrop-blur-xl lg:hidden",
          onHome
            ? "border-transparent bg-scene-veil/30 text-scene-ink"
            : "border-border/50 bg-background/80"
        )}
        style={{ paddingTop: "calc(0.625rem + env(safe-area-inset-top))" }}
      >
        <Link
          to="/"
          className={cn(
            "text-[12px] uppercase tracking-[0.34em]",
            onHome ? "text-scene-ink" : "text-foreground"
          )}
        >
          Sakina
        </Link>
        <div className="flex items-center gap-1">
          <Link
            to="/search"
            aria-label="Search"
            className={cn(
              "relative flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-secondary after:absolute after:-inset-0.5 after:content-['']",
              onHome ? "text-scene-ink/80" : "text-muted-foreground"
            )}
          >
            <Search className="h-[18px] w-[18px]" strokeWidth={1.6} />
          </Link>
          <button
            type="button"
            onClick={cycle}
            aria-label="Change theme"
            className={cn(
              "relative flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-secondary after:absolute after:-inset-0.5 after:content-['']",
              onHome ? "text-scene-ink/80" : "text-muted-foreground"
            )}
          >
            <ThemeIcon className="h-[18px] w-[18px]" strokeWidth={1.6} />
          </button>
        </div>
      </header>

      <div className="lg:pl-[88px]">{children}</div>

      <MiniPlayer />

      <nav
        className={cn(
          "fixed inset-x-0 bottom-0 z-40 border-t backdrop-blur-xl transition-transform duration-300 lg:hidden",
          onHome ? "border-scene-ink/15 bg-scene-veil/60" : "border-border/50 bg-background/90",
          navHidden ? "translate-y-full" : "translate-y-0"
        )}
      >
        <div className="flex items-stretch justify-around px-1 pb-[max(0.4rem,env(safe-area-inset-bottom))] pt-1">
          {NAV.map((item) => {
            const active = isActive(pathname, item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={(event) => onTabClick(event, item)}
                className={cn(
                  "flex min-h-[48px] flex-1 flex-col items-center gap-1 rounded-xl py-2 text-[11px] tracking-wide transition-colors",
                  onHome
                    ? active
                      ? "text-scene-ink"
                      : "text-scene-ink/60"
                    : active
                      ? "text-foreground"
                      : "text-muted-foreground"
                )}
              >
                <item.icon
                  className={cn(
                    "h-[20px] w-[20px] transition",
                    active && (onHome ? "text-gold" : "text-primary")
                  )}
                  strokeWidth={active ? 2 : 1.6}
                />
                {t(item.key)}
                <span
                  className={cn(
                    "h-1 w-1 rounded-full transition-opacity",
                    active ? "opacity-100" : "opacity-0"
                  )}
                  style={{ backgroundColor: "hsl(var(--gold))" }}
                />
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}