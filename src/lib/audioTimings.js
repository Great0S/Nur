// Pure timing normalization and O(log n) millisecond binary-search helpers
// supporting both MP3Quran API v4 (tuples) and Quran Foundation segments.

export function parseMp3QuranAyahTimings(payload) {
  const rawList = payload?.data?.ayahs || payload?.ayahs || [];
  if (!Array.isArray(rawList)) return [];
  const out = [];
  for (const row of rawList) {
    if (Array.isArray(row) && row.length >= 3) {
      const ayah = Number(row[0]);
      const startMs = Number(row[1]);
      const endMs = Number(row[2]);
      if (Number.isFinite(ayah) && Number.isFinite(startMs) && Number.isFinite(endMs)) {
        out.push({ ayah, startMs, endMs });
      }
    } else if (row && typeof row === "object") {
      const ayah = Number(row.ayah ?? row.ayah_number);
      const startMs = Number(row.start_ms ?? row.startMs ?? row.timestamp_from);
      const endMs = Number(row.end_ms ?? row.endMs ?? row.timestamp_to);
      if (Number.isFinite(ayah) && Number.isFinite(startMs) && Number.isFinite(endMs)) {
        out.push({ ayah, startMs, endMs });
      }
    }
  }
  return out.sort((a, b) => a.startMs - b.startMs);
}

export function parseMp3QuranWordTimings(payload) {
  const rawWords = payload?.data?.words || payload?.words || [];
  if (Array.isArray(rawWords) && rawWords.length) {
    const out = [];
    for (const row of rawWords) {
      if (Array.isArray(row) && row.length >= 4) {
        const ayah = Number(row[0]);
        const wordIndex = Number(row[1]);
        const startMs = Number(row[2]);
        const endMs = Number(row[3]);
        const occurrence = Number(row[4] ?? 1);
        if (
          Number.isFinite(ayah) &&
          Number.isFinite(wordIndex) &&
          Number.isFinite(startMs) &&
          Number.isFinite(endMs)
        ) {
          out.push({ ayah, wordIndex, startMs, endMs, occurrence });
        }
      } else if (row && typeof row === "object") {
        const ayah = Number(row.ayah ?? row.ayah_number);
        const wordIndex = Number(row.position ?? row.word_index ?? row.wordIndex);
        const startMs = Number(row.start_ms ?? row.startMs);
        const endMs = Number(row.end_ms ?? row.endMs);
        const occurrence = Number(row.occurrence ?? 1);
        if (
          Number.isFinite(ayah) &&
          Number.isFinite(wordIndex) &&
          Number.isFinite(startMs) &&
          Number.isFinite(endMs)
        ) {
          out.push({ ayah, wordIndex, startMs, endMs, occurrence });
        }
      }
    }
    return out.sort((a, b) => a.startMs - b.startMs);
  }

  // Also support ayah-grouped words arrays if returned by variant endpoints.
  const ayahs = payload?.data?.ayahs || payload?.ayahs || [];
  if (!Array.isArray(ayahs)) return [];
  const flattened = [];
  for (const ayahRow of ayahs) {
    const ayahNum = Number(ayahRow?.ayah_number ?? ayahRow?.ayah);
    for (const w of ayahRow?.words || []) {
      const wordIndex = Number(w.position ?? (Number(w.word_index) + 1));
      const startMs = Number(w.start_ms ?? w.startMs);
      const endMs = Number(w.end_ms ?? w.endMs);
      if (
        Number.isFinite(ayahNum) &&
        Number.isFinite(wordIndex) &&
        Number.isFinite(startMs) &&
        Number.isFinite(endMs)
      ) {
        flattened.push({
          ayah: ayahNum,
          wordIndex,
          startMs,
          endMs,
          occurrence: Number(w.occurrence ?? 1),
        });
      }
    }
  }
  return flattened.sort((a, b) => a.startMs - b.startMs);
}

export function parseQfChapterSegments(chapterAudioPayload) {
  const file = chapterAudioPayload?.audio_file || chapterAudioPayload?.data || chapterAudioPayload || {};
  const timestamps = file.timestamps || [];
  const ayahTimings = [];
  const wordTimings = [];

  for (const entry of timestamps) {
    const keyParts = String(entry.verse_key || "").split(":");
    const ayah = Number(keyParts[1] ?? entry.ayah_number ?? entry.ayah);
    const startMs = Number(entry.timestamp_from);
    const endMs = Number(entry.timestamp_to);
    if (!Number.isFinite(ayah) || !Number.isFinite(startMs) || !Number.isFinite(endMs)) continue;
    ayahTimings.push({ ayah, startMs, endMs });
    for (const seg of entry.segments || []) {
      if (!Array.isArray(seg) || seg.length < 3) continue;
      const wordIndex = Number(seg[0]);
      const wStart = Number(seg[1]);
      const wEnd = Number(seg[2]);
      if (Number.isFinite(wordIndex) && Number.isFinite(wStart) && Number.isFinite(wEnd)) {
        wordTimings.push({ ayah, wordIndex, startMs: wStart, endMs: wEnd, occurrence: 1 });
      }
    }
  }

  return {
    ayahTimings: ayahTimings.sort((a, b) => a.startMs - b.startMs),
    wordTimings: wordTimings.sort((a, b) => a.startMs - b.startMs),
  };
}

// Binary search returning the interval containing `ms`, or null if before/after/between segments.
export function findTimingAtMs(sortedTimings, ms) {
  if (!Array.isArray(sortedTimings) || sortedTimings.length === 0) return null;
  const target = Number(ms);
  if (!Number.isFinite(target) || target < 0) return null;

  let lo = 0;
  let hi = sortedTimings.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const item = sortedTimings[mid];
    if (target < item.startMs) {
      hi = mid - 1;
    } else if (target >= item.endMs) {
      lo = mid + 1;
    } else {
      return item;
    }
  }

  // Soft-match brief inter-word / inter-ayah silences (< 450ms) to keep UI stable.
  if (hi >= 0) {
    const prev = sortedTimings[hi];
    const next = sortedTimings[hi + 1];
    if (prev && target - prev.endMs < 450) {
      return prev;
    }
    if (next && next.startMs - target < 150) {
      return next;
    }
  }
  return sortedTimings[0] && target < sortedTimings[0].startMs ? null : sortedTimings[sortedTimings.length - 1];
}

export function findAyahTimingAtMs(ayahTimings, ms) {
  return findTimingAtMs(ayahTimings, ms);
}

export function findWordTimingAtMs(wordTimings, ms) {
  return findTimingAtMs(wordTimings, ms);
}

export function findTimingForAyah(ayahTimings, ayahNumber) {
  if (!Array.isArray(ayahTimings) || !ayahTimings.length) return null;
  return ayahTimings.find((item) => Number(item.ayah) === Number(ayahNumber)) || null;
}
