import test from "node:test";
import assert from "node:assert/strict";
import { clampRepeatConfig, advanceRepeatState } from "../src/lib/hifzRepeat.js";
import {
  HIZB_QUARTERS,
  hizbMarkerForAyah,
  findHizbMarkerOnPage,
  formatHizbMarkerLabel,
} from "../src/lib/hizbQuarters.js";
import {
  spreadPairForPage,
  juzLabel,
  formatSurahCartoucheTitle,
} from "../src/lib/mushafModel.js";

test("clampRepeatConfig normalizes bounds and infinite cycles", () => {
  assert.equal(clampRepeatConfig(null, 286), null);
  assert.equal(clampRepeatConfig({ enabled: false, fromAyah: 1, toAyah: 5 }, 286), null);

  const swapped = clampRepeatConfig(
    { enabled: true, surahId: 2, fromAyah: 30, toAyah: 25, ayahRepeat: 99, rangeRepeat: 0, pauseMs: -50 },
    286
  );
  assert.deepEqual(swapped, {
    enabled: true,
    surahId: 2,
    fromAyah: 25,
    toAyah: 30,
    ayahRepeat: 20,
    rangeRepeat: 0,
    pauseMs: 0,
  });

  const capped = clampRepeatConfig(
    { enabled: true, surahId: 1, fromAyah: 1, toAyah: 99, ayahRepeat: 2, rangeRepeat: 3, pauseMs: 1500 },
    7
  );
  assert.equal(capped.toAyah, 7);
  assert.equal(capped.pauseMs, 1500);
});

test("advanceRepeatState steps through ayah repeats, next ayah, cycle restart, and stop", () => {
  const cfg = clampRepeatConfig(
    { enabled: true, surahId: 2, fromAyah: 25, toAyah: 26, ayahRepeat: 2, rangeRepeat: 2, pauseMs: 500 },
    286
  );

  assert.deepEqual(
    advanceRepeatState({ currentAyah: 25, ayahHit: 1, cycle: 1 }, cfg),
    { action: "repeat_ayah", nextAyah: 25, nextAyahHit: 2, nextCycle: 1, pauseMs: 500 }
  );
  assert.deepEqual(
    advanceRepeatState({ currentAyah: 25, ayahHit: 2, cycle: 1 }, cfg),
    { action: "next_ayah", nextAyah: 26, nextAyahHit: 1, nextCycle: 1, pauseMs: 500 }
  );
  assert.deepEqual(
    advanceRepeatState({ currentAyah: 26, ayahHit: 2, cycle: 1 }, cfg),
    { action: "restart_range", nextAyah: 25, nextAyahHit: 1, nextCycle: 2, pauseMs: 500 }
  );
  assert.deepEqual(
    advanceRepeatState({ currentAyah: 26, ayahHit: 2, cycle: 2 }, cfg),
    { action: "stop", nextAyah: 25, nextAyahHit: 1, nextCycle: 2, pauseMs: 0 }
  );
  assert.deepEqual(
    advanceRepeatState({ currentAyah: 10, ayahHit: 1, cycle: 1 }, cfg),
    { action: "restart_range", nextAyah: 25, nextAyahHit: 1, nextCycle: 1, pauseMs: 0 }
  );

  const infCfg = { ...cfg, rangeRepeat: 0 };
  assert.equal(
    advanceRepeatState({ currentAyah: 26, ayahHit: 2, cycle: 9 }, infCfg).action,
    "restart_range"
  );
});

test("HIZB_QUARTERS has 240 canonical markers and resolves quarter labels accurately", () => {
  assert.equal(HIZB_QUARTERS.length, 240);

  const q1 = hizbMarkerForAyah(1, 1);
  assert.deepEqual(q1, { quarterNumber: 1, hizb: 1, sub: 0 });
  assert.deepEqual(formatHizbMarkerLabel(q1, "ar"), { top: "الحزب", num: "1" });

  const q2 = hizbMarkerForAyah(2, 26);
  assert.deepEqual(q2, { quarterNumber: 2, hizb: 1, sub: 1 });
  assert.deepEqual(formatHizbMarkerLabel(q2, "ar"), { top: "ربع الحزب", num: "1" });
  assert.deepEqual(formatHizbMarkerLabel(q2, "en"), { top: "¼ Hizb", num: "1" });

  const q3 = hizbMarkerForAyah(2, 44);
  assert.equal(q3.sub, 2);
  assert.equal(formatHizbMarkerLabel(q3, "ar").top, "نصف الحزب");

  assert.equal(hizbMarkerForAyah(2, 25), null);

  const found = findHizbMarkerOnPage({
    verses: [
      { surah_number: 2, ayah_number: 25 },
      { surah_number: 2, ayah_number: 26 },
    ],
  });
  assert.equal(found.surah, 2);
  assert.equal(found.ayah, 26);
});

test("spreadPairForPage keeps odd right / even left pairings and formats Juz & Surah titles", () => {
  assert.deepEqual(spreadPairForPage(1), [1, 2]);
  assert.deepEqual(spreadPairForPage(2), [1, 2]);
  assert.deepEqual(spreadPairForPage(5), [5, 6]);
  assert.deepEqual(spreadPairForPage(6), [5, 6]);
  assert.deepEqual(spreadPairForPage(603), [603, 604]);
  assert.deepEqual(spreadPairForPage(604), [603, 604]);

  assert.equal(juzLabel(1, "ar"), "الجزء الأول");
  assert.equal(juzLabel(30, "ar"), "الجزء الثلاثون");
  assert.equal(juzLabel(1, "en"), "Juz 1");

  assert.equal(formatSurahCartoucheTitle("البقرة"), "سُورَةُ البقرة");
  assert.equal(formatSurahCartoucheTitle("سُورَةُ الفَاتِحَةِ"), "سُورَةُ الفَاتِحَةِ");
});
