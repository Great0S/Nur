// Pure schema validation, normalization, and backup serialization helpers for
// Sakina by Nurway's instant device-local storage. No DOM or browser globals.

export const BACKUP_SCHEMA_VERSION = 2;
export const ENTITY_NAMES = ["Bookmark", "ReadingProgress", "TasbeehLog"];

export function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function normalizeEntityRow(entityName, raw, fallbackId) {
  if (!isPlainObject(raw)) return null;
  const now = new Date().toISOString();
  const id = typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : fallbackId;
  if (!id) return null;
  const created =
    typeof raw.created_date === "string" && raw.created_date ? raw.created_date : now;
  const updated =
    typeof raw.updated_date === "string" && raw.updated_date ? raw.updated_date : created;

  // Strip account ownership fields so local-first records never lock out a device user.
  const { created_by_id: _owner, ...rest } = raw;
  return {
    ...rest,
    id,
    entity: entityName,
    created_date: created,
    updated_date: updated,
  };
}

export function buildBackupEnvelope({ entities = {}, prefs = null, theme = null, exportedAt = new Date().toISOString() } = {}) {
  const cleanEntities = {};
  for (const name of ENTITY_NAMES) {
    const rows = Array.isArray(entities[name]) ? entities[name] : [];
    cleanEntities[name] = rows
      .map((row, idx) => normalizeEntityRow(name, row, `${name.toLowerCase()}-${idx + 1}`))
      .filter(Boolean);
  }
  return {
    app: "sakina-by-nurway",
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt,
    theme: typeof theme === "string" ? theme : null,
    prefs: isPlainObject(prefs) ? prefs : null,
    entities: cleanEntities,
  };
}

export function parseBackupEnvelope(raw) {
  let parsed = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return { ok: false, error: "Invalid JSON file." };
    }
  }
  if (!isPlainObject(parsed)) {
    return { ok: false, error: "Backup file must be a JSON object." };
  }
  if (parsed.app && parsed.app !== "sakina-by-nurway" && parsed.app !== "sakina") {
    return { ok: false, error: "This file is not a Sakina backup." };
  }
  if (!isPlainObject(parsed.entities)) {
    return { ok: false, error: "Backup file is missing saved records." };
  }

  const entities = {};
  let totalRecords = 0;
  for (const name of ENTITY_NAMES) {
    const source = parsed.entities[name];
    if (source !== undefined && !Array.isArray(source)) {
      return { ok: false, error: `Invalid records section: ${name}.` };
    }
    const normalized = (source || [])
      .map((row, idx) => normalizeEntityRow(name, row, `import-${name.toLowerCase()}-${Date.now()}-${idx}`))
      .filter(Boolean);
    entities[name] = normalized;
    totalRecords += normalized.length;
  }

  const validThemes = new Set(["light", "dark", "amoled"]);
  const theme = typeof parsed.theme === "string" && validThemes.has(parsed.theme) ? parsed.theme : null;
  const prefs = isPlainObject(parsed.prefs) ? parsed.prefs : null;

  return {
    ok: true,
    data: {
      schemaVersion: Number(parsed.schemaVersion) || 1,
      exportedAt: typeof parsed.exportedAt === "string" ? parsed.exportedAt : null,
      theme,
      prefs,
      entities,
      totalRecords,
    },
  };
}

export function flattenLegacyEntities(rawMap) {
  if (!isPlainObject(rawMap)) return [];
  const seen = new Set();
  const output = [];
  for (const name of ENTITY_NAMES) {
    const rows = Array.isArray(rawMap[name]) ? rawMap[name] : [];
    rows.forEach((row, index) => {
      const normalized = normalizeEntityRow(name, row, `legacy-${name.toLowerCase()}-${index}`);
      if (!normalized) return;
      const key = `${name}:${normalized.id}`;
      if (seen.has(key)) return;
      seen.add(key);
      output.push(normalized);
    });
  }
  return output;
}

export function sortRecords(rows, sort) {
  if (!Array.isArray(rows)) return [];
  if (!sort) return [...rows];
  const desc = String(sort).startsWith("-");
  const field = desc ? String(sort).slice(1) : String(sort);
  return [...rows].sort((left, right) => {
    const a = left?.[field] ?? "";
    const b = right?.[field] ?? "";
    if (a < b) return desc ? 1 : -1;
    if (a > b) return desc ? -1 : 1;
    return 0;
  });
}

export function matchesQuery(row, query = {}) {
  if (!isPlainObject(query)) return true;
  return Object.entries(query).every(([key, value]) => row?.[key] === value);
}

export function formatBytes(bytes, language = "en") {
  const safe = Math.max(0, Number(bytes) || 0);
  if (safe < 1024) return `${safe} ${language === "ar" ? "بايت" : "B"}`;
  if (safe < 1024 * 1024) return `${(safe / 1024).toFixed(1)} ${language === "ar" ? "ك.ب" : "KB"}`;
  return `${(safe / (1024 * 1024)).toFixed(1)} ${language === "ar" ? "م.ب" : "MB"}`;
}
