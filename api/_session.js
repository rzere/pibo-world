/**
 * Signed session cookies. The auth function and the class function do not
 * share memory or /tmp on Vercel, so a session written only into the class
 * store is invisible to the other route. The cookie carries the session and
 * is checked with HMAC on every request.
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { SESSION_MS } from "./_auth.js";

function sessionSecret() {
  const explicit = String(process.env.PIBO_SESSION_SECRET || "").trim();
  if (explicit) return explicit;
  const blob = String(process.env.BLOB_READ_WRITE_TOKEN || "").trim();
  if (blob) return blob;
  if (process.env.VERCEL) {
    const deployment = String(process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_URL || "").trim();
    if (deployment) return `pibo-session:${deployment}`;
  }
  return "pibo-local-session";
}

function encode(value) {
  return Buffer.from(value).toString("base64url");
}

function decode(value) {
  return Buffer.from(String(value || ""), "base64url").toString("utf8");
}

function sign(body) {
  return createHmac("sha256", sessionSecret()).update(body).digest("base64url");
}

function safeEqual(left, right) {
  const a = Buffer.from(String(left || ""));
  const b = Buffer.from(String(right || ""));
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function mintSession(role, accountId, now = Date.now()) {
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
  return { token: `${body}.${sign(body)}`, session };
}

export function readSignedSession(token, now = Date.now()) {
  const raw = String(token || "");
  const dot = raw.lastIndexOf(".");
  if (dot <= 0 || dot === raw.length - 1) return null;
  const body = raw.slice(0, dot);
  const mac = raw.slice(dot + 1);
  if (!safeEqual(mac, sign(body))) return null;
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
