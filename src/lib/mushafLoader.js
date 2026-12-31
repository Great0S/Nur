// On-demand loader and IndexedDB cache for the 604-page printed Madinah Mushaf
// (456x672 page PNG blobs + canonical ayah coordinate maps, plus metadata & verse index).
import { MUSHAF_PAGES_STORE, hasIndexedDb, idbGet, idbGetAll, idbPut } from "@/lib/idb";
import {
  LOCAL_BUNDLED_MUSHAF_PAGES,
  MUSHAF_CDN_BASE,
  MUSHAF_IMAGE_CDN_BASE,
  MUSHAF_TOTAL_PAGES,
  clampMushafPage,
  juzForPage,
  mushafHilitUrl,
  mushafImageUrl,
  mushafPageUrl,
  padMushafPage,
  resolveMushafPage,
} from "@/lib/mushafModel";
import { buildPageHitboxes } from "@/lib/mushafHitboxes";

const META_KEY = "meta";
const VERSE_MAP_KEY = "verse-to-page";

// Seeded coordinate map for bundled Page 2 so Page 2 hitboxes never wait on network.
const SEEDED_PAGE_HILIT = {
  2: {
    2: {
      "2_1": [283, 324],
      "2_2": [284, 352],
      "2_3": [231, 380],
      "2_4": [138, 405],
      "2_5": [191, 457],
    },
  },
};

const memPages = new Map();
const inflightPages = new Map();
const memPrintedPages = new Map();
const inflightPrintedPages = new Map();
const imageObjectUrls = new Map();
const MAX_OBJECT_URLS = 24;

let memMeta = null;
let memVerseMap = null;

function pageKey(page) {
  return `page-${padMushafPage(page)}`;
}

function imgKey(page) {
  return `img-${padMushafPage(page)}`;
}

function hilitKey(page) {
  return `hilit-${padMushafPage(page)}`;
}

function rememberImageUrl(page, objectUrl) {
  if (imageObjectUrls.has(page)) {
    const existing = imageObjectUrls.get(page);
    if (existing === objectUrl) {
      imageObjectUrls.delete(page);
      imageObjectUrls.set(page, objectUrl);
      return objectUrl;
    }
    imageObjectUrls.delete(page);
    if (existing?.startsWith("blob:")) URL.revokeObjectURL(existing);
  }
  imageObjectUrls.set(page, objectUrl);
  while (imageObjectUrls.size > MAX_OBJECT_URLS) {
    const oldestPage = imageObjectUrls.keys().next().value;
    if (oldestPage === undefined || oldestPage === page) break;
    const oldUrl = imageObjectUrls.get(oldestPage);
    imageObjectUrls.delete(oldestPage);
    if (oldUrl?.startsWith("blob:")) URL.revokeObjectURL(oldUrl);
    memPrintedPages.delete(oldestPage);
  }
  return objectUrl;
}

async function fetchJson(url, { timeoutMs = 12000, signal } = {}) {
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  signal?.addEventListener?.("abort", onAbort, { once: true });
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener?.("abort", onAbort);
  }
}

async function fetchBlob(url, { timeoutMs = 15000, signal } = {}) {
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  signal?.addEventListener?.("abort", onAbort, { once: true });
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.blob();
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener?.("abort", onAbort);
  }
}

export async function loadMushafMeta() {
  if (memMeta) return memMeta;
  if (hasIndexedDb()) {
    const cached = await idbGet(MUSHAF_PAGES_STORE, META_KEY);
    if (Array.isArray(cached) && cached.length > 0) {
      memMeta = cached;
      return cached;
    }
  }
  const fresh = await fetchJson(`${MUSHAF_CDN_BASE}/meta.json`);
  if (Array.isArray(fresh)) {
    memMeta = fresh;
    if (hasIndexedDb()) idbPut(MUSHAF_PAGES_STORE, fresh, META_KEY).catch(() => {});
    return fresh;
  }
  return [];
}

export async function loadVerseToPage() {
  if (memVerseMap) return memVerseMap;
  if (hasIndexedDb()) {
    const cached = await idbGet(MUSHAF_PAGES_STORE, VERSE_MAP_KEY);
    if (Array.isArray(cached) && cached.length > 0) {
      memVerseMap = cached;
      return cached;
    }
  }
  const fresh = await fetchJson(`${MUSHAF_CDN_BASE}/verse-to-page.json`);
  if (Array.isArray(fresh)) {
    memVerseMap = fresh;
    if (hasIndexedDb()) idbPut(MUSHAF_PAGES_STORE, fresh, VERSE_MAP_KEY).catch(() => {});
    return fresh;
  }
  return [];
}

// Legacy structured text page loader kept for offline text-fallback when page images aren't cached.
export async function loadMushafPage(pageNumber, { signal } = {}) {
  const safe = clampMushafPage(pageNumber);
  if (memPages.has(safe)) return memPages.get(safe);
  if (inflightPages.has(safe)) return inflightPages.get(safe);

  const task = (async () => {
    try {
      if (hasIndexedDb()) {
        const cached = await idbGet(MUSHAF_PAGES_STORE, pageKey(safe));
        if (cached) {
          const resolved = resolveMushafPage(cached);
          if (resolved) {
            memPages.set(safe, resolved);
            return resolved;
          }
        }
      }

      const raw = await fetchJson(mushafPageUrl(safe), { signal });
      const resolved = resolveMushafPage(raw);
      if (!resolved) throw new Error("Invalid Mushaf page payload");
      memPages.set(safe, resolved);
      if (hasIndexedDb()) {
        idbPut(MUSHAF_PAGES_STORE, raw, pageKey(safe)).catch(() => {});
      }
      return resolved;
    } finally {
      inflightPages.delete(safe);
    }
  })();

  inflightPages.set(safe, task);
  return task;
}

async function resolvePageImageSrc(page, { signal, forceCacheBlob = false } = {}) {
  if (hasIndexedDb()) {
    const cached = await idbGet(MUSHAF_PAGES_STORE, imgKey(page));
    if (cached?.blob instanceof Blob && cached.blob.size > 0) {
      const objectUrl = URL.createObjectURL(cached.blob);
      return rememberImageUrl(page, objectUrl);
    }
  }

  // Local sample pages (2 & 3) serve directly from static /mushaf/pages/*.png instantaneously
  // during live reading, and fetch/cache their Blob during explicit batch offline downloads.
  const localUrl = mushafImageUrl(page);
  if (LOCAL_BUNDLED_MUSHAF_PAGES.includes(page) && !forceCacheBlob) {
    return localUrl;
  }

  let blob;
  try {
    blob = await fetchBlob(localUrl, { signal });
  } catch (err) {
    if (LOCAL_BUNDLED_MUSHAF_PAGES.includes(page)) {
      blob = await fetchBlob(`${MUSHAF_IMAGE_CDN_BASE}/${page}.png`, { signal });
    } else {
      throw err;
    }
  }

  if (hasIndexedDb() && blob?.size > 0) {
    idbPut(
      MUSHAF_PAGES_STORE,
      {
        kind: "mushaf-image",
        page,
        blob,
        size: blob.size,
      },
      imgKey(page)
    ).catch(() => {});
  }
  const objectUrl = URL.createObjectURL(blob);
  return rememberImageUrl(page, objectUrl);
}

async function resolvePageHilit(page, { signal } = {}) {
  if (SEEDED_PAGE_HILIT[page]) {
    return SEEDED_PAGE_HILIT[page];
  }
  if (hasIndexedDb()) {
    const cached = await idbGet(MUSHAF_PAGES_STORE, hilitKey(page));
    if (cached?.data) return cached.data;
  }
  try {
    const fresh = await fetchJson(mushafHilitUrl(page), { signal, timeoutMs: 10000 });
    if (fresh && typeof fresh === "object") {
      if (hasIndexedDb()) {
        idbPut(
          MUSHAF_PAGES_STORE,
          { kind: "mushaf-hilit", page, data: fresh, size: JSON.stringify(fresh).length },
          hilitKey(page)
        ).catch(() => {});
      }
      return fresh;
    }
  } catch {
    /* keep artwork readable even if highlight JSON temporarily fails */
  }
  return null;
}

function summarizeHilitMeta(page, hilitJson) {
  const rawMap =
    hilitJson && hilitJson[String(page)] ? hilitJson[String(page)] : hilitJson || {};
  const surahNumbers = [];
  const seen = new Set();
  const verses = [];

  for (const key of Object.keys(rawMap)) {
    const [sStr, aStr] = key.split("_");
    const surah = Number(sStr);
    const ayah = Number(aStr);
    if (!Number.isFinite(surah) || !Number.isFinite(ayah)) continue;
    if (!seen.has(surah)) {
      seen.add(surah);
      surahNumbers.push(surah);
    }
    verses.push({ surah_number: surah, ayah_number: ayah });
  }

  return {
    page,
    juz: juzForPage(page),
    surahNumbers,
    firstAyah: verses[0] ? { surah: verses[0].surah_number, ayah: verses[0].ayah_number } : null,
    lastAyah: verses.length
      ? { surah: verses[verses.length - 1].surah_number, ayah: verses[verses.length - 1].ayah_number }
      : null,
    verses,
  };
}

// Load printed PNG artwork + percentage-scaled multi-line hitbox coordinates for any page 1..604.
export async function loadMushafPrintedPage(pageNumber, { signal, forceCacheBlob = false } = {}) {
  const safe = clampMushafPage(pageNumber);
  if (!forceCacheBlob && memPrintedPages.has(safe)) {
    return memPrintedPages.get(safe);
  }
  if (!forceCacheBlob && inflightPrintedPages.has(safe)) {
    return inflightPrintedPages.get(safe);
  }

  const task = (async () => {
    try {
      const [imageSrc, hilitJson] = await Promise.all([
        resolvePageImageSrc(safe, { signal, forceCacheBlob }),
        resolvePageHilit(safe, { signal }),
      ]);
      const hitboxes = buildPageHitboxes(safe, hilitJson);
      const summary = summarizeHilitMeta(safe, hilitJson);
      const result = {
        ...summary,
        imageSrc,
        hitboxes,
        hasHitboxes: hitboxes.length > 0,
      };
      memPrintedPages.set(safe, result);
      return result;
    } finally {
      inflightPrintedPages.delete(safe);
    }
  })();

  if (!forceCacheBlob) inflightPrintedPages.set(safe, task);
  return task;
}

export function prefetchMushafNeighbors(pageNumber) {
  const safe = clampMushafPage(pageNumber);
  if (safe > 1) loadMushafPrintedPage(safe - 1).catch(() => {});
  if (safe < MUSHAF_TOTAL_PAGES) loadMushafPrintedPage(safe + 1).catch(() => {});
}

export async function getCachedMushafPageCount() {
  if (!hasIndexedDb()) return memPrintedPages.size;
  const rows = await idbGetAll(MUSHAF_PAGES_STORE);
  const pages = new Set();
  for (const row of rows) {
    if (!row || typeof row !== "object" || Array.isArray(row)) continue;
    if (row.kind === "mushaf-image" && row.page) {
      pages.add(Number(row.page));
    } else if (!row.kind && row.page) {
      pages.add(Number(row.page));
    }
  }
  return pages.size;
}

export async function downloadAllMushafPages({ onProgress, signal, concurrency = 6 } = {}) {
  let done = 0;
  let failed = 0;
  try {
    await Promise.all([loadMushafMeta(), loadVerseToPage()]);
  } catch {
    /* non-fatal; continue downloading pages */
  }

  const queue = Array.from({ length: MUSHAF_TOTAL_PAGES }, (_, index) => index + 1);
  let cursor = 0;

  async function worker() {
    while (cursor < queue.length) {
      if (signal?.aborted) return;
      const page = queue[cursor];
      cursor += 1;
      try {
        await loadMushafPrintedPage(page, { signal, forceCacheBlob: true });
      } catch {
        if (!signal?.aborted) failed += 1;
      }
      done += 1;
      onProgress?.({ done, total: MUSHAF_TOTAL_PAGES, failed });
    }
  }

  const workers = Array.from({ length: Math.max(1, concurrency) }, () => worker());
  await Promise.all(workers);
  return { done, failed, total: MUSHAF_TOTAL_PAGES, aborted: Boolean(signal?.aborted) };
}
