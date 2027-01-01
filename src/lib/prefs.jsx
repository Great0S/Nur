import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { DEFAULT_RECITER, reciterById } from "@/lib/reciters";
import { DEFAULT_VOICE_KEY } from "@/lib/tts/models";
import { migrateLegacyVoiceKey } from "@/lib/tts/voiceRegistry";
import { pruneRemovedModelGating } from "@/lib/tts/gating";

const STORAGE_KEY = "sakina.prefs";

export const DEFAULT_PREFS = {
  language: "ar",
  langDefaultApplied: true,
  reciter: "ar.alafasy",
  playerReciter: "ar.alafasy",
  translation: "ar.muyassar",
  translationDefaultApplied: true,
  tafsir: "",
  fontScale: 1,
  lineHeight: 2.1,
  translationVisible: true,
  prayerMethod: 3,
  azanEnabled: false,
  azanVoice: "azan1",
  azanReciters: {},
  quranView: "list",
  hadithView: "cards",
  playbackSpeed: 1,
  playerVolume: 1,
  continuousPlayback: true,
  ayahFadeMs: 140,
  downloadQuality: "128",
  readingBackground: "paper",
  mushafMode: "paged",
  debugMushafHitboxes: false,
  hadithVoiceURI: "",
  hadithVoiceMode: "neural",
  hadithSpeechRate: 1,
  hadithSpeechPitch: 1,
  hadithTtsEndpoint: "",
  hadithTtsVoice: "",
  ttsVoiceAr: DEFAULT_VOICE_KEY,
  ttsVoiceEn: DEFAULT_VOICE_KEY,
  ttsSpeed: 1,
  ttsBackend: "auto",
  ttsCpuThreads: null,
  ttsSupertonicSteps: 8,
  ttsRtfLimit: 20,
  ttsTinyVocaPitchShift: null,
  ttsTinyVocaPitchRange: null,
  ttsAutoFallback: true,
  ttsAutoTashkeel: true,
  ttsActiveDiacritizer: "libtashkeel", // "libtashkeel" | "mishkal" | "shakkala" | "shakkelha" | "catt" | "none"
  ttsTashkeelTaskeen: "uncertain", // "uncertain" (libtashkeel -t default) | "always" | "off"
  ttsTashkeelProb: 0.95, // 0.50 to 0.99 (libtashkeel -p default)
  ttsTashkeelPreserveUserDiacritics: true,
  ttsTashkeelMinRatio: 0.2, // minimum ratio to skip already-vocalized text
  // Mishkal
  ttsMishkalLevel: "full",
  ttsMishkalWakf: true,
  // Shakkala
  ttsShakkalaMode: "v2",
  ttsShakkalaSecondAnalysis: true,
  // Shakkelha
  ttsShakkelhaArchitecture: "bilstm",
  ttsShakkelhaContextWindow: 5,
  ttsShakkelhaCaseEnding: "predict",
  // CATT
  ttsCattVariant: "encoder-only",
  ttsCattMaxLen: 256,
  ttsCattTemperature: 1.0,
  ttsCattConfidenceCutoff: 0.9,
  tasbeehTarget: 33,
  hapticsEnabled: true,
  celebrationsEnabled: true,
  autoScrollAyah: true,
  animationsEnabled: true,
  coords: null,
  useCustomTimes: false,
  customTimes: null,
  onboarded: false,
};

const STRINGS = {
  en: {
    "nav.home": "Home",
    "nav.quran": "Quran",
    "nav.hadith": "Hadith",
    "nav.prayer": "Prayer",
    "nav.more": "More",
    "nav.settings": "Settings",
    "common.search": "Search",
    "common.saved": "Saved",
    "common.read": "Read",
    "common.listen": "Listen",
    "common.copy": "Copy",
    "common.share": "Share",
    "common.save": "Save",
    "common.note": "Note",
    "common.tafsir": "Tafsir",
    "common.translation": "Translation",
    "common.loop": "Loop",
    "common.play": "Play",
    "common.pause": "Pause",
    "common.next": "Next",
    "common.prev": "Previous",
    "common.loading": "Loading",
    "common.retry": "Try again",
    "common.empty": "Nothing here yet",
    "common.close": "Close",
    "common.reciter": "Reciter",
    "common.offline": "Offline library",
    "common.speed": "Speed",
    "common.queue": "Queue",
    "common.bookmark": "Bookmark",
    "common.remove": "Remove",
    "common.signIn": "Sign in",
    "common.signOut": "Sign out",
    "common.profile": "Profile",
    "common.language": "Language",
    "common.theme": "Theme",
    "common.greeting": "Assalamu alaikum",
    "home.title": "Find your stillness.",
    "home.prayerTimes": "Prayer times",
    "home.shareLocation": "Share your location to see the next prayer.",
    "home.setLocation": "Set location",
    "home.continueReading": "Continue reading",
    "home.continueHadith": "Continue hadith",
    "home.quickActions": "Quick actions",
    "home.offline": "Offline library",
    "home.offlineHint": "Listen to Quran and hadith without internet",
    "home.verseOfDay": "Verse of the day",
    "home.dailyVirtue": "Daily virtue",
    "home.remembrance": "Remembrance",
    "home.counter": "Counter",
    "home.nextPrayer": "Next prayer",
    "home.searchPlaceholder": "Search the Quran and hadith",
    "home.ayahOf": "Ayah {n} of {total}",
    "home.startReading": "Start reading",
    "quran.title": "The Quran",
    "quran.subtitle": "114 surahs · Arabic text with translation",
    "quran.continue": "Continue",
    "quran.surah": "Surah",
    "quran.ayahs": "Ayahs",
    "quran.meccan": "Meccan",
    "quran.medinan": "Medinan",
    "quran.settings": "Reading settings",
    "quran.showTranslation": "Show translation",
    "quran.fontSize": "Text size",
    "quran.lineSpacing": "Line spacing",
    "quran.background": "Reading background",
    "quran.prayerMethod": "Calculation method",
    "quran.playing": "Playing",
    "quran.related": "Related hadiths",
    "hadith.title": "Hadith library",
    "hadith.subtitle": "Authentic collections, Arabic and English",
    "hadith.collections": "Collections",
    "hadith.sections": "Chapters",
    "hadith.search": "Search the hadith",
    "hadith.grade": "Grade",
    "hadith.related": "Related hadiths",
    "prayer.title": "Prayer",
    "prayer.nextPrayer": "Next prayer",
    "prayer.fajr": "Fajr",
    "prayer.sunrise": "Sunrise",
    "prayer.dhuhr": "Dhuhr",
    "prayer.asr": "Asr",
    "prayer.maghrib": "Maghrib",
    "prayer.isha": "Isha",
    "prayer.method": "Calculation method",
    "prayer.azan": "Azan reminder",
    "prayer.azanHint": "Notify me while Sakina is open",
    "prayer.custom": "My own times",
    "prayer.customHint": "Use times you enter yourself instead of the calculated ones.",
    "prayer.useCustom": "Use my own times",
    "prayer.saveTimes": "Save times",
    "prayer.qibla": "Qibla direction",
    "prayer.calendar": "Hijri calendar",
    "prayer.useLocation": "Use my location",
    "prayer.manual": "Enter coordinates manually",
    "prayer.latitude": "Latitude",
    "prayer.longitude": "Longitude",
    "prayer.set": "Set",
    "prayer.updateLocation": "Update my location",
    "prayer.loadingTimes": "Fetching today's times…",
    "prayer.error": "Times could not be loaded.",
    "prayer.noLocation": "Share your location for accurate times",
    "prayer.privacy": "Coordinates stay on this device. Nothing is stored on a server.",
    "prayer.locating": "Locating…",
    "qibla.title": "Qibla",
    "qibla.distance": "Distance to Makkah",
    "qibla.enable": "Enable location",
    "qibla.hint": "Hold the device flat and turn until the arrow points up.",
    "calendar.title": "Hijri calendar",
    "calendar.events": "Islamic events ahead",
    "calendar.days": "days",
    "calendar.noEvents": "No major events in the coming months.",
    "tasbeeh.title": "Tasbeeh",
    "tasbeeh.reset": "Reset",
    "tasbeeh.streak": "Day streak",
    "tasbeeh.today": "Today",
    "tasbeeh.target": "Target",
    "tasbeeh.tap": "Tap to count",
    "search.title": "Search",
    "search.heading": "Ask, and it is found.",
    "search.placeholder": "Search the Quran or hadith",
    "search.quran": "Quran",
    "search.hadith": "Hadith",
    "search.matches": "{count} matches",
    "search.searching": "Searching the Quran…",
    "search.searchingHadith": "Searching Bukhari and Muslim…",
    "search.unavailable": "Search is unavailable right now.",
    "search.typeMore": "Type at least two letters to search the library.",
    "search.suggestions": "Suggestions",
    "search.nothing": "Nothing matched “{q}”.",
    "player.title": "Player",
    "player.nothing": "Nothing playing",
    "player.nothingHint": "Open a surah, tap any ayah and choose Listen to start a recitation.",
    "player.nowPlaying": "Now playing",
    "player.queue": "Queue",
    "player.queueEmpty": "Your queue is empty.",
    "player.addToQueue": "Add to queue",
    "player.sleepTimer": "Sleep timer",
    "player.off": "Off",
    "player.surahs": "Surahs",
    "player.hadiths": "Hadith",
    "player.play": "Play",
    "player.add": "Add",
    "player.playAll": "Play all",
    "player.playing": "playing",
    "player.minLeft": "{n} min left",
    "player.browse": "Browse the Quran",
    "player.fromAyah": "From ayah",
    "player.pickHadith": "Pick a hadith chapter",
    "settings.title": "Settings",
    "settings.account": "Account",
    "settings.reading": "Reading & recitation",
    "settings.prayer": "Prayer",
    "settings.appearance": "Appearance",
    "settings.language": "Language",
    "settings.light": "Light",
    "settings.dark": "Dark",
    "settings.amoled": "AMOLED",
    "saved.title": "Saved",
    "saved.empty": "Nothing saved yet.",
    "profile.title": "Profile",
    "profile.ayahs": "Ayahs read",
    "profile.bookmarks": "Bookmarks",
    "profile.tasbeeh": "Tasbeeh today",
    "onboarding.welcome": "Welcome to Sakina",
    "onboarding.intro": "A quiet place for the Quran, prayer and remembrance.",
    "onboarding.language": "Choose your language",
    "onboarding.theme": "Choose your theme",
    "onboarding.reciter": "Choose your reciter",
    "onboarding.location": "Enable location for prayer times",
    "onboarding.allow": "Allow location",
    "onboarding.skip": "Not now",
    "onboarding.continue": "Continue",
    "onboarding.begin": "Begin",
  },
  ar: {
    "nav.home": "الرئيسية",
    "nav.quran": "القرآن",
    "nav.hadith": "الحديث",
    "nav.prayer": "الصلاة",
    "nav.more": "المزيد",
    "nav.settings": "الإعدادات",
    "common.search": "بحث",
    "common.saved": "المحفوظات",
    "common.read": "اقرأ",
    "common.listen": "استمع",
    "common.copy": "نسخ",
    "common.share": "مشاركة",
    "common.save": "حفظ",
    "common.note": "ملاحظة",
    "common.tafsir": "التفسير",
    "common.translation": "المعنى",
    "common.loop": "كرّر الآية",
    "common.play": "تشغيل",
    "common.pause": "إيقاف مؤقت",
    "common.next": "التالي",
    "common.prev": "السابق",
    "common.loading": "لحظة…",
    "common.retry": "أعد المحاولة",
    "common.empty": "لا شيء هنا بعد",
    "common.close": "إغلاق",
    "common.reciter": "القارئ",
    "common.offline": "المكتبة دون اتصال",
    "common.speed": "السرعة",
    "common.queue": "قائمة التلاوة",
    "common.bookmark": "احفظ",
    "common.remove": "إزالة",
    "common.signIn": "تسجيل الدخول",
    "common.signOut": "تسجيل الخروج",
    "common.profile": "ملفي",
    "common.language": "اللغة",
    "common.theme": "المظهر",
    "common.greeting": "السلام عليكم",
    "home.title": "اطمئن قلبك.",
    "home.prayerTimes": "مواقيت الصلاة",
    "home.shareLocation": "حدّد موضعك، لنُخبرك بميقات الصلاة القادمة.",
    "home.setLocation": "حدّد موضعي",
    "home.continueReading": "أكمل من حيث وقفت",
    "home.continueHadith": "أكمل حديثك",
    "home.quickActions": "مداخل سريعة",
    "home.offline": "المكتبة دون إنترنت",
    "home.offlineHint": "استمع إلى القرآن والحديث بلا اتصال",
    "home.verseOfDay": "آية اليوم",
    "home.dailyVirtue": "من هدي السنة",
    "home.remembrance": "أوراد الذكر",
    "home.counter": "المسبحة",
    "home.nextPrayer": "الميقات القادم",
    "home.searchPlaceholder": "ابحث في الآي والأحاديث",
    "home.ayahOf": "الآية {n} من {total}",
    "home.startReading": "افتح المصحف",
    "quran.title": "القرآن الكريم",
    "quran.subtitle": "مئة وأربع عشرة سورة بين يديك",
    "quran.continue": "أكمل",
    "quran.surah": "سورة",
    "quran.ayahs": "آيات",
    "quran.meccan": "مكية",
    "quran.medinan": "مدنية",
    "quran.settings": "هيئة الصفحة",
    "quran.showTranslation": "أظهر المعنى",
    "quran.fontSize": "كبر الحرف",
    "quran.lineSpacing": "فسح بين السطور",
    "quran.background": "لون الورق",
    "quran.prayerMethod": "طريقة الحساب",
    "quran.playing": "تُتلى الآن",
    "quran.related": "أحاديث في الباب",
    "hadith.title": "السنة النبوية",
    "hadith.subtitle": "دواوين معتمدة بنصوصها العربية",
    "hadith.collections": "الدواوين",
    "hadith.sections": "الأبواب",
    "hadith.search": "ابحث في متن الحديث",
    "hadith.grade": "درجة الصحة",
    "hadith.related": "أحاديث في الباب",
    "prayer.title": "الصلاة",
    "prayer.nextPrayer": "الصلاة المقبلة",
    "prayer.fajr": "الفجر",
    "prayer.sunrise": "الشروق",
    "prayer.dhuhr": "الظهر",
    "prayer.asr": "العصر",
    "prayer.maghrib": "المغرب",
    "prayer.isha": "العشاء",
    "prayer.method": "طريقة الحساب",
    "prayer.azan": "نداء الأذان",
    "prayer.azanHint": "نبّهني ما دامت سكينة مفتوحة",
    "prayer.custom": "مواقيت مسجدي",
    "prayer.customHint": "إن خالفت مواقيتُ مسجدك الحسابَ الفلكي، فاكتبها كما تسمعها.",
    "prayer.useCustom": "اعتمد مواقيتي",
    "prayer.saveTimes": "احفظ المواقيت",
    "prayer.qibla": "اتجاه القبلة",
    "prayer.calendar": "التقويم الهجري",
    "prayer.useLocation": "استعن بموضعي",
    "prayer.manual": "أدخل الإحداثيات بنفسي",
    "prayer.latitude": "خط العرض",
    "prayer.longitude": "خط الطول",
    "prayer.set": "ثبّت",
    "prayer.updateLocation": "حدّث موضعي",
    "prayer.loadingTimes": "نستخرج مواقيت اليوم…",
    "prayer.error": "لم نتمكن من جلب المواقيت.",
    "prayer.noLocation": "موضعك يضبط المواقيت بدقة",
    "prayer.privacy": "موضعك لا يغادر جهازك، ولا يُحفظ عندنا.",
    "prayer.locating": "نتحرى موضعك…",
    "qibla.title": "القبلة",
    "qibla.distance": "البعد عن مكة المكرمة",
    "qibla.enable": "اسمح بالوصول إلى موقعي",
    "qibla.hint": "اجعل الجهاز في راحة يدك، وأدره حتى يستقيم السهم نحو الأعلى.",
    "calendar.title": "التقويم الهجري",
    "calendar.events": "مواسم ومناسبات قادمة",
    "calendar.days": "يومًا",
    "calendar.noEvents": "لا مناسبات كبرى في الأشهر المقبلة.",
    "tasbeeh.title": "التسبيح",
    "tasbeeh.reset": "ابدأ من جديد",
    "tasbeeh.streak": "أيام على التوالي",
    "tasbeeh.today": "اليوم",
    "tasbeeh.target": "العدد المطلوب",
    "tasbeeh.tap": "اضغط، واحتسب",
    "search.title": "بحث",
    "search.heading": "اسأل تجد.",
    "search.placeholder": "كلمة تبحث عنها في الوحي",
    "search.quran": "القرآن",
    "search.hadith": "الحديث",
    "search.matches": "{count} نتيجة",
    "search.searching": "نقلّب صفحات القرآن…",
    "search.searchingHadith": "نفتّش في الصحيحين…",
    "search.unavailable": "تعذّر البحث الآن، أعد المحاولة بعد قليل.",
    "search.typeMore": "حرفان يكفيان لنبدأ البحث.",
    "search.suggestions": "أقرب ما وجدنا",
    "search.nothing": "لم نعثر على شيء لـ «{q}».",
    "player.title": "التلاوة",
    "player.nothing": "لا تلاوة بعد",
    "player.nothingHint": "اختر سورة، واضغط آية، ثم اختر «استمع».",
    "player.nowPlaying": "تُتلى الآن",
    "player.queue": "قائمة التلاوة",
    "player.queueEmpty": "لم تُضف شيئًا بعد.",
    "player.addToQueue": "أضف إلى التلاوة",
    "player.sleepTimer": "مؤقت النوم",
    "player.off": "مغلق",
    "player.surahs": "السور",
    "player.hadiths": "الأحاديث",
    "player.play": "تشغيل",
    "player.add": "إضافة",
    "player.playAll": "اتلُها كاملة",
    "player.playing": "تُتلى",
    "player.minLeft": "بقي {n} دقيقة",
    "player.browse": "افتح المصحف",
    "player.fromAyah": "من الآية",
    "player.pickHadith": "اختر بابًا من السنة",
    "settings.title": "الإعدادات",
    "settings.account": "حسابي",
    "settings.reading": "القراءة والتلاوة",
    "settings.prayer": "الصلاة",
    "settings.appearance": "المظهر",
    "settings.language": "اللغة",
    "settings.light": "نهاري",
    "settings.dark": "ليلي",
    "settings.amoled": "أسود خالص",
    "saved.title": "المحفوظات",
    "saved.empty": "لم تحفظ شيئًا بعد.",
    "profile.title": "ملفي",
    "profile.ayahs": "آيات قرأتها",
    "profile.bookmarks": "محفوظاتي",
    "profile.tasbeeh": "تسبيح اليوم",
    "onboarding.welcome": "أهلًا بك في سكينة",
    "onboarding.intro": "رفيق هادئ للقرآن والمواقيت والذكر.",
    "onboarding.language": "بأي لسان تقرأ؟",
    "onboarding.theme": "كيف تحب أن تكون الصفحة؟",
    "onboarding.reciter": "من تُحب أن يتلو عليك؟",
    "onboarding.location": "اسمح بالموقع لضبط المواقيت",
    "onboarding.allow": "اسمح بالموقع",
    "onboarding.skip": "ليس الآن",
    "onboarding.continue": "متابعة",
    "onboarding.begin": "افتح سكينة",
  },
};

const PrefsContext = createContext(null);

export function PrefsProvider({ children }) {
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const stored = JSON.parse(raw);
        const merged = { ...DEFAULT_PREFS, ...stored };
        // Arabic is the default only when no language has been chosen yet.
        if (!stored.language) {
          merged.language = "ar";
        }
        merged.langDefaultApplied = true;
        // The player keeps its own reciter list, seeded from the reader's choice.
        if (!stored.playerReciter) merged.playerReciter = merged.reciter;
        // A reciter that is no longer offered would leave the picker blank and
        // the player silent, so fall back to the default one.
        if (!reciterById(merged.reciter)) merged.reciter = DEFAULT_RECITER;
        if (!reciterById(merged.playerReciter)) merged.playerReciter = DEFAULT_RECITER;
        if (
          !stored.translationDefaultApplied &&
          (!stored.translation || stored.translation === "en.sahih")
        ) {
          merged.translation = "ar.muyassar";
          merged.translationDefaultApplied = true;
        }
        // Automatically migrate removed legacy TTS model IDs (SILMA, 3arab, A3S) to Supertonic 3 INT8 M1.
        merged.ttsVoiceAr = migrateLegacyVoiceKey(merged.ttsVoiceAr);
        merged.ttsVoiceEn = migrateLegacyVoiceKey(merged.ttsVoiceEn);
        delete merged.ttsNfeSteps;
        setPrefs(merged);
      }
      pruneRemovedModelGating();
    } catch {
      /* storage unavailable */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      /* storage unavailable */
    }
    const root = document.documentElement;
    root.lang = prefs.language;
    root.dir = prefs.language === "ar" ? "rtl" : "ltr";
    root.setAttribute("data-motion", prefs.animationsEnabled === false ? "off" : "on");
  }, [prefs, ready]);

  const update = useCallback((patch) => {
    setPrefs((current) => ({ ...current, ...patch }));
  }, []);

  const t = useCallback(
    (key, vars) => {
      const template = STRINGS[prefs.language]?.[key] || STRINGS.en[key] || key;
      if (!vars) return template;
      return Object.entries(vars).reduce(
        (text, [name, value]) => text.replaceAll(`{${name}}`, String(value)),
        template
      );
    },
    [prefs.language]
  );

  const value = useMemo(
    () => ({ prefs, update, t, ready, dir: prefs.language === "ar" ? "rtl" : "ltr" }),
    [prefs, update, t, ready]
  );

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePrefs() {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error("usePrefs must be used inside PrefsProvider");
  return ctx;
}