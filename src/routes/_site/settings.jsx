import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, Check, Database, Download, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { getStorageSummary } from "@/lib/account";
import { usePrefs } from "@/lib/prefs";
import { useTheme } from "@/lib/theme";
import { useAsync } from "@/lib/useAsync";
import { cacheClearAsync, cacheSetAsync, cacheSizeAsync, cachedRead } from "@/lib/offlineCache";
import { downloadAllMushafPages, getCachedMushafPageCount } from "@/lib/mushafLoader";
import { MUSHAF_TOTAL_PAGES } from "@/lib/mushafModel";
import { getSurahReader, listEditions } from "@/lib/server-fns";
import { calculationMethodOptions } from "@/lib/prayer";
import { azanVoiceOptions } from "@/lib/azan";
import { editionLabel } from "@/lib/labels";
import { formatBytes } from "@/lib/storageSchema";
import { digits } from "@/lib/format";
import { cn } from "@/lib/utils";
import SelectSheet from "@/components/ui/SelectSheet";
import ReciterSelectSheet from "@/components/quran/ReciterSelectSheet";
import RecitationSection from "@/components/settings/RecitationSection";
import HadithVoiceSection from "@/components/settings/HadithVoiceSection";
import { CornerFiligree, DiamondDivider } from "@/components/ui/IslamicPatterns";

export const Route = createFileRoute("/_site/settings")({
  head: () => ({ meta: [{ title: "Settings — Sakina by Nurway" }] }),
  component: SettingsPage,
});

const THEMES = [
  { id: "light", ar: "ورقي فاتح", en: "Warm Paper" },
  { id: "dark", ar: "مخطوطة داكنة", en: "Manuscript Dark" },
  { id: "amoled", ar: "أسود خالص", en: "AMOLED" },
];

const BACKGROUNDS = [
  { id: "paper", ar: "ورقي", en: "Paper" },
  { id: "plain", ar: "بسيط", en: "Plain" },
  { id: "sepia", ar: "بني دافئ", en: "Sepia" },
];

function Section({ id, title, subtitle, children }) {
  return (
    <section id={id} className="scroll-mt-24 border-b border-border/70 pb-8">
      <h2 className="font-display text-[21px] font-normal text-foreground">{title}</h2>
      {subtitle ? (
        <p className="mt-1 text-[12.5px] text-muted-foreground">{subtitle}</p>
      ) : null}
      <div className="mt-5 space-y-5">{children}</div>
    </section>
  );
}

function Field({ label, hint, children }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[13.5px] font-medium text-foreground">{label}</p>
        {hint ? (
          <span className="text-[11.5px] tabular-nums text-muted-foreground">{hint}</span>
        ) : null}
      </div>
      <div className="mt-2">{children}</div>
    </div>
  );
}

function SettingsPage() {
  const { prefs, update, t } = usePrefs();
  const isAr = prefs.language !== "en";
  const { mode, setMode } = useTheme();
  const [storage, setStorage] = useState(0);
  const [summary, setSummary] = useState(null);
  const [mushafCached, setMushafCached] = useState(0);
  const [download, setDownload] = useState({ running: false, done: 0 });
  const [mushafDl, setMushafDl] = useState({ running: false, done: 0, total: MUSHAF_TOTAL_PAGES });
  const mushafAbortRef = useRef(null);

  const refreshStorage = () => {
    cacheSizeAsync().then(setStorage).catch(() => {});
    getStorageSummary().then(setSummary).catch(() => {});
    getCachedMushafPageCount().then(setMushafCached).catch(() => {});
  };

  useEffect(() => {
    refreshStorage();
    return () => mushafAbortRef.current?.abort();
  }, []);

  const { data: translations } = useAsync(
    () =>
      cachedRead("translations", () =>
        listEditions({ data: { type: "translation", language: "en" } })
      ),
    [],
    { initial: [] }
  );
  const { data: arabicTranslations } = useAsync(
    () =>
      cachedRead("translations-ar", () =>
        listEditions({ data: { type: "translation", language: "ar" } })
      ),
    [],
    { initial: [] }
  );
  const { data: tafsirs } = useAsync(
    () => cachedRead("tafsir-editions", () => listEditions({ data: { type: "tafsir" } })),
    [],
    { initial: [] }
  );
  const translationOptions = [...(arabicTranslations || []), ...(translations || [])];

  const downloadQuran = async () => {
    setDownload({ running: true, done: 0 });
    let quotaHit = false;
    let failed = 0;
    for (let surah = 1; surah <= 114; surah += 1) {
      try {
        const data = await getSurahReader({
          data: { surahId: surah, translation: prefs.translation },
        });
        const stored = await cacheSetAsync(`surah.${surah}.${prefs.translation}.none`, data);
        if (stored === false) {
          quotaHit = true;
          break;
        }
      } catch {
        failed += 1;
      }
      setDownload({ running: true, done: surah });
    }
    setDownload({ running: false, done: 0 });
    refreshStorage();
    if (quotaHit) {
      toast.error(
        isAr
          ? "مساحة الجهاز ممتلئة — لم تُحفظ بعض السور"
          : "Device storage is full — some surahs were not saved."
      );
    } else if (failed === 114) {
      toast.error(
        isAr
          ? "تعذّر حفظ القرآن. تحقّق من الاتصال."
          : "Could not save Quran text. Check your connection."
      );
    } else if (failed > 0) {
      toast.error(
        isAr
          ? `حُفظت ${114 - failed} سورة وتعذّر حفظ ${failed} سورة`
          : `Saved ${114 - failed} surahs; ${failed} failed.`
      );
    } else {
      toast.success(isAr ? "حُفظ القرآن للقراءة دون اتصال" : "Quran saved for offline reading.");
    }
  };

  const downloadMushaf = async () => {
    if (mushafDl.running) {
      mushafAbortRef.current?.abort();
      return;
    }
    const controller = new AbortController();
    mushafAbortRef.current = controller;
    setMushafDl({ running: true, done: mushafCached, total: MUSHAF_TOTAL_PAGES });
    const result = await downloadAllMushafPages({
      signal: controller.signal,
      onProgress: ({ done, total }) => setMushafDl({ running: true, done, total }),
    });
    mushafAbortRef.current = null;
    setMushafDl({ running: false, done: 0, total: MUSHAF_TOTAL_PAGES });
    refreshStorage();
    if (result.aborted) {
      toast(isAr ? "توقّف تنزيل المصحف مؤقتًا" : "Mushaf download paused.");
    } else if (result.failed > 0) {
      toast.error(
        isAr
          ? `تعذّر تنزيل ${result.failed} صفحة من المصحف`
          : `${result.failed} Mushaf pages could not be downloaded.`
      );
    } else {
      toast.success(
        isAr
          ? "حُفظت صفحات المصحف الـ 604 كاملة دون اتصال"
          : "All 604 Madinah Mushaf pages saved offline."
      );
    }
  };

  const navItems = [
    { id: "appearance", label: t("settings.appearance") },
    { id: "reading", label: t("settings.reading") },
    { id: "recitation", label: isAr ? "التلاوة المتصلة" : "Recitation" },
    { id: "hadith-voice", label: isAr ? "صوت الراوي" : "Narrator's Voice" },
    { id: "playback", label: isAr ? "المشغّل والتفاعل" : "Playback" },
    { id: "prayer", label: t("settings.prayer") },
    { id: "offline", label: t("common.offline") },
    { id: "data", label: isAr ? "البيانات المحلية" : "Local data" },
    { id: "attribution", label: isAr ? "المصادر والخطوط" : "Attribution" },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-32 pt-6 sm:px-6 lg:px-10 lg:pb-20">
      <header className="border-b border-border/70 pb-5">
        <p className="text-[12.5px] font-medium text-gold-ink">{t("settings.title")}</p>
        <h1 className="mt-1.5 font-display text-[32px] font-normal leading-tight text-foreground sm:text-[38px]">
          {isAr ? "اضبط مساحة قراءتك." : "Tune your reading sanctuary."}
        </h1>
      </header>

      <div className="mt-8 grid gap-10 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-12">
        {/* Sticky desktop section index */}
        <nav
          aria-label={isAr ? "أقسام الإعدادات" : "Settings sections"}
          className="hidden lg:block"
        >
          <ul className="sticky top-8 space-y-1 border-s border-border/70 ps-4">
            {navItems.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className="block py-1.5 text-[13px] text-muted-foreground transition hover:text-foreground"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 space-y-8">
          <Section
            id="appearance"
            title={t("settings.appearance")}
            subtitle={
              isAr
                ? "اختر سطح الورق أو المخطوطة الداكنة وشاهد معاينة حية للخطوط الثلاثة."
                : "Choose warm paper or deep manuscript dark and preview all three Arabic type tiers live."
            }
          >
            {/* Live 3-tier Arabic Typography Specimen */}
            <div className="folio-plate relative overflow-hidden px-5 py-6 sm:px-7">
              <CornerFiligree className="absolute start-2.5 top-2.5 h-5 w-5 opacity-70" />
              <CornerFiligree className="absolute end-2.5 top-2.5 h-5 w-5 -scale-x-100 opacity-70" />

              <p className="text-[11.5px] font-medium text-gold-ink">
                {isAr ? "معاينة حية للخطوط الثلاثة" : "Live 3-tier Arabic typography specimen"}
              </p>

              {/* Tier 1: KFGQPC Uthmanic Hafs Quranic Script */}
              <div className="mt-4">
                <p
                  dir="rtl"
                  className="font-quran text-foreground"
                  style={{
                    fontSize: `${Math.round(28 * prefs.fontScale)}px`,
                    lineHeight: prefs.lineHeight,
                  }}
                >
                  بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ ﴿١﴾ ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ
                </p>
                <p className="mt-1 text-[11.5px] text-muted-foreground">
                  {isAr
                    ? "المستوى الأول · خط المصحف العثماني (مجمع الملك فهد — حفص)"
                    : "Tier 1 · KFGQPC Uthmanic Script HAFS (Quranic script)"}
                </p>
              </div>

              <DiamondDivider className="my-4" />

              {/* Tier 2: Amiri Prose */}
              <div>
                <p dir="rtl" className="font-arabic text-[18px] leading-[1.9] text-foreground/90">
                  إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى.
                </p>
                <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                  {isAr
                    ? "المستوى الثاني · أميري (العناوين والحديث والتفسير)"
                    : "Tier 2 · Amiri (headings, Hadith, and tafsir prose)"}
                </p>
              </div>

              {/* Tier 3: IBM Plex Sans Arabic UI */}
              <div className="mt-4 border-t border-border/60 pt-3">
                <p className="text-[13.5px] text-muted-foreground">
                  {isAr
                    ? "المستوى الثالث · IBM Plex Sans Arabic (الواجهة والأرقام الدقيقة)"
                    : "Tier 3 · IBM Plex Sans Arabic / Plus Jakarta Sans (UI & tabular metrics)"}
                </p>
              </div>
            </div>

            <Field label={t("common.theme")}>
              <div className="grid grid-cols-3 gap-2.5">
                {THEMES.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    aria-pressed={mode === theme.id}
                    onClick={() => setMode(theme.id)}
                    className={cn(
                      "min-h-11 rounded-lg border px-2 py-2 text-[12.5px] transition",
                      mode === theme.id
                        ? "border-gold/60 bg-gold-soft/35 font-medium text-foreground"
                        : "border-border/70 text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {isAr ? theme.ar : theme.en}
                  </button>
                ))}
              </div>
            </Field>

            <Field label={t("settings.language")}>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { id: "ar", label: "العربية" },
                  { id: "en", label: "English" },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={prefs.language === item.id}
                    onClick={() => update({ language: item.id })}
                    className={cn(
                      "min-h-11 rounded-lg border py-2 text-[13px] transition",
                      prefs.language === item.id
                        ? "border-gold/60 bg-gold-soft/35 font-medium text-foreground"
                        : "border-border/70 text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </Field>

            <div className="grid gap-6 sm:grid-cols-2">
              <Field label={t("quran.fontSize")} hint={`${Math.round(prefs.fontScale * 100)}%`}>
                <input
                  type="range"
                  min="0.8"
                  max="1.8"
                  step="0.05"
                  value={prefs.fontScale}
                  onChange={(event) => update({ fontScale: Number(event.target.value) })}
                  className="h-1 w-full cursor-pointer appearance-none rounded-full bg-border accent-[hsl(var(--primary))]"
                />
              </Field>

              <Field label={t("quran.lineSpacing")} hint={String(prefs.lineHeight)}>
                <input
                  type="range"
                  min="1.6"
                  max="3"
                  step="0.05"
                  value={prefs.lineHeight}
                  onChange={(event) => update({ lineHeight: Number(event.target.value) })}
                  className="h-1 w-full cursor-pointer appearance-none rounded-full bg-border accent-[hsl(var(--primary))]"
                />
              </Field>
            </div>

            <Field label={t("quran.background")}>
              <div className="grid grid-cols-3 gap-2.5">
                {BACKGROUNDS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={prefs.readingBackground === item.id}
                    onClick={() => update({ readingBackground: item.id })}
                    className={cn(
                      "min-h-11 rounded-lg border py-2 text-[12.5px] transition",
                      prefs.readingBackground === item.id
                        ? "border-gold/60 bg-gold-soft/35 font-medium text-foreground"
                        : "border-border/70 text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {isAr ? item.ar : item.en}
                  </button>
                ))}
              </div>
            </Field>
          </Section>

          <Section id="reading" title={t("settings.reading")}>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label={t("common.translation")}>
                <SelectSheet
                  value={prefs.translation}
                  onChange={(next) => update({ translation: next })}
                  title={t("common.translation")}
                  searchable
                  options={
                    translationOptions.length
                      ? translationOptions.map((item) => ({
                          value: item.id,
                          label: editionLabel(item.id, item.name || item.englishName, prefs.language),
                        }))
                      : [
                          {
                            value: prefs.translation,
                            label: editionLabel(prefs.translation, prefs.translation, prefs.language),
                          },
                        ]
                  }
                />
              </Field>

              <Field label={t("common.tafsir")}>
                <SelectSheet
                  value={prefs.tafsir}
                  onChange={(next) => update({ tafsir: next })}
                  title={t("common.tafsir")}
                  searchable
                  options={[
                    { value: "", label: isAr ? "بدون" : "None" },
                    ...(tafsirs || []).map((item) => ({
                      value: item.id,
                      label: editionLabel(item.id, item.name || item.englishName, prefs.language),
                    })),
                  ]}
                />
              </Field>

              <Field label={t("common.reciter")}>
                <ReciterSelectSheet
                  value={prefs.reciter}
                  onChange={(next) => update({ reciter: next })}
                  title={t("common.reciter")}
                />
              </Field>

              <Field
                label={isAr ? "قارئ المشغّل" : "Player reciter"}
                hint={isAr ? "لقائمة التلاوة" : "Queue playback"}
              >
                <ReciterSelectSheet
                  value={prefs.playerReciter || prefs.reciter}
                  onChange={(next) => update({ playerReciter: next })}
                  title={isAr ? "قارئ المشغّل" : "Player reciter"}
                />
              </Field>
            </div>

            <Field label={isAr ? "جودة الصوت" : "Audio quality"}>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { id: "128", ar: "عالية (128 kbps)", en: "High (128 kbps)" },
                  { id: "64", ar: "توفير البيانات (64 kbps)", en: "Data saver (64 kbps)" },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={prefs.downloadQuality === item.id}
                    onClick={() => update({ downloadQuality: item.id })}
                    className={cn(
                      "min-h-11 rounded-lg border px-2 py-2 text-[12.5px] transition",
                      prefs.downloadQuality === item.id
                        ? "border-gold/60 bg-gold-soft/35 font-medium text-foreground"
                        : "border-border/70 text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {isAr ? item.ar : item.en}
                  </button>
                ))}
              </div>
            </Field>
          </Section>

          <RecitationSection />
          <HadithVoiceSection />

          <Section id="playback" title={isAr ? "المشغّل والتفاعل" : "Player & interaction"}>
            <Field
              label={isAr ? "سرعة التشغيل الافتراضية" : "Default playback speed"}
              hint={`${prefs.playbackSpeed}×`}
            >
              <input
                type="range"
                min="0.5"
                max="2"
                step="0.05"
                value={prefs.playbackSpeed}
                onChange={(event) => update({ playbackSpeed: Number(event.target.value) })}
                aria-label={isAr ? "سرعة التشغيل الافتراضية" : "Default playback speed"}
                className="h-1 w-full cursor-pointer appearance-none rounded-full bg-border accent-[hsl(var(--primary))]"
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              {[
                { key: "animationsEnabled", ar: "الحركات الانتقالية", en: "Interface animations" },
                { key: "hapticsEnabled", ar: "الاستجابة بالاهتزاز", en: "Haptic feedback" },
              ].map((setting) => (
                <Field key={setting.key} label={isAr ? setting.ar : setting.en}>
                  <button
                    type="button"
                    aria-pressed={Boolean(prefs[setting.key])}
                    onClick={() => update({ [setting.key]: !prefs[setting.key] })}
                    className={cn(
                      "flex min-h-11 w-full items-center justify-between rounded-lg border px-3.5 text-[13px] transition",
                      prefs[setting.key]
                        ? "border-gold/60 bg-gold-soft/35 text-foreground"
                        : "border-border/70 text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {prefs[setting.key] ? (isAr ? "مفعّل" : "On") : isAr ? "متوقف" : "Off"}
                    {prefs[setting.key] ? <Check className="h-4 w-4 text-gold-ink" /> : null}
                  </button>
                </Field>
              ))}
            </div>
          </Section>

          <Section id="prayer" title={t("settings.prayer")}>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label={t("prayer.method")}>
                <SelectSheet
                  value={prefs.prayerMethod}
                  onChange={(next) => update({ prayerMethod: Number(next) })}
                  title={t("prayer.method")}
                  searchable
                  options={calculationMethodOptions(prefs.language)}
                />
              </Field>

              <Field label={isAr ? "صوت الأذان" : "Azan voice"}>
                <SelectSheet
                  value={prefs.azanVoice}
                  onChange={(next) => update({ azanVoice: next })}
                  title={isAr ? "صوت الأذان" : "Azan voice"}
                  options={azanVoiceOptions(prefs.language)}
                />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("prayer.custom")}>
                <button
                  type="button"
                  aria-pressed={prefs.useCustomTimes}
                  onClick={() => update({ useCustomTimes: !prefs.useCustomTimes })}
                  className={cn(
                    "flex min-h-11 w-full items-center justify-between rounded-lg border px-3.5 text-[13px] transition",
                    prefs.useCustomTimes
                      ? "border-gold/60 bg-gold-soft/35 text-foreground"
                      : "border-border/70 text-muted-foreground hover:text-foreground"
                  )}
                >
                  {prefs.useCustomTimes ? (isAr ? "مفعّل" : "On") : isAr ? "متوقف" : "Off"}
                  {prefs.useCustomTimes ? <Check className="h-4 w-4 text-gold-ink" /> : null}
                </button>
              </Field>

              <Field label={t("prayer.azan")}>
                <button
                  type="button"
                  aria-pressed={prefs.azanEnabled}
                  onClick={() => {
                    const nextValue = !prefs.azanEnabled;
                    update({ azanEnabled: nextValue });
                    if (nextValue && typeof Notification !== "undefined") {
                      Notification.requestPermission();
                    }
                  }}
                  className={cn(
                    "flex min-h-11 w-full items-center justify-between rounded-lg border px-3.5 text-[13px] transition",
                    prefs.azanEnabled
                      ? "border-gold/60 bg-gold-soft/35 text-foreground"
                      : "border-border/70 text-muted-foreground hover:text-foreground"
                  )}
                >
                  {prefs.azanEnabled ? (isAr ? "مفعّل" : "On") : isAr ? "متوقف" : "Off"}
                  {prefs.azanEnabled ? <Check className="h-4 w-4 text-gold-ink" /> : null}
                </button>
              </Field>
            </div>
          </Section>

          <Section id="offline" title={t("common.offline")}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[13.5px] font-medium text-foreground">
                  {isAr ? "المحفوظ على هذا الجهاز" : "Cached text & metadata"}
                </p>
                <p className="mt-0.5 text-[12px] tabular-nums text-muted-foreground">
                  {formatBytes(storage, prefs.language)} ·{" "}
                  {isAr
                    ? `${digits(mushafCached, prefs.language)} من ${digits(MUSHAF_TOTAL_PAGES, prefs.language)} صفحة مصحف`
                    : `${mushafCached} / ${MUSHAF_TOTAL_PAGES} Mushaf pages`}
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await cacheClearAsync();
                  refreshStorage();
                  toast.success(isAr ? "تم مسح المكتبة المخزنة" : "Offline text cache cleared.");
                }}
                className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-full border border-border/80 px-4 text-[12px] text-muted-foreground transition hover:text-foreground"
              >
                <Trash2 className="h-3.5 w-3.5" /> {isAr ? "مسح الذاكرة" : "Clear cache"}
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={downloadQuran}
                disabled={download.running}
                className="flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-primary px-4 text-[13px] font-medium text-primary-foreground transition hover:bg-primary/90 disabled:opacity-70"
              >
                {download.running ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {isAr
                      ? `${digits(download.done, prefs.language)} / ${digits(114, prefs.language)}`
                      : `Saving ${download.done} / 114`}
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" />
                    {isAr ? "نزّل نص القرآن" : "Download Quran text"}
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={downloadMushaf}
                className="flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-gold/55 bg-gold-soft/30 px-4 text-[13px] font-medium text-foreground transition hover:bg-gold-soft/55"
              >
                {mushafDl.running ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {isAr
                      ? `${digits(mushafDl.done, prefs.language)} / ${digits(mushafDl.total, prefs.language)} (إيقاف)`
                      : `${mushafDl.done} / ${mushafDl.total} (Stop)`}
                  </>
                ) : (
                  <>
                    <BookOpen className="h-4 w-4 text-gold-ink" />
                    {isAr ? "نزّل المصحف (604 صفحة)" : "Download 604-page Mushaf"}
                  </>
                )}
              </button>
            </div>

            <Link
              to="/offline"
              className="inline-flex min-h-10 items-center gap-2 text-[13px] font-medium text-primary underline-offset-4 hover:underline"
            >
              <Download className="h-4 w-4" />
              {isAr ? "افتح مكتبة التلاوة دون اتصال" : "Open offline audio library"}
            </Link>
          </Section>

          <Section id="data" title={isAr ? "البيانات المحلية والنسخ الاحتياطي" : "Local data & backup"}>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Database className="h-5 w-5 text-primary" strokeWidth={1.6} />
                <div>
                  <p className="text-[13.5px] font-medium text-foreground">
                    {isAr ? "حفظ فوري على هذا الجهاز" : "Instant on-device storage"}
                  </p>
                  <p className="text-[12px] text-muted-foreground">
                    {isAr
                      ? `${digits(summary?.recordsCount || 0, prefs.language)} سجل محفوظ بدون حساب أو سحابة`
                      : `${summary?.recordsCount || 0} saved records · no sign-in required`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <Link
                  to="/profile"
                  className="inline-flex min-h-10 items-center whitespace-nowrap rounded-full bg-primary px-4 text-[12.5px] font-medium text-primary-foreground"
                >
                  {isAr ? "إدارة والنسخ الاحتياطي" : "Backup & manage"}
                </Link>
                <Link
                  to="/saved"
                  className="inline-flex min-h-10 items-center whitespace-nowrap rounded-full border border-border/80 px-4 text-[12.5px] text-foreground"
                >
                  {t("common.saved")}
                </Link>
              </div>
            </div>
          </Section>

          {/* Explicit Attribution including KFGQPC / Uthman Taha */}
          <footer id="attribution" className="scroll-mt-24 pt-1">
            <h2 className="font-display text-[19px] font-normal text-foreground">
              {isAr ? "المصادر والخطوط" : "Sources & typeface attribution"}
            </h2>
            <p className="mt-2.5 text-[12.5px] leading-[1.8] text-muted-foreground">
              {isAr
                ? "سكينة من Nurway — خالية من الإعلانات وتعمل بدون ذكاء اصطناعي توليدي. خط المصحف العثماني (رواية حفص عن عاصم، الإصدار 18) غير معدّل ومنسوب إلى مجمع الملك فهد لطباعة المصحف الشريف والخطاط الشيخ عثمان طه. خط أميري وIBM Plex Sans Arabic للعرض والواجهة. تخطيط مصحف المدينة (604 صفحة) من madinah-mushaf-json المبني على zonetecde/mushaf-layout وrisan/quran-json (ترخيص CC-BY-SA-4.0). النصوص والترجمات من Al Quran Cloud، والتلاوات من Quran Foundation وEveryAyah وMP3Quran API v4 مع احتياط Al Quran Cloud عند التعذّر، والأحاديث من hadith-api، ومواقيت الصلاة عبر AlAdhan."
                : "Sakina by Nurway — ad-free and intentionally AI-free. The unmodified Quranic typeface (KFGQPC Uthmanic Script HAFS, v18) is credited to the King Fahd Glorious Quran Printing Complex and calligrapher Uthman Taha. Amiri and IBM Plex Sans Arabic power prose and interface typography. 604-page Madinah Mushaf layout from madinah-mushaf-json, derived from zonetecde/mushaf-layout and risan/quran-json (CC-BY-SA-4.0). Quran text, translations, and tafsir via Al Quran Cloud; recitations via Quran Foundation, EveryAyah, and MP3Quran API v4 (with Al Quran Cloud fallback); Hadith via hadith-api; and prayer times via AlAdhan."}
            </p>
          </footer>
        </div>
      </div>
    </div>
  );
}