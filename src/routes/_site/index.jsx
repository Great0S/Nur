import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, MoonStar } from "lucide-react";
import NatureBackdrop from "@/components/home/NatureBackdrop";
import HomeHero from "@/components/home/HomeHero";
import ContinueCard from "@/components/home/ContinueCard";
import VerseCard from "@/components/home/VerseCard";
import QuickActions from "@/components/home/QuickActions";
import VirtueCard from "@/components/home/VirtueCard";
import ZikrStrip from "@/components/home/ZikrStrip";
import OfflineBanner from "@/components/home/OfflineBanner";
import SearchField from "@/components/search/SearchField";
import { usePrefs } from "@/lib/prefs";
import { useAsync } from "@/lib/useAsync";
import { getPrayerTimes, getVerse } from "@/lib/server-fns";
import { collectionLabel, sectionLabel } from "@/lib/hadith";
import { cachedRead } from "@/lib/offlineCache";
import { PRAYER_ORDER, formatHijri, nextPrayerFrom, resolveTimings } from "@/lib/prayer";
import { VIRTUES, VERSE_REFS, dayIndex } from "@/lib/daily";
import { getLocalProgress, loadRemoteProgress, newerProgress } from "@/lib/progress";
import { useAuth } from "@/lib/AuthContext";
import { sceneKeyFor } from "@/lib/scenes";

export const Route = createFileRoute("/_site/")({
  head: () => ({
    meta: [
      { title: "سكينة — القرآن والصلاة والحديث" },
      {
        name: "description",
        content: "سكينة: مكان هادئ للقرآن وأوقات الصلاة والتفسير والحديث الصحيح. اقرأ واستمع واذكر.",
      },
    ],
  }),
  component: HomePage,
});

const START = {
  surahId: 1,
  surahName: "الفاتحة",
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
                },
              })
          )
        : Promise.resolve(null),
    [coords?.latitude, coords?.longitude, prefs.prayerMethod]
  );

  const verseRef = VERSE_REFS[dayIndex(VERSE_REFS.length)];
  const { data: verse, loading: verseLoading } = useAsync(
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
    // A signed-in reader keeps their place on every device.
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

  const countdown = useMemo(() => {
    if (!timings || !now) return "";
    const next = nextPrayerFrom(timings);
    if (!next) return "";
    const [h, m] = (next.time || "00:00").slice(0, 5).split(":").map(Number);
    const target = new Date(now);
    target.setHours(h, m, 0, 0);
    if (target < now) target.setDate(target.getDate() + 1);
    const total = Math.max(0, Math.round((target - now) / 1000));
    return `${String(Math.floor(total / 3600)).padStart(2, "0")}:${String(
      Math.floor((total % 3600) / 60)
    ).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
  }, [timings, now]);

  const next = useMemo(() => (timings ? nextPrayerFrom(timings) : null), [timings]);

  // How far the sun has travelled from the previous prayer to the next one.
  const arcProgress = useMemo(() => {
    if (!timings || !now || !next?.name) return 0.5;
    const toMinutes = (value) => {
      const [h, m] = String(value || "")
        .slice(0, 5)
        .split(":")
        .map(Number);
      return Number.isFinite(h) ? h * 60 + m : null;
    };
    const nextAt = toMinutes(next.time);
    const position = PRAYER_ORDER.indexOf(next.name);
    const previousName = position > 0 ? PRAYER_ORDER[position - 1] : "Isha";
    const previousAt = toMinutes(timings[previousName]);
    if (nextAt == null || previousAt == null) return 0.5;
    const nowMinutes = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
    const span = nextAt > previousAt ? nextAt - previousAt : nextAt + 1440 - previousAt;
    const passed = nowMinutes >= previousAt ? nowMinutes - previousAt : nowMinutes + 1440 - previousAt;
    return Math.min(1, Math.max(0, passed / span));
  }, [timings, next, now]);

  const continueReading = progress
    ? {
        surahId: progress.surah_id,
        surahName: progress.surah_name,
        arabicName: progress.arabic_name || "",
        ayah: progress.ayah_number,
        totalAyahs: progress.total_ayahs || 1,
      }
    : START;

  const showPrayerCard = times.length > 0 && (coords || prefs.useCustomTimes);
  // The scene follows the clock, and the server's clock is not the reader's:
  // it is picked once the page is running so the first paint matches the one
  // the browser hydrates.
  const sceneKey = now ? sceneKeyFor(timings, now) : "day";

  return (
    <div className="relative min-h-screen">
      <NatureBackdrop scene={sceneKey} />

      <div className="relative z-10 mx-auto w-full max-w-6xl px-5 pb-40 sm:px-6 lg:px-16 lg:pb-24">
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

        <div className="mt-6 space-y-6">
          <ContinueCard {...continueReading} />

          <QuickActions />

          <OfflineBanner />

          {verse ? (
            <VerseCard
              arabic={verse.text}
              translation={verse.translation}
              reference={
                prefs.language === "ar" ? verse.arabicReference || verse.reference : verse.reference
              }
            />
          ) : (
            <div className="py-14 text-center">
              <div className="mx-auto h-3 w-32 shimmer rounded-full" />
              <div className="mx-auto mt-8 h-7 w-4/5 shimmer rounded-full" />
              <div className="mx-auto mt-3 h-7 w-3/5 shimmer rounded-full" />
              <p className="mt-6 text-[10px] uppercase tracking-[0.24em] text-scene-ink/60">
                {verseLoading ? t("common.loading") : t("home.verseOfDay")}
              </p>
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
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
            className="group flex items-center justify-between gap-4 border-b border-scene-ink/20 pb-4 pt-2"
          >
            <div className="min-w-0">
              <p
                className="text-[11px] uppercase tracking-[0.26em]"
                style={{ color: "hsl(var(--gold))" }}
              >
                {hadithProgress ? t("home.continueHadith") : t("hadith.title")}
              </p>
              <p className="mt-1.5 truncate text-[15px] text-scene-ink/85">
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
            <ArrowLeft className="h-4 w-4 shrink-0 text-scene-ink/60 transition group-hover:-translate-x-0.5 group-hover:text-scene-ink" />
          </Link>

          <div className="flex flex-col items-center gap-3 pt-14">
            <MoonStar className="h-4 w-4" strokeWidth={1.5} style={{ color: "hsl(var(--gold))" }} />
            <p className="text-center font-display text-[24px] font-light leading-relaxed text-scene-ink/85">
              اقرأ بتأنٍّ. واذكر كثيرًا.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}