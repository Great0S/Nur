export const CALCULATION_METHODS = [
  { id: 3, label: "Muslim World League", labelAr: "رابطة العالم الإسلامي" },
  { id: 2, label: "Islamic Society of North America", labelAr: "الجمعية الإسلامية لأمريكا الشمالية (ISNA)" },
  { id: 13, label: "Diyanet İşleri (Turkey)", labelAr: "رئاسة الشؤون الدينية التركية" },
  { id: 4, label: "Umm al-Qura, Makkah", labelAr: "أم القرى، مكة المكرمة" },
  { id: 5, label: "Egyptian General Authority", labelAr: "الهيئة المصرية العامة للمساحة" },
  { id: 1, label: "University of Karachi", labelAr: "جامعة كراتشي" },
  { id: 8, label: "Gulf Region", labelAr: "منطقة الخليج" },
  { id: 9, label: "Kuwait", labelAr: "الكويت" },
  { id: 10, label: "Qatar", labelAr: "قطر" },
  { id: 11, label: "Singapore", labelAr: "سنغافورة (MUIS)" },
  { id: 12, label: "France (UOIF)", labelAr: "فرنسا (UOIF)" },
  { id: 15, label: "Moonsighting Committee", labelAr: "لجنة رؤية الهلال العالمية" },
  { id: 16, label: "Dubai", labelAr: "دبي" },
  { id: 17, label: "JAKIM (Malaysia)", labelAr: "جاكيم (ماليزيا)" },
  { id: 20, label: "KEMENAG (Indonesia)", labelAr: "كيميناج (إندونيسيا)" },
  { id: 21, label: "Morocco", labelAr: "المغرب" },
  { id: 23, label: "Jordan", labelAr: "الأردن" },
];

export function calculationMethodOptions(language = "ar") {
  const isAr = language === "ar";
  return CALCULATION_METHODS.map((method) => ({
    value: method.id,
    label: isAr ? method.labelAr : method.label,
  }));
}

export const PRAYER_ORDER = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];

export const ISLAMIC_EVENTS = [
  { month: 1, day: 1, name: "Islamic New Year", ar: "رأس السنة الهجرية" },
  { month: 1, day: 10, name: "Ashura", ar: "عاشوراء" },
  { month: 3, day: 12, name: "Mawlid an-Nabi", ar: "المولد النبوي" },
  { month: 7, day: 27, name: "Isra & Mi'raj", ar: "الإسراء والمعراج" },
  { month: 8, day: 15, name: "Mid-Sha'ban", ar: "ليلة النصف من شعبان" },
  { month: 9, day: 1, name: "Ramadan begins", ar: "بداية رمضان" },
  { month: 9, day: 27, name: "Laylat al-Qadr", ar: "ليلة القدر" },
  { month: 10, day: 1, name: "Eid al-Fitr", ar: "عيد الفطر" },
  { month: 12, day: 9, name: "Day of Arafah", ar: "يوم عرفة" },
  { month: 12, day: 10, name: "Eid al-Adha", ar: "عيد الأضحى" },
];

const KAABA = { lat: 21.4225, lng: 39.8262 };
const toRad = (degrees) => (degrees * Math.PI) / 180;

export function qiblaBearing(latitude, longitude) {
  const dLng = toRad(KAABA.lng - longitude);
  const y = Math.sin(dLng);
  const x = Math.cos(toRad(latitude)) * Math.tan(toRad(KAABA.lat)) - Math.sin(toRad(latitude)) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export function distanceToMakkah(latitude, longitude) {
  const R = 6371;
  const dLat = toRad(KAABA.lat - latitude);
  const dLng = toRad(KAABA.lng - longitude);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(latitude)) * Math.cos(toRad(KAABA.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(a)));
}

export function formatClock(date) {
  return date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
}

// DD-MM-YYYY in the user's local timezone, for the Aladhan API. (The server's
// UTC date is wrong for hours each night for most users.)
export function localDateStamp(date = new Date()) {
  const pad = (value) => String(value).padStart(2, "0");
  return `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}`;
}

function parseClockMinutes(raw) {
  const match = String(raw || "").slice(0, 5).match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h > 23 || m > 59) return null;
  return h * 60 + m;
}

function minutesNowInZone(now, timeZone) {
  if (timeZone) {
    try {
      const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).formatToParts(now);
      const get = (type) => Number(parts.find((p) => p.type === type)?.value || 0);
      const h = get("hour") % 24;
      const m = get("minute");
      const s = get("second");
      return h * 60 + m + s / 60;
    } catch {
      /* invalid timeZone falls back to device clock */
    }
  }
  return now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
}

export function nextPrayerFrom(timings, at = new Date(), timeZone) {
  if (!timings) return null;
  const now = at instanceof Date ? at : new Date(at);
  const minutesNow = minutesNowInZone(now, timeZone);
  let upcoming = null;
  let active = null;
  for (const name of PRAYER_ORDER) {
    const minutes = parseClockMinutes(timings[name]);
    if (minutes == null) continue;
    if (minutes <= minutesNow) active = name;
    if (!upcoming && minutes > minutesNow) upcoming = name;
  }
  if (!upcoming) upcoming = PRAYER_ORDER[0];
  const upcomingMinutes = parseClockMinutes(timings[upcoming]);
  if (upcomingMinutes == null) return null;
  let diff = upcomingMinutes - minutesNow;
  if (diff < 0) diff += 24 * 60;
  const totalSeconds = Math.max(0, Math.round(diff * 60));
  return {
    name: upcoming,
    time: String(timings[upcoming]).slice(0, 5),
    active,
    seconds: totalSeconds,
    countdown: `${String(Math.floor(totalSeconds / 3600)).padStart(2, "0")}:${String(
      Math.floor((totalSeconds % 3600) / 60)
    ).padStart(2, "0")}:${String(totalSeconds % 60).padStart(2, "0")}`,
  };
}

export function hijriParts(date = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat("en-US-u-ca-islamic-umalqura", {
      day: "numeric",
      month: "numeric",
      year: "numeric",
    }).formatToParts(date);
    const get = (type) => Number(parts.find((part) => part.type === type)?.value);
    return { day: get("day"), month: get("month"), year: get("year") };
  } catch {
    return null;
  }
}

export function formatHijri(date = new Date(), language = "en") {
  const locale = language === "ar" ? "ar-SA-u-ca-islamic-umalqura" : "en-US-u-ca-islamic-umalqura";
  try {
    return new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date);
  } catch {
    return "";
  }
}

export const HIJRI_MONTHS_AR = [
  "محرم",
  "صفر",
  "ربيع الأول",
  "ربيع الآخر",
  "جمادى الأولى",
  "جمادى الآخرة",
  "رجب",
  "شعبان",
  "رمضان",
  "شوال",
  "ذو القعدة",
  "ذو الحجة",
];

export function hijriMonthName(month, language = "en") {
  const list = language === "ar" ? HIJRI_MONTHS_AR : HIJRI_MONTHS;
  return list[(month || 1) - 1] || "";
}

export const HIJRI_MONTHS = [
  "Muharram",
  "Safar",
  "Rabi' al-Awwal",
  "Rabi' al-Thani",
  "Jumada al-Awwal",
  "Jumada al-Thani",
  "Rajab",
  "Sha'ban",
  "Ramadan",
  "Shawwal",
  "Dhu al-Qi'dah",
  "Dhu al-Hijjah",
];

export const PRAYER_LABEL_KEYS = {
  Fajr: "prayer.fajr",
  Sunrise: "prayer.sunrise",
  Dhuhr: "prayer.dhuhr",
  Asr: "prayer.asr",
  Maghrib: "prayer.maghrib",
  Isha: "prayer.isha",
};

export const ALL_PRAYER_NAMES = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"];

export function prayerLabel(name, t) {
  const key = PRAYER_LABEL_KEYS[name];
  return key && t ? t(key) : name;
}

export const DEFAULT_CUSTOM_TIMES = {
  Fajr: "05:12",
  Sunrise: "06:38",
  Dhuhr: "12:30",
  Asr: "15:42",
  Maghrib: "18:22",
  Isha: "19:44",
};

export function resolveTimings(apiTimings, prefs) {
  const custom = prefs?.useCustomTimes && prefs?.customTimes ? prefs.customTimes : null;
  if (!custom) return apiTimings || null;
  const base = apiTimings || {};
  const merged = { ...base };
  for (const name of ALL_PRAYER_NAMES) {
    if (custom[name]) merged[name] = custom[name];
  }
  return merged;
}