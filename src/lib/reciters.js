// Unified Reciter Registry facade backed by Sakina's audioCatalog.
// Preserves all existing helper signatures (`RECITERS`, `reciterById`, `resolveReciter`,
// `reciterOptions`, `reciterNameFor`, `reciterAudioUrl`) while indexing dynamic MP3Quran v4
// and Quran Foundation entries discovered at runtime.
import {
  AUDIO_PROVIDERS,
  CURATED_CATALOG,
  STYLE_LABELS,
  alQuranCloudUrl,
  everyAyahUrl,
  isHafsCompatible,
  mp3QuranSurahUrl,
} from "@/lib/audioCatalog";

export const RECITERS = CURATED_CATALOG.map((entry) => ({
  ...entry,
  ar: entry.reciter.ar,
  en: entry.reciter.en,
  source: entry.provider,
  folder: entry.audio.folder,
  qualities: entry.fallback?.qualities || [entry.audio.bitrate],
}));

export const DEFAULT_RECITER = "ar.alafasy";

const BY_ID = new Map();
const DYNAMIC_BY_ID = new Map();

for (const entry of RECITERS) {
  BY_ID.set(entry.id, entry);
  for (const alias of entry.aliases || []) BY_ID.set(alias, entry);
}

export function registerCatalogEntries(entries = []) {
  for (const item of entries) {
    if (!item?.id) continue;
    const normalized = {
      ...item,
      ar: item.reciter?.ar || item.ar || item.id,
      en: item.reciter?.en || item.en || item.id,
      source: item.provider,
      folder: item.audio?.folder || "",
      qualities: item.fallback?.qualities || [item.audio?.bitrate || 128],
    };
    DYNAMIC_BY_ID.set(item.id, normalized);
    for (const alias of item.aliases || []) DYNAMIC_BY_ID.set(alias, normalized);
  }
}

export function listAllCatalogEntries() {
  const seen = new Set();
  const merged = [];
  for (const item of RECITERS) {
    seen.add(item.id);
    merged.push(item);
  }
  for (const item of DYNAMIC_BY_ID.values()) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    merged.push(item);
  }
  return merged;
}

export function reciterById(id) {
  if (!id) return null;
  return BY_ID.get(id) || DYNAMIC_BY_ID.get(id) || null;
}

export function resolveReciter(id) {
  return reciterById(id) || reciterById(DEFAULT_RECITER);
}

export function reciterOptions(language = "ar") {
  const isAr = language === "ar";
  return RECITERS.map((entry) => {
    const styleName = STYLE_LABELS[entry.style]?.[isAr ? "ar" : "en"] || "";
    const baseName = isAr ? entry.reciter.ar : entry.reciter.en;
    const label =
      entry.style !== "murattal" && styleName && !baseName.includes(styleName)
        ? `${baseName} · ${styleName}`
        : baseName;
    return {
      value: entry.id,
      label,
      entry,
    };
  });
}

export function reciterNameFor(id, language = "ar") {
  const entry = reciterById(id);
  if (!entry) return "";
  return language === "ar" ? entry.reciter.ar : entry.reciter.en;
}

export function reciterAudioUrl(reciterId, { globalNumber, surah, ayah }, quality = "128") {
  const entry = resolveReciter(reciterId);
  if (entry.provider === AUDIO_PROVIDERS.MP3QURAN || entry.audio?.mode === "chapter-stream") {
    return mp3QuranSurahUrl(entry, surah);
  }
  if (entry.provider === AUDIO_PROVIDERS.EVERYAYAH && entry.audio?.folder) {
    return everyAyahUrl(entry.audio.folder, surah, ayah);
  }
  if (entry.fallback?.editionId && globalNumber) {
    return alQuranCloudUrl(
      entry.fallback.editionId,
      globalNumber,
      quality,
      entry.fallback.qualities || [128, 64]
    );
  }
  return everyAyahUrl("Alafasy_128kbps", surah, ayah);
}

export function reciterFallbackUrl(reciterId, { globalNumber, surah, ayah }, quality = "64") {
  const entry = resolveReciter(reciterId);
  if (entry?.fallback?.editionId && globalNumber) {
    return alQuranCloudUrl(
      entry.fallback.editionId,
      globalNumber,
      quality,
      entry.fallback.qualities || [64]
    );
  }
  const fallbackDefault = resolveReciter(DEFAULT_RECITER);
  if (fallbackDefault?.audio?.folder) {
    return everyAyahUrl(fallbackDefault.audio.folder, surah, ayah);
  }
  if (globalNumber) {
    return alQuranCloudUrl(DEFAULT_RECITER, globalNumber, quality, [128, 64]);
  }
  return "";
}

export { AUDIO_PROVIDERS, STYLE_LABELS, isHafsCompatible };