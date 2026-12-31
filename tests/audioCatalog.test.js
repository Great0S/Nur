import test from "node:test";
import assert from "node:assert/strict";
import {
  AUDIO_PROVIDERS,
  CURATED_CATALOG,
  alQuranCloudUrl,
  everyAyahUrl,
  isHafsCompatible,
  mp3QuranSurahUrl,
  normalizeMp3QuranRecitation,
} from "../src/lib/audioCatalog.js";
import {
  findAyahTimingAtMs,
  findTimingForAyah,
  findWordTimingAtMs,
  parseMp3QuranAyahTimings,
  parseMp3QuranWordTimings,
  parseQfChapterSegments,
} from "../src/lib/audioTimings.js";

test("CURATED_CATALOG prioritizes 18 verified EveryAyah feeds and preserves all legacy aliases", () => {
  const prioritized = CURATED_CATALOG.filter((entry) => entry.priority);
  assert.equal(prioritized.length, 18);
  assert.equal(CURATED_CATALOG.length, 44);

  for (const entry of CURATED_CATALOG) {
    assert.equal(entry.provider, AUDIO_PROVIDERS.EVERYAYAH);
    assert.equal(entry.audio.mode, "per-ayah");
    assert.ok(entry.audio.folder.length > 0);
    assert.notEqual(entry.provider, AUDIO_PROVIDERS.ALQURAN_CLOUD);
  }

  const allIdentifiers = new Set();
  for (const entry of CURATED_CATALOG) {
    allIdentifiers.add(entry.id);
    for (const alias of entry.aliases || []) allIdentifiers.add(alias);
  }
  for (const legacyId of [
    "ar.alafasy",
    "ar.abdulsamad",
    "ar.abdulbasitmurattal",
    "ar.abdulbasitmujawwad",
    "ar.saoodshuraym",
    "ar.husary",
    "husary-muallim",
    "ar.nabilarrifai",
    "ar.khaledalqahtani",
  ]) {
    assert.ok(allIdentifiers.has(legacyId), `Missing identifier ${legacyId}`);
  }
});

test("EveryAyah primary URLs and AlQuran Cloud fallback URLs format accurately", () => {
  assert.equal(
    everyAyahUrl("Saood_ash-Shuraym_128kbps", 2, 255),
    "https://everyayah.com/data/Saood_ash-Shuraym_128kbps/002255.mp3"
  );
  assert.equal(
    alQuranCloudUrl("ar.husary", 262, "64", [128, 64]),
    "https://cdn.islamic.network/quran/audio/64/ar.husary/262.mp3"
  );
  assert.equal(
    alQuranCloudUrl("ar.abdullahbasfar", 7, "128", [64]),
    "https://cdn.islamic.network/quran/audio/64/ar.abdullahbasfar/7.mp3"
  );
});

test("Offline eligibility & retention policies distinguish QF-approved, 7d-ttl, and stream-only feeds", () => {
  const alafasy = CURATED_CATALOG.find((e) => e.id === "ar.alafasy");
  assert.equal(alafasy.offlineEligible, true);
  assert.equal(alafasy.offlinePolicy, "app-private");

  const ayman = CURATED_CATALOG.find((e) => e.id === "ar.aymanswoaid");
  assert.equal(ayman.offlineEligible, false);
  assert.equal(ayman.offlinePolicy, "7d-ttl");
});

test("MP3Quran v4 normalization handles Warsh compatibility guardrails and chapter URLs", () => {
  const warsh = normalizeMp3QuranRecitation(
    {
      code: "yassen-jazairi/r1",
      reciter: { name: "Yassen Al-Jazairi" },
      riwayahs: [{ code: "warsh_an_nafi", name: "Warsh 'an Nafi'" }],
      style: "murattal",
      has_ayah_timings: true,
      coverage: { complete: true, surahs: [1, 2] },
      audio: {
        base: "https://server11.mp3quran.net/warsh/",
        files: { original: "{surah:03d}.mp3", mp3_64kbps: "{surah:03d}_64.mp3" },
      },
    },
    "en"
  );

  assert.equal(warsh.id, "mp3q:yassen-jazairi/r1");
  assert.equal(warsh.ayahSystem, "warsh-6214");
  assert.equal(isHafsCompatible(warsh), false);
  assert.equal(warsh.offlineEligible, false);
  assert.equal(warsh.offlinePolicy, "stream-only");
  assert.equal(mp3QuranSurahUrl(warsh, 1), "https://server11.mp3quran.net/warsh/001_64.mp3");

  const hafs = normalizeMp3QuranRecitation({
    code: "mahmoud-husary/r1",
    reciter: { name: "محمود خليل الحصري" },
    riwayahs: [{ code: "hafs_an_asim", name: "حفص عن عاصم" }],
    style: "murattal",
    has_ayah_timings: true,
    audio: { base: "https://server13.mp3quran.net/husr/", files: { original: "{surah:03d}.mp3" } },
  });
  assert.equal(isHafsCompatible(hafs), true);
  assert.equal(mp3QuranSurahUrl(hafs, 114), "https://server13.mp3quran.net/husr/114.mp3");
});

test("Timing parsers and O(log n) binary search resolve ayah and word boundaries", () => {
  const ayahTimings = parseMp3QuranAyahTimings({
    data: {
      surah: 1,
      ayahs: [
        [2, 5400, 10200],
        [1, 0, 5200],
        [3, 10300, 14800],
      ],
    },
  });
  assert.deepEqual(
    ayahTimings.map((t) => t.ayah),
    [1, 2, 3]
  );
  assert.equal(findAyahTimingAtMs(ayahTimings, 5500)?.ayah, 2);
  assert.equal(findTimingForAyah(ayahTimings, 3)?.startMs, 10300);

  const wordTimings = parseMp3QuranWordTimings({
    data: {
      words: [
        [1, 1, 120, 620, 1],
        [1, 2, 630, 1150, 1],
        [2, 1, 5450, 6100, 1],
      ],
    },
  });
  assert.equal(findWordTimingAtMs(wordTimings, 700)?.wordIndex, 2);
  assert.equal(findWordTimingAtMs(wordTimings, 5600)?.ayah, 2);

  const qfParsed = parseQfChapterSegments({
    audio_file: {
      timestamps: [
        {
          verse_key: "1:1",
          timestamp_from: 0,
          timestamp_to: 5000,
          segments: [
            [1, 100, 700],
            [2, 710, 1400],
          ],
        },
      ],
    },
  });
  assert.equal(qfParsed.ayahTimings.length, 1);
  assert.equal(qfParsed.wordTimings.length, 2);
  assert.equal(findWordTimingAtMs(qfParsed.wordTimings, 800)?.wordIndex, 2);
});
