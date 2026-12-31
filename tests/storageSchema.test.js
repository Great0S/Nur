import test from "node:test";
import assert from "node:assert/strict";
import {
  BACKUP_SCHEMA_VERSION,
  buildBackupEnvelope,
  flattenLegacyEntities,
  formatBytes,
  matchesQuery,
  parseBackupEnvelope,
  sortRecords,
} from "../src/lib/storageSchema.js";

test("buildBackupEnvelope produces versioned Sakina by Nurway envelope and strips owner IDs", () => {
  const envelope = buildBackupEnvelope({
    theme: "amoled",
    prefs: { language: "en", reciter: "ar.alafasy" },
    exportedAt: "2026-12-31T00:00:00.000Z",
    entities: {
      Bookmark: [
        { id: "b1", kind: "ayah", surah_id: 2, ayah_number: 255, created_by_id: "old-user" },
      ],
      TasbeehLog: [{ id: "t1", zikr: "سبحان الله", count: 33, day: "2026-12-31" }],
    },
  });

  assert.equal(envelope.app, "sakina-by-nurway");
  assert.equal(envelope.schemaVersion, BACKUP_SCHEMA_VERSION);
  assert.equal(envelope.theme, "amoled");
  assert.equal(envelope.entities.Bookmark.length, 1);
  assert.equal("created_by_id" in envelope.entities.Bookmark[0], false);
  assert.equal(envelope.entities.ReadingProgress.length, 0);
  assert.equal(envelope.entities.TasbeehLog[0].count, 33);
});

test("parseBackupEnvelope validates JSON, rejects foreign apps, and normalizes legacy backups", () => {
  const badJson = parseBackupEnvelope("{not json");
  assert.equal(badJson.ok, false);

  const foreign = parseBackupEnvelope({ app: "other-app", entities: {} });
  assert.equal(foreign.ok, false);

  const valid = parseBackupEnvelope(
    JSON.stringify({
      app: "sakina",
      theme: "dark",
      entities: {
        Bookmark: [{ kind: "ayah", surah_id: 1, ayah_number: 1 }],
      },
    })
  );
  assert.equal(valid.ok, true);
  assert.equal(valid.data.theme, "dark");
  assert.equal(valid.data.totalRecords, 1);
  assert.ok(valid.data.entities.Bookmark[0].id);
});

test("flattenLegacyEntities deduplicates duplicate IDs within the same entity", () => {
  const rows = flattenLegacyEntities({
    Bookmark: [
      { id: "dup-1", reference: "Al-Fatiha 1:1" },
      { id: "dup-1", reference: "Al-Fatiha 1:1 duplicate" },
      { id: "uniq-2", reference: "Al-Ikhlas 112:1" },
    ],
  });
  assert.equal(rows.length, 2);
  assert.deepEqual(
    rows.map((r) => r.id),
    ["dup-1", "uniq-2"]
  );
});

test("sortRecords, matchesQuery, and formatBytes behave deterministically", () => {
  const sorted = sortRecords(
    [
      { id: "1", count: 10 },
      { id: "2", count: 33 },
      { id: "3", count: 5 },
    ],
    "-count"
  );
  assert.deepEqual(
    sorted.map((r) => r.id),
    ["2", "1", "3"]
  );
  assert.equal(matchesQuery({ day: "2026-12-31", zikr: "الحمد لله" }, { day: "2026-12-31" }), true);
  assert.equal(matchesQuery({ day: "2026-12-30", zikr: "الحمد لله" }, { day: "2026-12-31" }), false);
  assert.equal(formatBytes(512, "en"), "512 B");
  assert.equal(formatBytes(2048, "en"), "2.0 KB");
  assert.equal(formatBytes(2 * 1024 * 1024, "en"), "2.0 MB");
});
