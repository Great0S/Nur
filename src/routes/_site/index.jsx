import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import HomeHero from "@/components/home/HomeHero";
import ContinueCard from "@/components/home/ContinueCard";
import QuickActions from "@/components/home/QuickActions";
import OfflineBanner from "@/components/home/OfflineBanner";
import VerseCard from "@/components/home/VerseCard";
import VirtueCard from "@/components/home/VirtueCard";
import ZikrStrip from "@/components/home/ZikrStrip";
import SearchField from "@/components/search/SearchField";
import { DiamondDivider, KhatamLattice } from "@/components/ui/IslamicPatterns";
import { usePrefs } from "@/lib/prefs";
import { useAsync } from "@/lib/useAsync";
import { cachedRead } from "@/lib/offlineCache";
import { getPrayerTimes, getVerse } from "@/lib/server-fns";
import { PRAYER_ORDER, formatHijri, localDateStamp, nextPrayerFrom, resolveTimings } from "@/lib/prayer";
import { VERSE_REFS, VIRTUES, dayIndex } from "@/lib/daily";
import { getLocalProgress } from "@/lib/progress";
import { collectionLabel, sectionLabel } from "@/lib/hadith";

export const Route = createFileRoute("/_site/")({
  loader: () => {
    const now = new Date();
    return {
      verseRef: VERSE_REFS[dayIndex(VERSE_REFS.length, now)],
      virtue: VIRTUES[dayIndex(VIRTUES.length, now)],
    };
  },
  head: () => ({
    meta: [
      { title: "Sakina by Nurway — Quran, Prayer & Hadith" },
      {
        name: "description",
        content: "Calm companion for the 604-page Madinah Mushaf, prayer times, authentic hadith, and daily remembrance.",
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
  const { verseRef, virtue } = Route.useLoaderData();
  const { prefs, t } = usePrefs();
  const isAr = prefs.language !== "en";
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
    const locale = isAr ? "ar-SA" : "en-US";
    const gregorian = now.toLocaleDateString(locale, {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
    const hijri = formatHijri(now, prefs.language);
    setDateLine(hijri ? `${gregorian} · ${hijri}` : gregorian);
  }, [now, prefs.language, isAr]);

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

  const { data: verse, loading: verseLoading, error: verseError } = useAsync(
    () =>
      cachedRead(`verse.${verseRef}.${prefs.translation}`, () =>
        getVerse({ data: { reference: verseRef, translation: prefs.translation } })
      ),
    [verseRef, prefs.translation]
  );

  const [progress, setProgress] = useState(null);
  const [hadithProgress, setHadithProgress] = useState(null);

  useEffect(() => {
    setProgress(getLocalProgress("quran"));
    setHadithProgress(getLocalProgress("hadith"));
  }, []);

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
      {/* BAND 1 — Dawn Sanctuary (12-column desktop split: Prayer Sanctuary 7 / Reading & Actions 5) */}
      <section className="home-band-1 relative overflow-hidden border-b border-border/60">
        <KhatamLattice className="absolute inset-0 text-gold opacity-[0.11] [mask-image:linear-gradient(180deg,black_0%,black_45%,transparent_100%)]" />
        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-12 pt-4 sm:px-6 lg:px-10 lg:pb-16 lg:pt-8">
          <div className="mb-6 flex items-center justify-between gap-4">
            <p className="hidden text-[12px] text-muted-foreground sm:block">
              {isAr ? "سكينة من Nurway" : "Sakina by Nurway"}
            </p>
            <SearchField className="w-full sm:w-[300px] lg:w-[340px]" />
          </div>

          <div className="grid items-start gap-8 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-7">
              <HomeHero
                dateLine={dateLine}
                located={showPrayerCard}
                next={next}
                countdown={next?.countdown || ""}
                times={times}
                location={prefs.useCustomTimes ? t("prayer.custom") : coords?.label}
                arcProgress={arcProgress}
              />
            </div>

            <div className="space-y-6 lg:col-span-5 lg:pt-4">
              <ContinueCard {...continueReading} />
              <QuickActions />
              <OfflineBanner />
            </div>
          </div>
        </div>
      </section>

      {/* BAND 2 — Quiet Mushaf (Featured Verse of the Day Folio) */}
      <section className="home-band-2 relative overflow-hidden border-b border-border/60">
        <div className="mx-auto w-full max-w-5xl px-4 py-14 sm:px-6 lg:px-10 lg:py-20">
          {verse ? (
            <VerseCard
              arabic={verse.text}
              translation={verse.translation}
              surahId={verse.surahId}
              surahName={verse.surahName}
              ayahNumber={verse.ayah}
              reference={isAr ? verse.arabicReference || verse.reference : verse.reference}
            />
          ) : verseError ? null : (
            <div className="folio-plate rounded-[22px] px-6 py-14 text-center">
              <div className="mx-auto h-3 w-32 shimmer rounded-full" />
              <div className="mx-auto mt-8 h-7 w-4/5 shimmer rounded-full" />
              <div className="mx-auto mt-3 h-7 w-3/5 shimmer rounded-full" />
              <p className="mt-6 text-[12.5px] font-medium text-muted-foreground">
                {verseLoading ? t("common.loading") : t("home.verseOfDay")}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* BAND 3 — Evening Sanctuary (7/5 Editorial Virtue + Remembrance Ledger + Hadith Entry) */}
      <section className="home-band-3 pb-32 pt-12 lg:pb-20 lg:pt-16">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10">
          <div className="grid items-stretch gap-8 lg:grid-cols-12 lg:gap-12">
            <div className="flex flex-col justify-between gap-6 lg:col-span-7">
              <VirtueCard {...virtue} />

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
                className="ledger-row group flex items-center justify-between gap-4 border-b border-border/80 py-5"
              >
                <div className="min-w-0">
                  <p className="text-[12px] font-medium text-gold-ink">
                    {hadithProgress ? t("home.continueHadith") : t("hadith.title")}
                  </p>
                  <p className="mt-1 truncate font-display text-[20px] font-normal text-foreground">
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
            </div>

            <div className="lg:col-span-5">
              <ZikrStrip />
            </div>
          </div>

          <div className="flex flex-col items-center gap-4 pt-14 text-center">
            <DiamondDivider className="w-40" />
            <p className="font-display text-[22px] font-normal text-foreground">
              {isAr ? "اقرأ بتأنٍّ. واذكر كثيرًا." : "Read slowly. Remember often."}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
