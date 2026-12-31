import { digits } from "@/lib/format";
import {
  AUDIO_PROVIDERS,
  DEFAULT_RECITER,
  reciterAudioUrl,
  reciterNameFor,
  registerCatalogEntries,
  resolveReciter,
} from "@/lib/reciters";
import {
  findTimingForAyah,
  parseMp3QuranAyahTimings,
  parseMp3QuranWordTimings,
  parseQfChapterSegments,
} from "@/lib/audioTimings";
import { cachedRead } from "@/lib/offlineCache";
import { getMp3QuranSurahAudio, getQfChapterAudio } from "@/lib/server-fns";

export function reciterLabel(identifier = "", language = "ar") {
  const known = reciterNameFor(identifier, language);
  if (known) return known;
  return identifier
    .replace(/^ar\./, "")
    .replace(/^mp3q:/, "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

// One queue entry per surah: the ayahs live inside it as parts, so the playlist
// reads as a list of surahs instead of a hundred rows of ayahs.
export function surahItem(surah, reciter = DEFAULT_RECITER, quality = "128", language = "ar") {
  const entry = resolveReciter(reciter);
  const resolvedId = entry?.id || reciter || DEFAULT_RECITER;
  const isChapterStream = entry?.audio?.mode === "chapter-stream";
  const chapterUrl = isChapterStream
    ? reciterAudioUrl(resolvedId, { surah: surah.number, ayah: 1 }, quality)
    : "";

  return {
    id: `surah-${surah.number}`,
    kind: "quran",
    title: language === "ar" ? surah.name : surah.englishName,
    subtitle: `${reciterLabel(resolvedId, language)} · ${digits(surah.ayahCount || surah.ayahs?.length || 0, language)} ${
      language === "ar" ? "آية" : "ayahs"
    }`,
    surahId: surah.number,
    surahName: surah.englishName,
    reciter: resolvedId,
    audioMode: isChapterStream ? "chapter-stream" : "per-ayah",
    provider: entry?.provider || AUDIO_PROVIDERS.EVERYAYAH,
    riwayah: entry?.riwayah || "hafs-an-asim",
    riwayahLabel: entry?.riwayahLabel || { ar: "حفص عن عاصم", en: "Hafs 'an Asim" },
    ayahSystem: entry?.ayahSystem || "hafs-6236",
    attribution: entry?.attribution || "Quran Foundation · EveryAyah",
    offlineEligible: entry?.offlineEligible !== false,
    chapterUrl,
    ayahTimings: [],
    wordTimings: [],
    parts: (surah.ayahs || []).map((ayah) => ({
      id: `a${ayah.ayah}`,
      url: isChapterStream
        ? chapterUrl
        : reciterAudioUrl(
            resolvedId,
            { globalNumber: ayah.number, surah: surah.number, ayah: ayah.ayah },
            quality
          ),
      arabic: ayah.text,
      translation: ayah.translation,
      ayah: ayah.ayah,
      globalNumber: ayah.number,
      reciter: resolvedId,
    })),
  };
}

export function surahStreamItem(surah, entry, streamPayload, language = "ar") {
  const resolvedId = entry?.id || DEFAULT_RECITER;
  const ayahTimings = streamPayload?.ayahTimings || [];
  const wordTimings = streamPayload?.wordTimings || [];
  const audioUrl = streamPayload?.audioUrl || "";

  return {
    id: `surah-${surah.number}`,
    kind: "quran",
    title: language === "ar" ? surah.name : surah.englishName,
    subtitle: `${reciterLabel(resolvedId, language)} · ${digits(surah.ayahCount || surah.ayahs?.length || 0, language)} ${
      language === "ar" ? "آية" : "ayahs"
    }`,
    surahId: surah.number,
    surahName: surah.englishName,
    reciter: resolvedId,
    audioMode: "chapter-stream",
    provider: entry?.provider || AUDIO_PROVIDERS.MP3QURAN,
    riwayah: entry?.riwayah || "hafs-an-asim",
    riwayahLabel: entry?.riwayahLabel || { ar: "حفص عن عاصم", en: "Hafs 'an Asim" },
    ayahSystem: entry?.ayahSystem || "hafs-6236",
    attribution: entry?.attribution || "MP3Quran API v4",
    offlineEligible: false,
    chapterUrl: audioUrl,
    durationMs: Number(streamPayload?.durationMs) || 0,
    ayahTimings,
    wordTimings,
    parts: (surah.ayahs || []).map((ayah) => {
      const bounds = findTimingForAyah(ayahTimings, ayah.ayah);
      return {
        id: `a${ayah.ayah}`,
        url: audioUrl,
        arabic: ayah.text,
        translation: ayah.translation,
        ayah: ayah.ayah,
        globalNumber: ayah.number,
        reciter: resolvedId,
        startMs: bounds ? bounds.startMs : null,
        endMs: bounds ? bounds.endMs : null,
      };
    }),
  };
}

export async function resolveSurahAudioItem(
  surah,
  reciter = DEFAULT_RECITER,
  quality = "128",
  language = "ar"
) {
  if (!surah) return null;
  const entry = resolveReciter(reciter);

  if (entry?.provider === AUDIO_PROVIDERS.MP3QURAN && entry.audio?.mp3qCode) {
    const [reciterCode, recitationSlug = "r1"] = String(entry.audio.mp3qCode).split("/");
    if (reciterCode && /^[a-z0-9-]+$/.test(reciterCode) && /^r\d+$/.test(recitationSlug)) {
      try {
        const payload = await cachedRead(
          `mp3q.surah.${reciterCode}.${recitationSlug}.${surah.number}`,
          () =>
            getMp3QuranSurahAudio({
              data: {
                reciterCode,
                recitationSlug,
                surahId: Number(surah.number),
                includeTimings: true,
              },
            })
        );
        if (payload?.audioUrl) {
          const ayahTimings = parseMp3QuranAyahTimings(payload.rawAyahTimings);
          const wordTimings = parseMp3QuranWordTimings(payload.rawWordTimings);
          return surahStreamItem(
            surah,
            entry,
            {
              audioUrl: payload.audioUrl,
              durationMs: payload.durationMs,
              ayahTimings,
              wordTimings,
            },
            language
          );
        }
      } catch {
        // Fallback cleanly to the base audio URL if timing/metadata call fails.
        const fallbackChapterUrl = reciterAudioUrl(entry.id, { surah: surah.number, ayah: 1 }, quality);
        if (fallbackChapterUrl) {
          return surahStreamItem(
            surah,
            entry,
            { audioUrl: fallbackChapterUrl, ayahTimings: [], wordTimings: [] },
            language
          );
        }
      }
    }
  }

  if (entry?.provider === AUDIO_PROVIDERS.QURAN_FOUNDATION && entry.audio?.qfReciterId) {
    try {
      const res = await cachedRead(
        `qf.surah.${entry.audio.qfReciterId}.${surah.number}`,
        () =>
          getQfChapterAudio({
            data: {
              reciterId: Number(entry.audio.qfReciterId),
              surahId: Number(surah.number),
              segments: true,
            },
          })
      );
      if (res?.configured && res.audioFile?.audio_url) {
        const { ayahTimings, wordTimings } = parseQfChapterSegments(res.audioFile);
        return surahStreamItem(
          surah,
          entry,
          {
            audioUrl: res.audioFile.audio_url,
            durationMs: Number(res.audioFile.file_size) ? 0 : 0,
            ayahTimings,
            wordTimings,
          },
          language
        );
      }
    } catch {
      /* fallback cleanly below */
    }
  }

  return surahItem(surah, reciter, quality, language);
}

export function rebuildSurahItem(item, reciter, quality = "128", language = "ar") {
  const entry = resolveReciter(reciter);
  const resolvedId = entry?.id || reciter || DEFAULT_RECITER;
  const isChapterStream = entry?.audio?.mode === "chapter-stream";
  const chapterUrl = isChapterStream
    ? reciterAudioUrl(resolvedId, { surah: item.surahId, ayah: 1 }, quality)
    : "";

  return {
    ...item,
    reciter: resolvedId,
    audioMode: isChapterStream ? "chapter-stream" : "per-ayah",
    provider: entry?.provider || AUDIO_PROVIDERS.EVERYAYAH,
    riwayah: entry?.riwayah || "hafs-an-asim",
    riwayahLabel: entry?.riwayahLabel || { ar: "حفص عن عاصم", en: "Hafs 'an Asim" },
    ayahSystem: entry?.ayahSystem || "hafs-6236",
    attribution: entry?.attribution || "Quran Foundation · EveryAyah",
    offlineEligible: entry?.offlineEligible !== false,
    chapterUrl,
    ayahTimings: isChapterStream ? item.ayahTimings || [] : [],
    wordTimings: isChapterStream ? item.wordTimings || [] : [],
    subtitle: `${reciterLabel(resolvedId, language)} · ${digits(item.parts?.length || 0, language)} ${
      language === "ar" ? "آية" : "ayahs"
    }`,
    parts: (item.parts || []).map((part) => ({
      ...part,
      reciter: resolvedId,
      url: isChapterStream
        ? chapterUrl
        : reciterAudioUrl(
            resolvedId,
            { globalNumber: part.globalNumber, surah: item.surahId, ayah: part.ayah },
            quality
          ),
      startMs: isChapterStream ? part.startMs ?? null : null,
      endMs: isChapterStream ? part.endMs ?? null : null,
    })),
  };
}

export async function resolveRebuildSurahItem(item, reciter, quality = "128", language = "ar") {
  if (!item || item.kind !== "quran") return item;
  const pseudoSurah = {
    number: item.surahId,
    name: item.title,
    englishName: item.surahName || item.title,
    ayahCount: item.parts?.length || 0,
    ayahs: (item.parts || []).map((p) => ({
      ayah: p.ayah,
      number: p.globalNumber,
      text: p.arabic,
      translation: p.translation,
    })),
  };
  return resolveSurahAudioItem(pseudoSurah, reciter, quality, language);
}

export { registerCatalogEntries };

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