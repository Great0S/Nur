import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_FADE_MS,
  clampFadeMs,
  clampSpeed,
  clampVolume,
  fadeVolumeAt,
  formatTimeSeconds,
  isValidTtsEndpoint,
} from "../src/lib/audioMath.js";

test("audio clamping helpers bound volume, speed, and fade duration safely", () => {
  assert.equal(clampVolume(-0.4), 0);
  assert.equal(clampVolume(1.5), 1);
  assert.equal(clampVolume(0.6), 0.6);
  assert.equal(clampVolume(Number.NaN), 1);

  assert.equal(clampSpeed(0.1), 0.5);
  assert.equal(clampSpeed(3), 2);
  assert.equal(clampSpeed(1.25), 1.25);

  assert.equal(clampFadeMs(-100), 0);
  assert.equal(clampFadeMs(5000), MAX_FADE_MS);
  assert.equal(clampFadeMs(140.4), 140);
});

test("fadeVolumeAt computes smooth ramp across elapsed milliseconds", () => {
  assert.equal(fadeVolumeAt(0, 200, 0.8), 0);
  assert.ok(Math.abs(fadeVolumeAt(100, 200, 0.8) - 0.4) < 0.0001);
  assert.equal(fadeVolumeAt(300, 200, 0.8), 0.8);
  assert.equal(fadeVolumeAt(0, 0, 0.7), 0.7);
});

test("formatTimeSeconds and isValidTtsEndpoint handle valid and invalid inputs", () => {
  assert.equal(formatTimeSeconds(0), "0:00");
  assert.equal(formatTimeSeconds(65.9), "1:05");
  assert.equal(formatTimeSeconds(Number.NaN), "0:00");

  assert.equal(isValidTtsEndpoint("https://tts.example.org/speak"), true);
  assert.equal(isValidTtsEndpoint("http://localhost:5000/api/tts"), true);
  assert.equal(isValidTtsEndpoint("javascript:alert(1)"), false);
  assert.equal(isValidTtsEndpoint("not-a-url"), false);
  assert.equal(isValidTtsEndpoint(""), false);
});
