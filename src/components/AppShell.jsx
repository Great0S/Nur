import { useEffect, useState } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { BookOpen, Compass, Home as HomeIcon, LayoutGrid, Library, Moon, Search, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/lib/theme";
import { usePrefs } from "@/lib/prefs";
import MiniPlayer from "@/components/MiniPlayer";
import CommandPalette from "@/components/search/CommandPalette";

const NAV = [
  { to: "/", key: "nav.home", icon: HomeIcon, matches: ["/"] },
  { to: "/quran", key: "nav.quran", icon: BookOpen, matches: ["/quran"] },
  { to: "/hadith", key: "nav.hadith", icon: Library, matches: ["/hadith"] },
  { to: "/prayer", key: "nav.prayer", icon: Compass, matches: ["/prayer", "/qibla", "/calendar"] },
  {
    to: "/more",
    key: "nav.more",
    icon: LayoutGrid,
    matches: ["/more", "/tasbeeh", "/offline", "/saved", "/profile", "/settings"],
  },
];

function isActive(pathname, item) {
  return item.matches.some((prefix) =>
    prefix === "/" ? pathname === "/" : pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export default function AppShell({ children }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { mode, cycle } = useTheme();
  const { prefs, t } = usePrefs();
  const isAr = prefs.language !== "en";
  const navigate = useNavigate();
  const [navHidden, setNavHidden] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const immersive = pathname === "/player" || /^\/quran\/[^/]+$/.test(pathname);

  useEffect(() => {
    if (prefs.ready && !prefs.onboarded && pathname === "/") {
      navigate({ to: "/onboarding", replace: true });
    }
  }, [prefs.ready, prefs.onboarded, pathname, navigate]);

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) < 14) return;
      setNavHidden(y > last && y > 140);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const onTabClick = (event, item) => {
    if (!isActive(pathname, item)) return;
    event.preventDefault();
    navigate({ to: item.to, replace: true });
  };

  if (immersive) return <>{children}</>;

  const ThemeIcon = mode === "light" ? Moon : Sun;
  const searchLabel = isAr ? "بحث" : "Search";
  const themeLabel = isAr ? "تغيير المظهر" : "Change theme";
  const modeHint =
    mode === "light"
      ? isAr ? "فاتح" : "Light"
      : mode === "dark"
        ? isAr ? "داكن" : "Dark"
        : "AMOLED";

  return (
    <div
      className="min-h-screen bg-background"
      style={{
        "--bottom-nav-offset": navHidden
          ? "calc(env(safe-area-inset-bottom) + 0.75rem)"
          : "calc(68px + env(safe-area-inset-bottom))",
      }}
    >
      {/* Desktop manuscript edge rail */}
      <aside className="fixed inset-y-0 start-0 z-40 hidden w-[92px] flex-col items-center justify-between border-e border-border/80 bg-sidebar/95 py-6 lg:flex">
        <Link to="/" className="group flex flex-col items-center gap-1.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-gold/45 bg-primary text-primary-foreground shadow-sm transition group-hover:scale-[1.03]">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.45">
              <path d="M12 3c-1.8 2.6-4.5 4.3-7.5 4.6 1 5.6 4.2 10.4 7.5 13.4 3.3-3 6.5-7.8 7.5-13.4C16.5 7.3 13.8 5.6 12 3Z" />
              <circle cx="12" cy="11.5" r="1.4" fill="hsl(var(--gold))" stroke="none" />
            </svg>
          </span>
          <span className="font-display text-[13px] font-medium text-foreground whitespace-nowrap">
            {isAr ? "سكينة" : "Sakina"}
          </span>
          <span className="-mt-1 text-[10px] text-muted-foreground whitespace-nowrap">
            by Nurway
          </span>
        </Link>

        <nav
          aria-label={isAr ? "التنقل الرئيسي" : "Main navigation"}
          className="flex flex-1 flex-col items-center justify-center gap-1.5"
        >
          {NAV.map((item) => {
            const active = isActive(pathname, item);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? "page" : undefined}
                onClick={(event) => onTabClick(event, item)}
                className={cn(
                  "relative flex w-[72px] flex-col items-center gap-1 rounded-xl px-1 py-2.5 text-[11.5px] font-medium whitespace-nowrap transition-colors",
                  active
                    ? "bg-secondary/90 text-foreground"
                    : "text-muted-foreground hover:bg-secondary/45 hover:text-foreground"
                )}
              >
                {active ? (
                  <span
                    aria-hidden="true"
                    className="absolute start-0 top-1/2 h-6 w-[2.5px] -translate-y-1/2 rounded-full bg-gold"
                  />
                ) : null}
                <item.icon
                  className={cn("h-[18px] w-[18px]", active && "text-primary dark:text-gold-ink")}
                  strokeWidth={active ? 2 : 1.6}
                />
                <span>{t(item.key)}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label={searchLabel}
            title={isAr ? "الانتقال السريع (Ctrl+K)" : "Quick jump (Ctrl+K)"}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-border/80 bg-card/60 text-muted-foreground transition hover:border-gold/50 hover:text-foreground active:scale-95"
          >
            <Search className="h-[18px] w-[18px]" strokeWidth={1.6} />
          </button>
          <button
            type="button"
            onClick={cycle}
            aria-label={`${themeLabel} (${modeHint})`}
            title={`${themeLabel}: ${modeHint}`}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-border/80 bg-card/60 text-muted-foreground transition hover:border-gold/50 hover:text-foreground active:scale-95"
          >
            <ThemeIcon className="h-[18px] w-[18px]" strokeWidth={1.6} />
          </button>
        </div>
      </aside>

      {/* Compact mobile top bar (50px + bottom nav 62px = ~112px <= 13.3% of 844px viewport) */}
      <header
        className="sticky top-0 z-30 flex h-[50px] items-center justify-between gap-3 border-b border-border/70 bg-background/92 px-4 text-foreground backdrop-blur-lg lg:hidden"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <Link to="/" className="flex items-center gap-2 whitespace-nowrap shrink-0">
          <span className="font-display text-[17px] font-medium text-foreground">
            {isAr ? "سكينة" : "Sakina"}
          </span>
          <span aria-hidden="true" className="text-border">·</span>
          <span className="text-[11px] text-muted-foreground">Nurway</span>
        </Link>
        <div className="flex items-center gap-0.5">
          <Link
            to="/search"
            aria-label={searchLabel}
            className="flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-secondary hover:text-foreground active:scale-95"
          >
            <Search className="h-[18px] w-[18px]" strokeWidth={1.6} />
          </Link>
          <button
            type="button"
            onClick={cycle}
            aria-label={themeLabel}
            className="flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-secondary hover:text-foreground active:scale-95"
          >
            <ThemeIcon className="h-[18px] w-[18px]" strokeWidth={1.6} />
          </button>
        </div>
      </header>

      <div className="lg:ps-[92px]">{children}</div>

      <MiniPlayer />

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />

      {/* Mobile bottom tab bar */}
      <nav
        aria-label={isAr ? "التنقل السفلي" : "Bottom navigation"}
        className={cn(
          "fixed inset-x-0 bottom-0 z-40 border-t border-border/75 bg-background/95 backdrop-blur-lg transition-transform duration-300 lg:hidden",
          navHidden ? "translate-y-full" : "translate-y-0"
        )}
      >
        <div className="flex items-stretch justify-around px-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-0.5">
          {NAV.map((item) => {
            const active = isActive(pathname, item);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? "page" : undefined}
                onClick={(event) => onTabClick(event, item)}
                className={cn(
                  "relative flex min-h-[54px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors active:scale-95",
                  active ? "text-foreground" : "text-muted-foreground"
                )}
              >
                {active ? (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 h-[2px] w-7 rounded-full bg-gold"
                  />
                ) : null}
                <item.icon
                  className={cn("h-[20px] w-[20px] transition", active && "text-primary dark:text-gold-ink")}
                  strokeWidth={active ? 2 : 1.6}
                />
                <span>{t(item.key)}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}