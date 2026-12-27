import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, MoonStar } from "lucide-react";
import HomeHero from "@/components/home/HomeHero";
import ContinueCard from "@/components/home/ContinueCard";
import QuickActions from "@/components/home/QuickActions";
import OfflineBanner from "@/components/home/OfflineBanner";
import VerseCard from "@/components/home/VerseCard";
import VirtueCard from "@/components/home/VirtueCard";
import ZikrStrip from "@/components/home/ZikrStrip";
import SearchField from "@/components/search/SearchField";
import { KhatamLattice } from "@/components/ui/IslamicPatterns";
import { usePrefs } from "@/lib/prefs";
import { useAuth } from "@/lib/AuthContext";
import { useAsync } from "@/lib/useAsync";
import { cachedRead } from "@/lib/offlineCache";
import { getPrayerTimes, getVerse } from "@/lib/server-fns";
import { PRAYER_ORDER, formatHijri, localDateStamp, nextPrayerFrom, resolveTimings } from "@/lib/prayer";
import { VERSE_REFS, VIRTUES, dayIndex } from "@/lib/daily";
import { getLocalProgress, loadRemoteProgress, newerProgress } from "@/lib/progress";
import { collectionLabel, sectionLabel } from "@/lib/hadith";

export const Route = createFileRoute("/_site/")({
  head: () => ({
    meta: [
      { title: "سكينة — القرآن والصلاة والحديث" },
      {
        name: "description",
        content: "رفيق هادئ لقراءة القرآن الكريم ومواقيت الصلاة والحديث النبوي والتسبيح.",
      },
    ],
  }),
  component: HomePage,
});

const START = {
  surahId: 1,
  surahName: "Al-Faatiha",
  arabicName: "الفاتحة",
  ayah: 1,
  totalAyahs: 7,
};

function HomePage() {
  const { prefs, t } = usePrefs();
  const { isAuthenticated } = useAuth();
  const [now, setNow] = useState(null);
  const [dateLine, setDateLine] = useState("");
  const coords = prefs.coords;

  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!now) return;
    const locale = prefs.language === "ar" ? "ar-SA" : "en-US";
    const gregorian = now.toLocaleDateString(locale, {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
    const hijri = formatHijri(now, prefs.language);
    setDateLine(hijri ? `${gregorian} · ${hijri}` : gregorian);
  }, [now, prefs.language]);

  const { data: prayer } = useAsync(
    () =>
      coords
        ? cachedRead(
            `prayer.${new Date().toDateString()}.${coords.latitude.toFixed(3)}.${coords.longitude.toFixed(3)}.${prefs.prayerMethod}`,
            () =>
              getPrayerTimes({
                data: {
                  latitude: coords.latitude,
                  longitude: coords.longitude,
                  method: prefs.prayerMethod,
                  date: localDateStamp(),
                },
              })
          )
        : Promise.resolve(null),
    [coords?.latitude, coords?.longitude, prefs.prayerMethod]
  );

  const verseRef = VERSE_REFS[dayIndex(VERSE_REFS.length)];
  const { data: verse, loading: verseLoading, error: verseError } = useAsync(
    () =>
      cachedRead(`verse.${verseRef}.${prefs.translation}`, () =>
        getVerse({ data: { reference: verseRef, translation: prefs.translation } })
      ),
    [verseRef, prefs.translation]
  );

  const virtue = VIRTUES[dayIndex(VIRTUES.length)];

  const [progress, setProgress] = useState(null);
  const [hadithProgress, setHadithProgress] = useState(null);

  useEffect(() => {
    const localQuran = getLocalProgress("quran");
    const localHadith = getLocalProgress("hadith");
    setProgress(localQuran);
    setHadithProgress(localHadith);
    if (!isAuthenticated) return undefined;
    let alive = true;
    loadRemoteProgress(true).then((remote) => {
      if (!alive || !remote) return;
      setProgress((current) => newerProgress(current ?? localQuran, remote.quran));
      setHadithProgress((current) => newerProgress(current ?? localHadith, remote.hadith));
    });
    return () => {
      alive = false;
    };
  }, [isAuthenticated]);

  const timings = useMemo(() => resolveTimings(prayer?.timings, prefs), [prayer, prefs]);

  const times = useMemo(() => {
    if (!timings) return [];
    return PRAYER_ORDER.map((name) => ({
      name,
      time: (timings[name] || "--:--").slice(0, 5),
    }));
  }, [timings]);

  const next = useMemo(
    () => (timings && now ? nextPrayerFrom(timings, now, prayer?.timezone) : null),
    [timings, now, prayer?.timezone]
  );

  const countdown = next?.countdown || "";

  const arcProgress = useMemo(() => {
    if (!timings || !now || !next?.name) return 0.5;
    const toMinutes = (value) => {
      const [h, m] = String(value || "0:0").slice(0, 5).split(":").map(Number);
      return (h || 0) * 60 + (m || 0);
    };
    const nextIdx = PRAYER_ORDER.indexOf(next.name);
    const prevName = PRAYER_ORDER[(nextIdx + PRAYER_ORDER.length - 1) % PRAYER_ORDER.length];
    const start = toMinutes(timings[prevName]);
    let end = toMinutes(timings[next.name]);
    let current = now.getHours() * 60 + now.getMinutes();
    if (end <= start) end += 1440;
    if (current < start) current += 1440;
    return Math.min(1, Math.max(0, (current - start) / Math.max(1, end - start)));
  }, [timings, now, next?.name]);

  const continueReading = progress
    ? {
        surahId: progress.surah_id,
        surahName: progress.surah_name,
        arabicName: progress.arabic_name,
        ayah: progress.ayah_number || 1,
        totalAyahs: progress.total_ayahs || 7,
      }
    : START;

  const showPrayerCard = times.length > 0 && (coords || prefs.useCustomTimes);

  return (
    <div className="min-h-screen">
      {/* BAND 1 — Dawn Sanctuary (Islamic Khatam lattice + Prayer Hero + Continue Reading) */}
      <section className="home-band-1 relative overflow-hidden">
        <KhatamLattice className="absolute inset-0 text-gold opacity-[0.14] [mask-image:linear-gradient(180deg,black_0%,black_55%,transparent_100%)]" />
        <div className="relative z-10 mx-auto w-full max-w-5xl px-4 pb-10 pt-2 sm:px-6 lg:px-12">
          <div className="mb-3 flex justify-end pt-2 sm:hidden">
            <SearchField className="w-full" />
          </div>
          <div className="hidden justify-end pt-2 sm:flex">
            <SearchField className="w-[280px] lg:w-[320px]" />
          </div>

          <HomeHero
            dateLine={dateLine}
            located={showPrayerCard}
            next={next}
            countdown={countdown}
            times={times}
            location={prefs.useCustomTimes ? t("prayer.custom") : coords?.label}
            arcProgress={arcProgress}
          />

          <div className="space-y-4">
            <ContinueCard {...continueReading} />
            <OfflineBanner />
          </div>
        </div>
      </section>

      {/* BAND 2 — Quiet Mushaf (Verse of the Day + Quick Actions) */}
      <section className="home-band-2 relative overflow-hidden">
        <KhatamLattice className="absolute inset-0 text-primary opacity-[0.06] [mask-image:linear-gradient(180deg,transparent_0%,black_30%,black_75%,transparent_100%)]" />
        <div className="relative z-10 mx-auto w-full max-w-5xl space-y-8 px-4 py-12 sm:px-6 lg:px-12">
          {verse ? (
            <VerseCard
              arabic={verse.text}
              translation={verse.translation}
              surahId={verse.surahId}
              surahName={verse.surahName}
              ayahNumber={verse.ayah}
              reference={
                prefs.language === "ar" ? verse.arabicReference || verse.reference : verse.reference
              }
            />
          ) : verseError ? null : (
            <div className="surface-tile px-6 py-12 text-center">
              <div className="mx-auto h-3 w-32 shimmer rounded-full" />
              <div className="mx-auto mt-8 h-7 w-4/5 shimmer rounded-full" />
              <div className="mx-auto mt-3 h-7 w-3/5 shimmer rounded-full" />
              <p className="mt-6 text-[12px] font-medium text-muted-foreground">
                {verseLoading ? t("common.loading") : t("home.verseOfDay")}
              </p>
            </div>
          )}

          <QuickActions />
        </div>
      </section>

      {/* BAND 3 — Evening Sanctuary (Daily Virtue + Zikr Strip + Hadith Continuation) */}
      <section className="home-band-3 relative overflow-hidden pb-36 pt-8 lg:pb-24">
        <KhatamLattice className="absolute inset-0 text-gold opacity-[0.09] [mask-image:linear-gradient(180deg,transparent_0%,black_45%,black_100%)]" />
        <div className="relative z-10 mx-auto w-full max-w-5xl space-y-6 px-4 sm:px-6 lg:px-12">
          <div className="grid gap-4 lg:grid-cols-2">
            <VirtueCard {...virtue} />
            <ZikrStrip />
          </div>

          <Link
            to={hadithProgress ? "/hadith/$collection/$section" : "/hadith"}
            params={
              hadithProgress
                ? {
                    collection: hadithProgress.collection,
                    section: String(hadithProgress.section),
                  }
                : undefined
            }
            className="surface-tile group flex items-center justify-between gap-4 p-5 transition hover:border-gold/55 active:scale-[0.99]"
          >
            <div className="min-w-0">
              <p className="text-[12px] font-medium text-gold-ink">
                {hadithProgress ? t("home.continueHadith") : t("hadith.title")}
              </p>
              <p className="mt-1 truncate text-[15px] font-medium text-foreground">
                {hadithProgress
                  ? `${sectionLabel(
                      hadithProgress.collection,
                      hadithProgress.section,
                      hadithProgress.section_name,
                      prefs.language
                    )} · ${collectionLabel(
                      hadithProgress.collection,
                      hadithProgress.collection_name,
                      prefs.language
                    )}`
                  : t("hadith.subtitle")}
              </p>
            </div>
            <ArrowLeft className="h-4 w-4 shrink-0 text-muted-foreground transition ltr:rotate-180 rtl:group-hover:-translate-x-0.5 ltr:group-hover:translate-x-0.5 group-hover:text-foreground" />
          </Link>

          <div className="flex flex-col items-center gap-3 pt-10">
            <MoonStar className="h-5 w-5 text-gold-ink" strokeWidth={1.5} />
            <p className="text-center font-display text-[22px] font-light leading-relaxed text-foreground">
              {prefs.language === "ar" ? "اقرأ بتأنٍّ. واذكر كثيرًا." : "Read slowly. Remember often."}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
