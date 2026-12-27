import { useEffect, useState } from "react";
import { Command } from "cmdk";
import { useNavigate } from "@tanstack/react-router";
import {
  Bookmark,
  BookOpen,
  CalendarDays,
  Compass,
  Download,
  Flame,
  Headphones,
  Home,
  Library,
  Moon,
  Search,
  Settings2,
} from "lucide-react";
import { usePrefs } from "@/lib/prefs";
import { useTheme } from "@/lib/theme";
import { useAsync } from "@/lib/useAsync";
import { cachedRead } from "@/lib/offlineCache";
import { listSurahs } from "@/lib/server-fns";
import { digits } from "@/lib/format";

// Instant Cmd/Ctrl + K command palette powered by cmdk.
export default function CommandPalette({ open, onOpenChange }) {
  const navigate = useNavigate();
  const { prefs } = usePrefs();
  const { cycle } = useTheme();
  const isAr = prefs.language === "ar";
  const [search, setSearch] = useState("");

  const { data: surahs } = useAsync(
    () => (open ? cachedRead("surahs", () => listSurahs()) : Promise.resolve([])),
    [open],
    { initial: [] }
  );

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenChange(!open);
      } else if (event.key === "Escape" && open) {
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  const go = (to, params) => {
    onOpenChange(false);
    setSearch("");
    navigate(params ? { to, params } : { to });
  };

  if (!open) return null;

  const actions = [
    { id: "home", to: "/", icon: Home, label: isAr ? "الرئيسية" : "Home" },
    { id: "quran", to: "/quran", icon: BookOpen, label: isAr ? "القرآن الكريم" : "Quran" },
    { id: "hadith", to: "/hadith", icon: Library, label: isAr ? "مكتبة الحديث" : "Hadith Library" },
    { id: "player", to: "/player", icon: Headphones, label: isAr ? "المشغّل الصوتي" : "Audio Player" },
    { id: "prayer", to: "/prayer", icon: Compass, label: isAr ? "أوقات الصلاة" : "Prayer Times" },
    { id: "qibla", to: "/qibla", icon: Compass, label: isAr ? "اتجاه القبلة" : "Qibla Direction" },
    { id: "calendar", to: "/calendar", icon: CalendarDays, label: isAr ? "التقويم الهجري" : "Hijri Calendar" },
    { id: "tasbeeh", to: "/tasbeeh", icon: Flame, label: isAr ? "التسبيح والذكر" : "Tasbeeh & Dhikr" },
    { id: "offline", to: "/offline", icon: Download, label: isAr ? "المكتبة دون إنترنت" : "Offline Library" },
    { id: "saved", to: "/saved", icon: Bookmark, label: isAr ? "المحفوظات والملاحظات" : "Saved & Notes" },
    { id: "search", to: "/search", icon: Search, label: isAr ? "بحث في القرآن والحديث" : "Search Quran & Hadith" },
    { id: "settings", to: "/settings", icon: Settings2, label: isAr ? "الإعدادات" : "Settings" },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? "الانتقال السريع" : "Quick jump"}
    >
      <div
        className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
        onClick={() => onOpenChange(false)}
      />
      <Command className="relative w-full max-w-lg overflow-hidden rounded-[24px] border border-border/80 bg-card text-card-foreground shadow-[0_28px_80px_-24px_rgba(0,0,0,0.55)]">
        <div className="flex items-center gap-2.5 border-b border-border/60 px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.6} />
          <Command.Input
            autoFocus
            value={search}
            onValueChange={setSearch}
            placeholder={
              isAr ? "انتقل إلى سورة أو صفحة أو أداة…" : "Jump to a surah, page, or tool…"
            }
            className="w-full bg-transparent text-[15px] outline-none placeholder:text-muted-foreground"
          />
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-lg border border-border/70 px-2 py-1 text-[11px] text-muted-foreground"
          >
            Esc
          </button>
        </div>

        <Command.List className="overscroll-contain max-h-[58dvh] overflow-y-auto p-2">
          <Command.Empty className="py-8 text-center text-[13px] text-muted-foreground">
            {isAr ? "لا نتائج مطابقة" : "No matching results"}
          </Command.Empty>

          <Command.Group
            heading={isAr ? "التنقل السريع" : "Quick navigation"}
            className="px-2 py-1 text-[11px] font-medium text-muted-foreground"
          >
            {actions.map((item) => (
              <Command.Item
                key={item.id}
                value={item.label}
                onSelect={() => go(item.to)}
                className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl px-3 text-[13.5px] text-foreground transition data-[selected=true]:bg-secondary"
              >
                <item.icon className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.6} />
                <span>{item.label}</span>
              </Command.Item>
            ))}
            <Command.Item
              value={isAr ? "تغيير المظهر فاتح داكن أسود" : "Switch theme light dark amoled"}
              onSelect={() => {
                cycle();
                onOpenChange(false);
              }}
              className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl px-3 text-[13.5px] text-foreground transition data-[selected=true]:bg-secondary"
            >
              <Moon className="h-4 w-4 shrink-0 text-gold" strokeWidth={1.6} />
              <span>{isAr ? "تبديل المظهر (فاتح / داكن / أسود)" : "Cycle theme (Light / Dark / AMOLED)"}</span>
            </Command.Item>
          </Command.Group>

          {surahs?.length ? (
            <Command.Group
              heading={isAr ? "سور القرآن" : "Surahs"}
              className="mt-2 px-2 py-1 text-[11px] font-medium text-muted-foreground"
            >
              {surahs.slice(0, search.trim() ? 114 : 12).map((surah) => (
                <Command.Item
                  key={surah.number}
                  value={`${surah.number} ${surah.name} ${surah.englishName} ${surah.meaning}`}
                  onSelect={() => go("/quran/$surahId", { surahId: String(surah.number) })}
                  className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl px-3 text-[13.5px] text-foreground transition data-[selected=true]:bg-secondary"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-secondary text-[11px] tabular-nums text-muted-foreground">
                      {digits(surah.number, prefs.language)}
                    </span>
                    <span className="truncate font-arabic text-[15px]">
                      {isAr ? surah.name : `${surah.englishName} · ${surah.name}`}
                    </span>
                  </span>
                  <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                    {digits(surah.ayahs, prefs.language)}
                  </span>
                </Command.Item>
              ))}
            </Command.Group>
          ) : null}
        </Command.List>
      </Command>
    </div>
  );
}
