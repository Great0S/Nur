import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Bookmark,
  CalendarDays,
  ChevronLeft,
  Compass,
  Download,
  Flame,
  Headphones,
  Settings2,
  UserRound,
} from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { usePrefs } from "@/lib/prefs";

export const Route = createFileRoute("/_site/more")({
  head: () => ({ meta: [{ title: "المزيد — سكينة" }] }),
  component: MorePage,
});

function MorePage() {
  const { prefs, t } = usePrefs();
  const { isAuthenticated, user } = useAuth();
  const isAr = prefs.language !== "en";

  const devotional = [
    {
      to: "/tasbeeh",
      icon: Flame,
      title: isAr ? "التسبيح والذكر" : "Tasbeeh & Dhikr",
      desc: isAr ? "مسبحة يومية هادئة مع حفظ لكل ذكر" : "Calm daily counter saved per dhikr",
    },
    {
      to: "/player",
      icon: Headphones,
      title: isAr ? "المشغّل الصوتي" : "Audio Player",
      desc: isAr ? "قائمة التلاوة، مؤقّت النوم، وسرعة القراءة" : "Queue, sleep timer, and playback speed",
    },
    {
      to: "/offline",
      icon: Download,
      title: isAr ? "المكتبة دون إنترنت" : "Offline Library",
      desc: isAr ? "نزّل السور للاستماع بلا شبكة" : "Download surahs for offline listening",
    },
    {
      to: "/qibla",
      icon: Compass,
      title: isAr ? "اتجاه القبلة" : "Qibla Direction",
      desc: isAr ? "بوصلة مباشرة نحو الكعبة المشرفة" : "Live compass pointing toward Makkah",
    },
    {
      to: "/calendar",
      icon: CalendarDays,
      title: isAr ? "التقويم الهجري" : "Hijri Calendar",
      desc: isAr ? "التاريخ الهجري والميلادي والمناسبات" : "Dual dates and Islamic occasions",
    },
  ];

  const personal = [
    {
      to: "/saved",
      icon: Bookmark,
      title: isAr ? "المحفوظات والملاحظات" : "Saved & Notes",
      desc: isAr ? "الآيات والأحاديث التي احتفظت بها" : "Bookmarked verses, hadiths, and notes",
    },
    {
      to: "/profile",
      icon: UserRound,
      title: isAuthenticated
        ? user?.full_name || user?.email || (isAr ? "الملف الشخصي" : "Profile")
        : isAr
          ? "الحساب المحلي"
          : "Local Account",
      desc: isAr ? "محفوظ على هذا الجهاز فقط" : "Stored on this device only",
    },
    {
      to: "/settings",
      icon: Settings2,
      title: t("settings.title"),
      desc: isAr ? "المظهر، الخطوط، القارئ، والأذان" : "Theme, reading type, reciter, and azan",
    },
  ];

  const renderGroup = (items) => (
    <div className="card-soft divide-y divide-border/50 overflow-hidden">
      {items.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          className="flex min-h-[64px] items-center gap-3.5 px-4 py-3.5 transition hover:bg-secondary/50 active:scale-[0.99]"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
            <item.icon className="h-[18px] w-[18px]" strokeWidth={1.6} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-medium text-foreground">{item.title}</p>
            <p className="mt-0.5 truncate text-[12px] text-muted-foreground">{item.desc}</p>
          </div>
          <ChevronLeft className="h-4 w-4 shrink-0 text-muted-foreground ltr:rotate-180" strokeWidth={1.6} />
        </Link>
      ))}
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-32 pt-6 sm:px-6 lg:pb-20">
      <header>
        <h1 className="font-display text-[30px] font-light tracking-tight text-foreground">
          {t("nav.more")}
        </h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          {isAr
            ? "كل أدوات العبادة والمكتبة والإعدادات في مكان واحد"
            : "Every daily tool, library, and preference in one place"}
        </p>
      </header>

      <div className="mt-6 space-y-5">
        {renderGroup(devotional)}
        {renderGroup(personal)}
      </div>
    </div>
  );
}
