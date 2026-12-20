/**
 * Signed session cookies. The auth function and the class function do not
 * share memory or /tmp on Vercel, so a session written only into the class
 * store is invisible to the other route. The cookie carries the session and
 * is checked with HMAC on every request.
 *
 * The HMAC key must be a private server secret. Public values such as the
 * deployment hostname are never used.
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SESSION_MS } from "./_auth.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const LOCAL_SECRET_PATH = path.join(ROOT, ".pibo-session-secret");
const MIN_SECRET_LENGTH = 32;
let cachedLocalSecret = "";

function usableSecret(value) {
  const secret = String(value || "").trim();
  return secret.length >= MIN_SECRET_LENGTH ? secret : "";
}

function localSecret() {
  if (cachedLocalSecret) return cachedLocalSecret;
  try {
    const existing = usableSecret(readFileSync(LOCAL_SECRET_PATH, "utf8"));
    if (existing) {
      cachedLocalSecret = existing;
      return cachedLocalSecret;
    }
  } catch {
    // create a private local secret below
  }
  const created = randomBytes(32).toString("hex");
  try {
    writeFileSync(LOCAL_SECRET_PATH, `${created}\n`, { mode: 0o600 });
  } catch {
    // If the file cannot be written, keep the process-only secret.
  }
  cachedLocalSecret = created;
  return cachedLocalSecret;
}

function derivedFromAnthropic() {
  const apiKey = String(process.env.ANTHROPIC_API_KEY || "").trim();
  if (!apiKey) return "";
  return createHmac("sha256", apiKey).update("pibo-world session signing v1").digest("hex");
}

export function sessionSecret() {
  const explicit = usableSecret(process.env.PIBO_SESSION_SECRET);
  if (explicit) return explicit;
  const derived = derivedFromAnthropic();
  if (derived) return derived;
  if (process.env.VERCEL) return "";
  return localSecret();
}

function encode(value) {
  return Buffer.from(value).toString("base64url");
}

function decode(value) {
  return Buffer.from(String(value || ""), "base64url").toString("utf8");
}

function sign(body, secret) {
  return createHmac("sha256", secret).update(body).digest("base64url");
}

function safeEqual(left, right) {
  const a = Buffer.from(String(left || ""));
  const b = Buffer.from(String(right || ""));
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function mintSession(role, accountId, now = Date.now()) {
  const secret = sessionSecret();
  if (!secret) {
    throw new Error("No private session signing secret is configured.");
  }
  const session = {
    role,
    accountId,
    expiresAt: now + SESSION_MS,
    nonce: randomBytes(16).toString("hex"),
  };
  const body = encode(JSON.stringify({
    r: session.role,
    a: session.accountId,
    e: session.expiresAt,
    n: session.nonce,
  }));
  return { token: `${body}.${sign(body, secret)}`, session };
}

export function readSignedSession(token, now = Date.now()) {
  const secret = sessionSecret();
  if (!secret) return null;
  const raw = String(token || "");
  const dot = raw.lastIndexOf(".");
  if (dot <= 0 || dot === raw.length - 1) return null;
  const body = raw.slice(0, dot);
  const mac = raw.slice(dot + 1);
  if (!safeEqual(mac, sign(body, secret))) return null;
  let payload;
  try {
    payload = JSON.parse(decode(body));
  } catch {
    return null;
  }
  const role = payload?.r === "teacher" || payload?.r === "student" ? payload.r : "";
  const accountId = String(payload?.a || "");
  const expiresAt = Number(payload?.e);
  if (!role || !accountId || !Number.isFinite(expiresAt) || expiresAt <= now) return null;
  return { role, accountId, expiresAt, token: raw };
}

export function revokeSession(data, token) {
  const value = String(token || "");
  if (!value) return;
  data.revokedSessions ||= [];
  if (!data.revokedSessions.includes(value)) data.revokedSessions.push(value);
  if (data.revokedSessions.length > 200) {
    data.revokedSessions.splice(0, data.revokedSessions.length - 200);
  }
  data.sessions = (data.sessions || []).filter((item) => item.token !== value);
}

export function isRevokedSession(data, token) {
  return !!token && (data?.revokedSessions || []).includes(token);
}
