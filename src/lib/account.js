// Accounts, sessions, and saved records live in this browser. Nothing here calls a hosted backend.

const ACCOUNTS_KEY = "sakina.accounts";
const SESSION_KEY = "sakina.session";
const RESETS_KEY = "sakina.resets";
const ENTITIES_KEY = "sakina.entities";

const isBrowser = () => typeof window !== "undefined";

function readJson(key, fallback) {
  if (!isBrowser()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  if (!isBrowser()) return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

function fail(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

const PBKDF2_ITERATIONS = 210000;
const MIN_PASSWORD_LENGTH = 8;

function toHex(buffer) {
  return [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return toHex(digest);
}

// Legacy scheme (pre-hardening records): single SHA-256 of salt:password.
async function hashPasswordLegacy(password, salt) {
  return sha256Hex(`${salt}:${password}`);
}

async function hashPassword(password, salt) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: PBKDF2_ITERATIONS },
    key,
    256
  );
  return toHex(bits);
}

function safeEqual(a, b) {
  const left = String(a ?? "");
  const right = String(b ?? "");
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i += 1) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return diff === 0;
}

async function verifyPassword(password, user) {
  if (user.kdf === "pbkdf2-sha256") {
    const hash = await hashPassword(password, user.salt);
    return safeEqual(hash, user.passwordHash);
  }
  const hash = await hashPasswordLegacy(password, user.salt);
  return safeEqual(hash, user.passwordHash);
}

// Session and reset tokens are stored only as SHA-256 hashes, never in cleartext
// next to the password hash. Legacy records kept a plaintext `token`; those are
// accepted once and migrated on use.
async function hashToken(token) {
  return sha256Hex(`sakina-token:${token}`);
}

const ATTEMPTS_KEY = "sakina.loginAttempts";

function readAttempts() {
  return readJson(ATTEMPTS_KEY, {});
}

function recordFailedAttempt(email) {
  const attempts = readAttempts();
  const entry = attempts[email] || { count: 0, until: 0 };
  entry.count += 1;
  entry.until = Date.now() + Math.min(30000, 250 * 2 ** entry.count);
  attempts[email] = entry;
  writeJson(ATTEMPTS_KEY, attempts);
}

function clearAttempts(email) {
  const attempts = readAttempts();
  if (!(email in attempts)) return;
  delete attempts[email];
  writeJson(ATTEMPTS_KEY, attempts);
}

function assertNotThrottled(email) {
  const entry = readAttempts()[email];
  if (entry && entry.until > Date.now()) {
    throw fail("Invalid email or password", 401);
  }
}

function publicUser(user) {
  return { id: user.id, email: user.email, full_name: user.full_name, role: user.role || "user" };
}

function sessionToken() {
  return isBrowser() ? window.localStorage.getItem(SESSION_KEY) : null;
}

async function findSessionUser() {
  const token = sessionToken();
  if (!token) return null;
  const accounts = readJson(ACCOUNTS_KEY, []);
  const tokenHash = await hashToken(token);
  const byHash = accounts.find((item) => item.tokenHash && safeEqual(item.tokenHash, tokenHash));
  if (byHash) return byHash;
  // Legacy record with a plaintext token: accept it for this session only.
  // The next login/register/reset rewrites the record without the plaintext.
  return accounts.find((item) => item.token && safeEqual(item.token, token)) || null;
}

async function persistUser(updated) {
  writeJson(
    ACCOUNTS_KEY,
    readJson(ACCOUNTS_KEY, []).map((item) => {
      if (item.id !== updated.id) return item;
      const { token: _legacyToken, ...rest } = updated;
      return rest;
    })
  );
}

function sortRows(rows, sort) {
  if (!sort) return rows;
  const desc = String(sort).startsWith("-");
  const field = desc ? String(sort).slice(1) : String(sort);
  return [...rows].sort((left, right) => {
    const a = left[field] ?? "";
    const b = right[field] ?? "";
    if (a < b) return desc ? 1 : -1;
    if (a > b) return desc ? -1 : 1;
    return 0;
  });
}

let entityMutex = Promise.resolve();
function withEntityLock(fn) {
  const run = () => fn();
  const next = entityMutex.then(run, run);
  entityMutex = next.catch(() => {});
  return next;
}

function entityApi(name) {
  const owned = async () => {
    const user = await findSessionUser();
    if (!user) throw fail("Sign in to save this.", 401);
    const rows = readJson(ENTITIES_KEY, {})[name] || [];
    return { user, rows: rows.filter((row) => row.created_by_id === user.id) };
  };

  const saveAll = (user, nextRows) => {
    const all = readJson(ENTITIES_KEY, {});
    const others = (all[name] || []).filter((row) => !user || row.created_by_id !== user.id);
    all[name] = [...others, ...nextRows];
    writeJson(ENTITIES_KEY, all);
  };

  return {
    async list({ sort, limit } = {}) {
      let rows = sortRows((await owned()).rows, sort);
      if (limit) rows = rows.slice(0, limit);
      return rows;
    },
    async filter(query = {}, options = {}) {
      let rows = (await owned()).rows.filter((row) =>
        Object.entries(query).every(([key, value]) => row[key] === value)
      );
      rows = sortRows(rows, options.sort);
      if (options.limit) rows = rows.slice(0, options.limit);
      return rows;
    },
    create(data) {
      return withEntityLock(async () => {
        const { user, rows } = await owned();
        const now = new Date().toISOString();
        const row = {
          ...data,
          id: crypto.randomUUID(),
          created_by_id: user.id,
          created_date: now,
          updated_date: now,
        };
        saveAll(user, [...rows, row]);
        return row;
      });
    },
    update(id, data) {
      return withEntityLock(async () => {
        const { user, rows } = await owned();
        const current = rows.find((row) => row.id === id);
        if (!current) throw fail("Record not found.", 404);
        // Ownership and identity fields are never caller-writable (mass-assignment guard).
        const { id: _id, created_by_id: _owner, created_date: _created, ...patch } = data || {};
        const next = { ...current, ...patch, id, created_by_id: current.created_by_id, updated_date: new Date().toISOString() };
        saveAll(user, rows.map((row) => (row.id === id ? next : row)));
        return next;
      });
    },
    delete(id) {
      return withEntityLock(async () => {
        const { user, rows } = await owned();
        saveAll(user, rows.filter((row) => row.id !== id));
        return { id };
      });
    },
    deleteMany(query = {}) {
      return withEntityLock(async () => {
        const { user, rows } = await owned();
        const keep = rows.filter((row) => !Object.entries(query).every(([key, value]) => row[key] === value));
        saveAll(user, keep);
        return { deleted: rows.length - keep.length };
      });
    },
  };
}

export const account = {
  auth: {
    hasToken() {
      return Boolean(sessionToken());
    },
    setToken(token) {
      if (!isBrowser()) return;
      if (token) window.localStorage.setItem(SESSION_KEY, token);
      else window.localStorage.removeItem(SESSION_KEY);
    },
    async me() {
      const user = await findSessionUser();
      if (!user) throw fail("Unauthorized", 401);
      return publicUser(user);
    },
    async login(email, password) {
      const normalized = normalizeEmail(email);
      assertNotThrottled(normalized);
      const user = readJson(ACCOUNTS_KEY, []).find((item) => item.email === normalized);
      if (!user) {
        // Hash anyway so unknown emails cost the same effort as known ones.
        await hashPassword(String(password || ""), "unknown-account");
        recordFailedAttempt(normalized);
        throw fail("Invalid email or password", 401);
      }
      if (!(await verifyPassword(password, user))) {
        recordFailedAttempt(normalized);
        throw fail("Invalid email or password", 401);
      }
      clearAttempts(normalized);
      const token = crypto.randomUUID();
      const migrated = { ...user, tokenHash: await hashToken(token) };
      if (user.kdf !== "pbkdf2-sha256") {
        // Legacy SHA-256 record: upgrade to PBKDF2 now that the password is proven.
        const salt = crypto.randomUUID();
        migrated.salt = salt;
        migrated.kdf = "pbkdf2-sha256";
        migrated.passwordHash = await hashPassword(password, salt);
      }
      delete migrated.token;
      await persistUser(migrated);
      this.setToken(token);
      return { access_token: token };
    },
    async register({ email, password }) {
      const normalized = normalizeEmail(email);
      if (!normalized.includes("@")) throw fail("Enter a valid email address.");
      if (!password || password.length < MIN_PASSWORD_LENGTH)
        throw fail(`Use a password of at least ${MIN_PASSWORD_LENGTH} characters.`);
      const accounts = readJson(ACCOUNTS_KEY, []);
      if (accounts.some((item) => item.email === normalized)) {
        throw fail("An account with that email already exists.");
      }
      const salt = crypto.randomUUID();
      const token = crypto.randomUUID();
      const user = {
        id: crypto.randomUUID(),
        email: normalized,
        full_name: normalized.split("@")[0],
        role: "user",
        salt,
        kdf: "pbkdf2-sha256",
        passwordHash: await hashPassword(password, salt),
        tokenHash: await hashToken(token),
      };
      writeJson(ACCOUNTS_KEY, [...accounts, user]);
      this.setToken(token);
      return { access_token: token };
    },
    async verifyOtp() {
      throw fail("Email codes are not used. Sign in with your email and password.");
    },
    async resendOtp() {
      throw fail("Email codes are not used. Sign in with your email and password.");
    },
    async resetPasswordRequest(email) {
      const normalized = normalizeEmail(email);
      const user = readJson(ACCOUNTS_KEY, []).find((item) => item.email === normalized);
      const resetToken = crypto.randomUUID();
      const resets = readJson(RESETS_KEY, []).filter((item) => item.email !== normalized);
      if (!user) {
        writeJson(RESETS_KEY, resets);
        return {};
      }
      resets.push({
        email: normalized,
        resetTokenHash: await hashToken(resetToken),
        expires: Date.now() + 30 * 60 * 1000,
      });
      writeJson(RESETS_KEY, resets);
      return { resetToken };
    },
    async resetPassword({ resetToken, newPassword }) {
      if (!newPassword || newPassword.length < MIN_PASSWORD_LENGTH)
        throw fail(`Use a password of at least ${MIN_PASSWORD_LENGTH} characters.`);
      const resets = readJson(RESETS_KEY, []);
      const incomingHash = resetToken ? await hashToken(resetToken) : "";
      const match = resets.find((item) => {
        if (!(item.expires > Date.now())) return false;
        if (item.resetTokenHash) return safeEqual(item.resetTokenHash, incomingHash);
        return safeEqual(item.resetToken, resetToken); // legacy plaintext record
      });
      if (!match) throw fail("This reset link is invalid or has expired.");
      const existingUser = readJson(ACCOUNTS_KEY, []).find((item) => item.email === match.email);
      if (!existingUser) {
        writeJson(RESETS_KEY, resets.filter((item) => item !== match));
        throw fail("Account not found.", 404);
      }
      const salt = crypto.randomUUID();
      await persistUser({
        ...existingUser,
        salt,
        kdf: "pbkdf2-sha256",
        passwordHash: await hashPassword(newPassword, salt),
        tokenHash: null,
      });
      writeJson(RESETS_KEY, resets.filter((item) => item !== match));
      clearAttempts(match.email);
      this.setToken(null);
    },
    async deleteAccount() {
      const user = await findSessionUser();
      if (!user) throw fail("Not signed in.", 401);
      await withEntityLock(async () => {
        const all = readJson(ENTITIES_KEY, {});
        const cleaned = {};
        for (const [entityName, rows] of Object.entries(all)) {
          cleaned[entityName] = Array.isArray(rows)
            ? rows.filter((row) => row.created_by_id !== user.id)
            : [];
        }
        writeJson(ENTITIES_KEY, cleaned);
        writeJson(
          ACCOUNTS_KEY,
          readJson(ACCOUNTS_KEY, []).filter((item) => item.id !== user.id)
        );
        writeJson(
          RESETS_KEY,
          readJson(RESETS_KEY, []).filter((item) => item.email !== user.email)
        );
        clearAttempts(user.email);
      });
      this.setToken(null);
    },
    async logout(redirectTo) {
      const token = sessionToken();
      if (token) {
        const tokenHash = await hashToken(token);
        writeJson(
          ACCOUNTS_KEY,
          readJson(ACCOUNTS_KEY, []).map((item) => {
            const isLegacy = item.token && safeEqual(item.token, token);
            const isCurrent = item.tokenHash && safeEqual(item.tokenHash, tokenHash);
            if (!isLegacy && !isCurrent) return item;
            const { token: _legacy, ...rest } = { ...item, tokenHash: null };
            return rest;
          })
        );
        this.setToken(null);
      }
      if (isBrowser() && typeof redirectTo === "string" && redirectTo) {
        window.location.assign(redirectTo);
      }
    },
    redirectToLogin(returnTo) {
      if (!isBrowser()) return;
      const url = new URL("/login", window.location.origin);
      if (returnTo) url.searchParams.set("returnTo", returnTo);
      window.location.assign(url.href);
    },
    loginWithProvider() {
      throw fail("Social sign-in is not available. Use email and password.");
    },
  },
  entities: {
    Bookmark: entityApi("Bookmark"),
    ReadingProgress: entityApi("ReadingProgress"),
    TasbeehLog: entityApi("TasbeehLog"),
  },
  mcp: {
    async getConsentInfo() {
      throw fail("App connections are not available.", 404);
    },
    async respondToConsent() {
      throw fail("App connections are not available.", 404);
    },
  },
};
