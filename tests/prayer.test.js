import test from "node:test";
import assert from "node:assert/strict";
import {
  CALCULATION_METHODS,
  calculationMethodOptions,
  distanceToMakkah,
  nextPrayerFrom,
  qiblaBearing,
  resolveTimings,
} from "../src/lib/prayer.js";

test("calculationMethodOptions returns all 17 localized methods", () => {
  assert.equal(CALCULATION_METHODS.length, 17);
  const en = calculationMethodOptions("en");
  const ar = calculationMethodOptions("ar");
  assert.equal(en.length, 17);
  assert.equal(ar.length, 17);
  assert.equal(en.find((m) => m.value === 4)?.label, "Umm al-Qura, Makkah");
  assert.equal(ar.find((m) => m.value === 4)?.label, "أم القرى، مكة المكرمة");
  assert.ok(ar.every((m) => /[\u0600-\u06FF]/.test(m.label)));
});

test("qiblaBearing and distanceToMakkah compute accurate coordinates", () => {
  // London to Makkah is roughly 119° SE and ~4,790 km.
  const bearing = qiblaBearing(51.5074, -0.1278);
  const distance = distanceToMakkah(51.5074, -0.1278);
  assert.ok(bearing > 115 && bearing < 123, `Unexpected London bearing: ${bearing}`);
  assert.ok(distance > 4700 && distance < 4900, `Unexpected London distance: ${distance}`);
  assert.equal(distanceToMakkah(21.4225, 39.8262), 0);
});

test("nextPrayerFrom rolls over after Isha and respects custom overrides", () => {
  const apiTimings = {
    Fajr: "05:00",
    Sunrise: "06:30",
    Dhuhr: "12:15",
    Asr: "15:30",
    Maghrib: "18:00",
    Isha: "19:30",
  };
  const morning = new Date("2026-12-31T10:00:00");
  const nextMorning = nextPrayerFrom(apiTimings, morning);
  assert.equal(nextMorning.name, "Dhuhr");
  assert.equal(nextMorning.time, "12:15");
  assert.equal(nextMorning.active, "Fajr");

  const lateNight = new Date("2026-12-31T22:00:00");
  const nextFajr = nextPrayerFrom(apiTimings, lateNight);
  assert.equal(nextFajr.name, "Fajr");
  assert.equal(nextFajr.active, "Isha");

  const merged = resolveTimings(apiTimings, {
    useCustomTimes: true,
    customTimes: { Maghrib: "18:05" },
  });
  assert.equal(merged.Maghrib, "18:05");
  assert.equal(merged.Fajr, "05:00");
});
