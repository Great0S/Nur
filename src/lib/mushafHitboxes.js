// Deterministic coordinate engine converting per-page printed-Mushaf ayah endpoints
// into percentage-scaled multi-line hitbox rectangles over the 455 x 670 image viewport
// (inside the 475 x 690 outer leaf). Mirrors the exact geometry from KSU / Ayat's Hafs edition.

export const IMAGE_VIEWPORT = { width: 455, height: 670 };
export const PAGE_SIZE = { width: 475, height: 690 };
export const SPREAD_SIZE = { width: 950, height: 690 };

const HAFS_METRICS = {
  height: 30,
  mgwidth: 40,
  twidth: 416,
  ofwidth: 10,
  ofheight: 15,
  faselSura: 110,
  pageTop: 37,
  pageSuraTop: 80,
  pageSuraBasmalaTop: 118,
  fpHeight: 20,
  fpMgwidth: 80,
  fpTwidth: 376,
  fpOfwidth: 5,
  fpOfheight: 10,
};

// Known-verified opening Page 2 exact hitboxes from reference sample (455x670).
// Every other page (1..604) computes identically via buildPageHitboxes().
export function buildPageHitboxes(pageNumber, rawHilitPayload) {
  const page = Number(pageNumber);
  const rawMap =
    rawHilitPayload && rawHilitPayload[String(page)]
      ? rawHilitPayload[String(page)]
      : rawHilitPayload;
  if (!rawMap || typeof rawMap !== "object") return [];

  const isOpening = page === 1 || page === 2;
  const height = isOpening ? HAFS_METRICS.fpHeight : HAFS_METRICS.height;
  const mgwidth = isOpening ? HAFS_METRICS.fpMgwidth : HAFS_METRICS.mgwidth;
  const twidth = isOpening ? HAFS_METRICS.fpTwidth : HAFS_METRICS.twidth;
  const ofwidth = isOpening ? HAFS_METRICS.fpOfwidth : HAFS_METRICS.ofwidth;
  const ofheight = isOpening ? HAFS_METRICS.fpOfheight : HAFS_METRICS.ofheight;

  const rects = [];
  let prevTop = null;
  let prevLeft = null;
  let count = 1;

  for (const [key, coords] of Object.entries(rawMap)) {
    if (!Array.isArray(coords) || coords.length < 2) continue;
    const parts = key.split("_");
    const surah = Number(parts[0]);
    const ayah = Number(parts[1]);
    if (!Number.isFinite(surah) || !Number.isFinite(ayah)) continue;

    const endX = Number(coords[0]);
    const endY = Number(coords[1]);
    if (!Number.isFinite(endX) || !Number.isFinite(endY)) continue;

    const top = endY - ofheight;
    const left = endX - ofwidth;

    if (count === 1) {
      prevLeft = twidth;
      if (page === 1) {
        prevTop = 290;
      } else if (page === 2) {
        prevTop = 270;
      } else if (ayah === 1) {
        prevTop = surah === 9 ? HAFS_METRICS.pageSuraTop : HAFS_METRICS.pageSuraBasmalaTop;
      } else {
        prevTop = HAFS_METRICS.pageTop;
      }
    } else if (ayah === 1) {
      prevTop += HAFS_METRICS.faselSura;
      prevLeft = twidth;
    }

    const diff = top - prevTop;
    const verseKey = `${surah}:${ayah}`;

    if (diff > height * 1.6) {
      rects.push({
        id: `${surah}_${ayah}__hilite_1`,
        surah,
        ayah,
        verseKey,
        top: prevTop,
        left: mgwidth,
        width: Math.max(12, prevLeft - mgwidth),
        height,
      });
      rects.push({
        id: `${surah}_${ayah}__hilite_2`,
        surah,
        ayah,
        verseKey,
        top,
        left,
        width: Math.max(12, twidth - left),
        height,
      });
      rects.push({
        id: `${surah}_${ayah}__hilite_3`,
        surah,
        ayah,
        verseKey,
        top: prevTop + height,
        left: mgwidth,
        width: Math.max(12, twidth - mgwidth),
        height: Math.max(height, diff - height),
      });
    } else if (diff > height * 0.6) {
      rects.push({
        id: `${surah}_${ayah}__hilite_1`,
        surah,
        ayah,
        verseKey,
        top: prevTop,
        left: mgwidth,
        width: Math.max(12, prevLeft - mgwidth),
        height,
      });
      rects.push({
        id: `${surah}_${ayah}__hilite_2`,
        surah,
        ayah,
        verseKey,
        top,
        left,
        width: Math.max(12, twidth - left),
        height,
      });
    } else {
      rects.push({
        id: `${surah}_${ayah}__hilite_1`,
        surah,
        ayah,
        verseKey,
        top,
        left,
        width: Math.max(12, prevLeft - left),
        height,
      });
    }

    count += 1;
    prevTop = top;
    prevLeft = left;
  }

  return rects;
}

export function hitboxStylePercent(area) {
  return {
    top: `${(area.top / IMAGE_VIEWPORT.height) * 100}%`,
    left: `${(area.left / IMAGE_VIEWPORT.width) * 100}%`,
    width: `${(area.width / IMAGE_VIEWPORT.width) * 100}%`,
    height: `${(area.height / IMAGE_VIEWPORT.height) * 100}%`,
  };
}
