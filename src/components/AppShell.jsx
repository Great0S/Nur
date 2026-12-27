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
      if (Math.abs(y - last) < 12) return;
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
  const searchLabel = prefs.language === "ar" ? "بحث" : "Search";
  const themeLabel = prefs.language === "ar" ? "تغيير المظهر" : "Change theme";

  return (
    <div
      className="min-h-screen bg-background"
      style={{
        "--bottom-nav-offset": navHidden
          ? "calc(env(safe-area-inset-bottom) + 0.75rem)"
          : "calc(72px + env(safe-area-inset-bottom))",
      }}
    >
      <aside className="fixed inset-y-0 start-0 z-40 hidden w-[88px] flex-col items-center justify-between border-e border-border/60 bg-card/40 py-7 backdrop-blur-xl lg:flex">
        <Link to="/" className="flex flex-col items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.4">
              <path d="M12 3c-1.8 2.6-4.5 4.3-7.5 4.6 1 5.6 4.2 10.4 7.5 13.4 3.3-3 6.5-7.8 7.5-13.4C16.5 7.3 13.8 5.6 12 3Z" />
            </svg>
          </span>
          <span className="text-[11px] uppercase tracking-[0.28em] text-muted-foreground">Sakina</span>
        </Link>

        <nav aria-label={prefs.language === "ar" ? "التنقل الرئيسي" : "Main navigation"} className="flex flex-1 flex-col items-center justify-center gap-1">
          {NAV.map((item) => {
            const active = isActive(pathname, item);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? "page" : undefined}
                onClick={(event) => onTabClick(event, item)}
                className={cn(
                  "relative flex w-16 flex-col items-center gap-1 rounded-2xl px-1 py-2.5 text-[11px] transition-colors",
                  active ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {active && (
                  <span className="absolute start-0 top-1/2 h-6 w-[2px] -translate-y-1/2 rounded-full bg-gold" />
                )}
                <item.icon className="h-[18px] w-[18px]" strokeWidth={active ? 2 : 1.6} />
                {t(item.key)}
              </Link>
            );
          })}
        </nav>

        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label={searchLabel}
            title={prefs.language === "ar" ? "الانتقال السريع (Ctrl+K)" : "Quick jump (Ctrl+K)"}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-border/70 text-muted-foreground transition hover:text-foreground active:scale-95"
          >
            <Search className="h-[18px] w-[18px]" strokeWidth={1.6} />
          </button>
          <button
            type="button"
            onClick={cycle}
            aria-label={themeLabel}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-border/70 text-muted-foreground transition hover:text-foreground active:scale-95"
          >
            <ThemeIcon className="h-[18px] w-[18px]" strokeWidth={1.6} />
          </button>
        </div>
      </aside>

      <header
        className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border/50 bg-background/85 px-4 py-2.5 text-foreground backdrop-blur-xl lg:hidden"
        style={{ paddingTop: "calc(0.625rem + env(safe-area-inset-top))" }}
      >
        <Link
          to="/"
          className="text-[12px] font-medium uppercase tracking-[0.34em] text-foreground"
        >
          Sakina
        </Link>
        <div className="flex items-center gap-1">
          <Link
            to="/search"
            aria-label={searchLabel}
            className="relative flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-foreground active:scale-95 after:absolute after:-inset-0.5 after:content-['']"
          >
            <Search className="h-[18px] w-[18px]" strokeWidth={1.6} />
          </Link>
          <button
            type="button"
            onClick={cycle}
            aria-label={themeLabel}
            className="relative flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-foreground active:scale-95 after:absolute after:-inset-0.5 after:content-['']"
          >
            <ThemeIcon className="h-[18px] w-[18px]" strokeWidth={1.6} />
          </button>
        </div>
      </header>

      <div className="lg:ps-[88px]">{children}</div>

      <MiniPlayer />

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />

      <nav
        aria-label={prefs.language === "ar" ? "التنقل السفلي" : "Bottom navigation"}
        className={cn(
          "fixed inset-x-0 bottom-0 z-40 border-t border-border/55 bg-background/92 backdrop-blur-xl transition-transform duration-300 lg:hidden",
          navHidden ? "translate-y-full" : "translate-y-0"
        )}
      >
        <div className="flex items-stretch justify-around px-1 pb-[max(0.4rem,env(safe-area-inset-bottom))] pt-1">
          {NAV.map((item) => {
            const active = isActive(pathname, item);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? "page" : undefined}
                onClick={(event) => onTabClick(event, item)}
                className={cn(
                  "flex min-h-[48px] flex-1 flex-col items-center gap-1 rounded-xl py-2 text-[11px] font-medium transition-colors active:scale-95",
                  active ? "text-foreground" : "text-muted-foreground"
                )}
              >
                <item.icon
                  className={cn(
                    "h-[20px] w-[20px] transition",
                    active && "text-primary"
                  )}
                  strokeWidth={active ? 2 : 1.6}
                />
                {t(item.key)}
                <span
                  className={cn(
                    "h-1 w-1 rounded-full bg-gold transition-opacity",
                    active ? "opacity-100" : "opacity-0"
                  )}
                />
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}