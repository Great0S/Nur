import { digits } from "@/lib/format";
import { reciterAudioUrl, reciterNameFor } from "@/lib/reciters";

// One queue entry per surah: the ayahs live inside it as parts, so the playlist
// reads as a list of surahs instead of a hundred rows of ayahs.
export function surahItem(surah, reciter = "ar.alafasy", quality = "128", language = "ar") {
  return {
    id: `surah-${surah.number}`,
    kind: "quran",
    title: language === "ar" ? surah.name : surah.englishName,
    subtitle: `${reciterLabel(reciter, language)} · ${digits(surah.ayahCount || surah.ayahs?.length || 0, language)} ${
      language === "ar" ? "آية" : "ayahs"
    }`,
    surahId: surah.number,
    surahName: surah.englishName,
    reciter,
    parts: (surah.ayahs || []).map((ayah) => ({
      id: `a${ayah.ayah}`,
      url: reciterAudioUrl(reciter, { globalNumber: ayah.number, surah: surah.number, ayah: ayah.ayah }, quality),
      arabic: ayah.text,
      translation: ayah.translation,
      ayah: ayah.ayah,
      globalNumber: ayah.number,
    })),
  };
}

export function rebuildSurahItem(item, reciter, quality = "128", language = "ar") {
  return {
    ...item,
    reciter,
    subtitle: `${reciterLabel(reciter, language)} · ${digits(item.parts?.length || 0, language)} ${
      language === "ar" ? "آية" : "ayahs"
    }`,
    parts: (item.parts || []).map((part) => ({
      ...part,
      url: reciterAudioUrl(
        reciter,
        { globalNumber: part.globalNumber, surah: item.surahId, ayah: part.ayah },
        quality
      ),
    })),
  };
}

export function reciterLabel(identifier = "", language = "ar") {
  const known = reciterNameFor(identifier, language);
  if (known) return known;
  return identifier
    .replace(/^ar\./, "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

const ARABIC_MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

function plainArabic(value = "") {
  return value
    .replace(ARABIC_MARKS, "")
    .replace(/[\u0671\u0623\u0625\u0622]/g, "\u0627")
    .replace(/\s+/g, " ")
    .trim();
}

// The reader prints the basmala once at the head of the surah, so it is cut from
// the verse text itself — including Al-Fatiha, whose first ayah is the basmala.
export function stripBasmala(text = "") {
  const cleaned = String(text).replace(/^\uFEFF/, "").trim();
  const words = cleaned.split(/\s+/);
  if (words.length < 4) return cleaned;
  if (plainArabic(words.slice(0, 4).join(" ")) !== "بسم الله الرحمن الرحيم") return cleaned;
  return words.slice(4).join(" ");
}

export function stripAyahMarker(text = "") {
  return text.replace(/[\u06DD\u06DE][\u0660-\u0669]+[\u06DD\u06DE]?/g, "").trim();
}

export function padNumber(value, size = 3) {
  return String(value).padStart(size, "0");
}