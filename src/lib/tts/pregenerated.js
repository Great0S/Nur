// Optional pre-generated Hadith narration lookup.
// Strictly metadata-driven: returns null unless a real, pronunciation-verified audio file
// is registered in `/models/manifest.json` (`pregeneratedHadith.items`).
// Never creates placeholder audio or touches Quran reciter assets.
import { fastHashHex } from "./normalize.js";

let manifestPromise = null;

async function loadPregenCatalog() {
  if (typeof fetch !== "function") return { basePath: "/audio/hadith", items: [] };
  if (!manifestPromise) {
    manifestPromise = fetch("/models/manifest.json")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => json?.pregeneratedHadith || { basePath: "/audio/hadith", items: [] })
      .catch(() => ({ basePath: "/audio/hadith", items: [] }));
  }
  return manifestPromise;
}

/**
 * Looks up a verified pre-generated audio URL for a fixed Hadith passage.
 * Directory layout: `/audio/hadith/<collection>/<lang>/<hadithId>.<ext>`
 */
export async function lookupPregeneratedHadithAudio({
  collection,
  hadithId,
  lang = "ar",
  text = "",
} = {}) {
  if (!collection || !hadithId) return null;
  const catalog = await loadPregenCatalog();
  if (!Array.isArray(catalog.items) || !catalog.items.length) return null;

  const shortLang = String(lang).toLowerCase().startsWith("en") ? "en" : "ar";
  const textHash = text ? fastHashHex(text) : "";
  const match = catalog.items.find(
    (entry) =>
      entry?.verified === true &&
      entry.collection === collection &&
      String(entry.hadithId) === String(hadithId) &&
      entry.lang === shortLang &&
      (!entry.textHash || !textHash || entry.textHash === textHash) &&
      typeof entry.url === "string" &&
      entry.url.length > 0
  );

  if (!match) return null;
  return {
    url: match.url,
    voiceId: match.voiceId || "",
    modelName: match.modelName || "",
    modelVersion: match.modelVersion || "",
    verified: true,
  };
}
