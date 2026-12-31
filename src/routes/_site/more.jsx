import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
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
import { usePrefs } from "@/lib/prefs";
import { CornerFiligree, DiamondDivider } from "@/components/ui/IslamicPatterns";

export const Route = createFileRoute("/_site/more")({
  head: () => ({ meta: [{ title: "More — Sakina by Nurway" }] }),
  component: MorePage,
});

function MorePage() {
  const { prefs, t } = usePrefs();
  const isAr = prefs.language !== "en";

  const devotional = [
    {
      to: "/tasbeeh",
      icon: Flame,
      arTitle: "التسبيح والذكر",
      enTitle: "Tasbeeh & Dhikr",
      desc: isAr ? "مسبحة يومية هادئة مع حفظ تلقائي لكل ذكر" : "Calm daily counter saved per dhikr",
    },
    {
      to: "/player",
      icon: Headphones,
      arTitle: "المشغّل الصوتي",
      enTitle: "Audio Player",
      desc: isAr ? "قائمة التلاوة، مؤقّت النوم، وسرعة القراءة" : "Recitation queue, sleep timer, and speed",
    },
    {
      to: "/qibla",
      icon: Compass,
      arTitle: "اتجاه القبلة",
      enTitle: "Qibla Direction",
      desc: isAr ? "بوصلة مباشرة نحو الكعبة المشرفة" : "Engraved compass aligned toward Makkah",
    },
    {
      to: "/calendar",
      icon: CalendarDays,
      arTitle: "التقويم الهجري",
      enTitle: "Hijri Calendar",
      desc: isAr ? "التاريخ الهجري والميلادي والمناسبات" : "Dual Hijri dates and Islamic occasions",
    },
    {
      to: "/offline",
      icon: Download,
      arTitle: "المكتبة دون إنترنت",
      enTitle: "Offline Library",
      desc: isAr ? "نزّل السور للاستماع والقراءة بلا شبكة" : "Download surahs and Mushaf pages locally",
    },
  ];

  const personal = [
    {
      to: "/saved",
      icon: Bookmark,
      title: isAr ? "المحفوظات والملاحظات" : "Saved & Notes",
      desc: isAr ? "الآيات والأحاديث التي احتفظت بها" : "Bookmarked verses, hadiths, and reflections",
    },
    {
      to: "/profile",
      icon: UserRound,
      title: isAr ? "البيانات والنسخ الاحتياطي" : "Local Data & Backup",
      desc: isAr
        ? "سجلاتك على هذا الجهاز مع التصدير والاستعادة"
        : "On-device history, storage, and JSON backup",
    },
    {
      to: "/settings",
      icon: Settings2,
      title: t("settings.title"),
      desc: isAr ? "المظهر، الخطوط، القارئ، والأذان" : "Theme, reading type, reciter, and azan",
    },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-32 pt-6 sm:px-6 lg:px-10 lg:pb-20">
      <header className="border-b border-border/70 pb-5">
        <p className="text-[12.5px] font-medium text-gold-ink">
          {isAr ? "دليل الأدوات" : "Sanctuary directory"}
        </p>
        <h1 className="mt-1.5 font-display text-[32px] font-normal leading-tight text-foreground sm:text-[38px]">
          {t("nav.more")}
        </h1>
        <p className="mt-1.5 max-w-xl text-[13.5px] text-muted-foreground">
          {isAr
            ? "كل أدوات العبادة والمكتبة والإعدادات في مساحة واحدة هادئة."
            : "Every daily tool, library, and preference organized in one quiet space."}
        </p>
      </header>

      <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:gap-12">
        {/* 7-column Worship & Library editorial portals */}
        <section className="lg:col-span-7">
          <h2 className="font-display text-[20px] font-normal text-foreground">
            {isAr ? "العبادة والمكتبة" : "Worship & Library"}
          </h2>

          <div className="mt-4 divide-y divide-border/70 border-y border-border/70 sm:grid sm:grid-cols-2 sm:gap-x-8 sm:divide-y-0">
            {devotional.map((item, idx) => (
              <Link
                key={item.to}
                to={item.to}
                className={`group flex min-h-[112px] flex-col justify-between py-5 transition hover:text-primary ${
                  idx < devotional.length - (devotional.length % 2 === 1 ? 1 : 2)
                    ? "sm:border-b sm:border-border/70"
                    : ""
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <item.icon className="h-5 w-5 text-gold" strokeWidth={1.6} />
                  <ArrowLeft
                    className="h-4 w-4 text-muted-foreground transition-transform group-hover:-translate-x-0.5 ltr:rotate-180 ltr:group-hover:translate-x-0.5"
                    strokeWidth={1.5}
                  />
                </div>
                <div className="mt-3">
                  <p className="font-arabic text-[19px] font-bold leading-snug text-foreground group-hover:text-primary">
                    {isAr ? item.arTitle : item.enTitle}
                  </p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">
                    {item.desc}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* 5-column Personal & Preferences folio rail */}
        <aside className="lg:col-span-5">
          <div className="folio-plate relative overflow-hidden p-5 sm:p-6">
            <CornerFiligree className="absolute start-2.5 top-2.5 h-6 w-6 opacity-70" />
            <CornerFiligree className="absolute end-2.5 top-2.5 h-6 w-6 -scale-x-100 opacity-70" />

            <h2 className="font-display text-[20px] font-normal text-foreground">
              {isAr ? "شؤونك وتفضيلاتك" : "Personal & Preferences"}
            </h2>
            <p className="mt-1 text-[12.5px] text-muted-foreground">
              {isAr
                ? "محفوظة محليًا على جهازك دون حساب."
                : "Kept locally on this device — no sign-in required."}
            </p>

            <ul className="ledger-list mt-4">
              {personal.map((item) => (
                <li key={item.to} className="ledger-row">
                  <Link
                    to={item.to}
                    className="group flex min-h-[68px] items-center gap-3.5 py-3.5 transition"
                  >
                    <item.icon className="h-[18px] w-[18px] shrink-0 text-primary" strokeWidth={1.7} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14.5px] font-medium text-foreground group-hover:text-primary">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-[12px] text-muted-foreground">{item.desc}</p>
                    </div>
                    <ChevronLeft
                      className="h-4 w-4 shrink-0 text-muted-foreground ltr:rotate-180"
                      strokeWidth={1.6}
                    />
                  </Link>
                </li>
              ))}
            </ul>

            <DiamondDivider className="mt-5" />
            <p className="mt-4 text-center text-[12px] text-muted-foreground">
              <span className="font-arabic text-[15px] font-bold text-foreground">سكينة</span>
              <span className="mx-2 text-gold">·</span>
              <span>Sakina by Nurway</span>
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
