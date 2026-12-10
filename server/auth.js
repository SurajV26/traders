import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { promisify } from "node:util";

const COOKIE = "axiom_session";
const SESSION_MS = 12 * 3_600_000;
const ATTEMPT_MS = 15 * 60_000;
const MAX_ATTEMPTS = 8;
const ERROR_LOGIN = "Username or password is incorrect.";
const deriveKey = promisify(scrypt);
const passwordHash = (password, salt) => deriveKey(password, salt, 64, {
  N: 2 ** 17, r: 8, p: 1, maxmem: 160 * 1024 * 1024,
});
const hashToken = (token) => createHash("sha256").update(token).digest("hex");

function sessionToken(header) {
  if (typeof header !== "string") return null;
  const value = header.split(";").map((cookie) => cookie.trim()).find((cookie) => cookie.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  return value && /^[0-9a-f]{64}$/.test(value) ? value : null;
}

function sessionCookie(token, secure) {
  return `${COOKIE}=${token ?? ""}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${token ? SESSION_MS / 1_000 : 0}${secure ? "; Secure" : ""}`;
}

function parseCredentials(body) {
  const username = typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
  const password = body?.password;
  if (!/^[a-z0-9_.-]{3,32}$/.test(username) || typeof password !== "string" || Buffer.byteLength(password) > 256) return null;
  return { username, password };
}

export function openAuth(path, clock = Date.now) {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA busy_timeout = 3500;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS owner (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      username TEXT NOT NULL, salt TEXT NOT NULL, password_hash TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, expires_at INTEGER NOT NULL);
  `);
  const getOwner = db.prepare("SELECT username, salt, password_hash FROM owner WHERE id = 1");
  const saveOwner = db.prepare("INSERT OR IGNORE INTO owner VALUES (1, ?, ?, ?)");
  const getSession = db.prepare("SELECT expires_at FROM sessions WHERE token_hash = ?");
  const newSession = db.prepare("INSERT INTO sessions VALUES (?, ?)");
  const dropSession = db.prepare("DELETE FROM sessions WHERE token_hash = ?");
  const cleanup = db.prepare("DELETE FROM sessions WHERE expires_at <= ?");
  const fakeSalt = randomBytes(16).toString("hex");
  const fakeHash = randomBytes(64);
  let busy = false;
  let attempts = [];

  function session(header) {
    const owner = getOwner.get();
    const token = sessionToken(header);
    const expires = token ? getSession.get(hashToken(token))?.expires_at : null;
    const authenticated = Boolean(owner && expires > clock());
    return {
      authenticated, needsSetup: !owner,
      username: authenticated ? owner.username : null,
    };
  }

  function issue(username, current, secure) {
    const token = randomBytes(32).toString("hex");
    const now = clock();
    cleanup.run(now);
    if (current) dropSession.run(hashToken(current));
    newSession.run(hashToken(token), now + SESSION_MS);
    return { status: 200, data: { authenticated: true, needsSetup: false, username }, cookie: sessionCookie(token, secure) };
  }

  async function authenticate({ header, setup, body, secure }) {
    const credentials = parseCredentials(body);
    if (!credentials || (setup && credentials.password.length < 12)) {
      return { status: 400, error: setup
        ? "Use a 3–32 character username and a password of at least 12 characters."
        : ERROR_LOGIN };
    }
    attempts = attempts.filter((time) => clock() - time < ATTEMPT_MS);
    if (busy || attempts.length >= MAX_ATTEMPTS) return { status: 429, error: "Too many attempts. Try again shortly." };
    const owner = getOwner.get();
    if (setup && owner) return { status: 409, error: "The local login already exists. Sign in." };
    busy = true;
    try {
      const { username, password } = credentials;
      if (setup) {
        const salt = randomBytes(16).toString("hex");
        const hash = await passwordHash(password, salt);
        db.exec("BEGIN IMMEDIATE");
        try {
          if (saveOwner.run(username, salt, hash.toString("hex")).changes === 0) {
            db.exec("ROLLBACK");
            return { status: 409, error: "The local login already exists. Sign in." };
          }
          const result = issue(username, sessionToken(header), secure);
          db.exec("COMMIT");
          attempts = [];
          return result;
        } catch (error) {
          db.exec("ROLLBACK");
          throw error;
        }
      }
      const hash = await passwordHash(password, owner?.salt ?? fakeSalt);
      const valid = timingSafeEqual(hash, owner ? Buffer.from(owner.password_hash, "hex") : fakeHash);
      if (!valid || owner?.username !== username) {
        attempts.push(clock());
        return { status: 401, error: ERROR_LOGIN };
      }
      attempts = [];
      return issue(username, sessionToken(header), secure);
    } finally {
      busy = false;
    }
  }

  function logout(header, secure) {
    const token = sessionToken(header);
    if (token) dropSession.run(hashToken(token));
    return { data: session(null), cookie: sessionCookie(null, secure) };
  }

  return { session, authenticate, logout, close: () => db.close() };
}
