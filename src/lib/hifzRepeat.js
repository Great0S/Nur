// Pure deterministic state machine for Quran memorization (hifz) ayah-range repeat.
// No DOM, audio, or React dependencies so it can be unit-tested directly via node:test.

export function clampRepeatConfig(raw, maxAyah = 286) {
  if (!raw || !raw.enabled) return null;
  const cap = Math.max(1, Math.round(Number(maxAyah) || 1));
  const rawFrom = Math.min(cap, Math.max(1, Math.round(Number(raw.fromAyah) || 1)));
  const rawTo = Math.min(cap, Math.max(1, Math.round(Number(raw.toAyah) || rawFrom)));
  const fromAyah = Math.min(rawFrom, rawTo);
  const toAyah = Math.max(rawFrom, rawTo);
  const ayahRepeat = Math.min(20, Math.max(1, Math.round(Number(raw.ayahRepeat) || 1)));
  const rangeRepeat = raw.rangeRepeat === 0 || raw.rangeRepeat === Infinity
    ? 0 // 0 means infinite cycles until stopped
    : Math.min(20, Math.max(1, Math.round(Number(raw.rangeRepeat) || 1)));
  const pauseMs = Math.min(10000, Math.max(0, Math.round(Number(raw.pauseMs) || 0)));

  return {
    enabled: true,
    surahId: Number(raw.surahId) || 1,
    fromAyah,
    toAyah,
    ayahRepeat,
    rangeRepeat,
    pauseMs,
  };
}

// Compute the next player action when an ayah finishes reciting while range repeat is active.
export function advanceRepeatState({ currentAyah, ayahHit = 1, cycle = 1 }, config) {
  if (!config || !config.enabled) {
    return { action: "normal", nextAyah: currentAyah + 1, nextAyahHit: 1, nextCycle: 1, pauseMs: 0 };
  }
  const { fromAyah, toAyah, ayahRepeat, rangeRepeat, pauseMs } = config;

  // Outside the configured range: jump back into start of range.
  if (currentAyah < fromAyah || currentAyah > toAyah) {
    return { action: "restart_range", nextAyah: fromAyah, nextAyahHit: 1, nextCycle: 1, pauseMs: 0 };
  }

  // Repeat current ayah if under per-ayah limit.
  if (ayahHit < ayahRepeat) {
    return { action: "repeat_ayah", nextAyah: currentAyah, nextAyahHit: ayahHit + 1, nextCycle: cycle, pauseMs };
  }

  // Move to next ayah inside the range.
  if (currentAyah < toAyah) {
    return { action: "next_ayah", nextAyah: currentAyah + 1, nextAyahHit: 1, nextCycle: cycle, pauseMs };
  }

  // Reached end of range: loop back if infinite (0) or cycles remain.
  if (rangeRepeat === 0 || cycle < rangeRepeat) {
    return {
      action: "restart_range",
      nextAyah: fromAyah,
      nextAyahHit: 1,
      nextCycle: cycle + 1,
      pauseMs,
    };
  }

  // All ayah repeats and range cycles complete.
  return { action: "stop", nextAyah: fromAyah, nextAyahHit: 1, nextCycle: cycle, pauseMs: 0 };
}
