import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { pool } from "../db";
import { cookieName, secureCookies, sessionPolicy } from "./config";

const sha256 = (value) => createHash("sha256").update(value).digest("hex");

function cookieOptions(maxAge) {
  return {
    httpOnly: true, // not readable by scripts (XSS cannot steal it)
    secure: secureCookies(),
    sameSite: "strict", // never sent on cross-site requests
    path: "/",
    maxAge,
  };
}

// A new random token is created on every sign-in, so session fixation is not
// possible. Only its SHA-256 hash is stored, so a database leak does not
// expose usable session cookies.
export async function createSession(user, { ip, userAgent }) {
  const policy = sessionPolicy(user.role);
  const token = randomBytes(32).toString("base64url");

  await pool.query(
    `INSERT INTO mall.sessions
       (user_id, token_hash, expires_at, idle_timeout_seconds, ip, user_agent)
     VALUES ($1, $2, now() + make_interval(secs => $3), $4, $5, $6)`,
    [user.id, sha256(token), policy.absolute, policy.idle, ip, userAgent],
  );

  const jar = await cookies();
  jar.set(cookieName(), token, cookieOptions(policy.absolute));
  return token;
}

function publicUser(row) {
  return {
    id: row.user_id,
    email: row.email,
    username: row.username,
    fullName: row.full_name || row.username,
    role: row.role,
    phone: row.phone,
    businessName: row.business_name,
    createdAt: row.user_created_at,
    lastLoginAt: row.last_login_at,
  };
}

// Resolve the signed-in user for this request (or null). Checks revocation,
// absolute expiry, idle timeout and that the account is still active.
export const getSession = cache(async () => {
  const jar = await cookies();
  const token = jar.get(cookieName())?.value;
  if (!token || token.length > 100) return null;

  const { rows } = await pool.query(
    `SELECT s.id, s.last_seen_at, s.expires_at, s.idle_timeout_seconds,
            u.id AS user_id, u.email, u.username, u.full_name, u.role, u.status,
            u.phone, u.business_name, u.created_at AS user_created_at, u.last_login_at,
            EXTRACT(EPOCH FROM (now() - s.last_seen_at)) AS idle_seconds,
            s.expires_at > now() AS unexpired
     FROM mall.sessions s
     JOIN mall.users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.revoked_at IS NULL`,
    [sha256(token)],
  );
  const row = rows[0];
  if (!row) return null;

  const idleExpired = Number(row.idle_seconds) > row.idle_timeout_seconds;
  if (!row.unexpired || idleExpired || row.status !== "active") {
    await pool.query("UPDATE mall.sessions SET revoked_at = now() WHERE id = $1", [row.id]);
    return null;
  }

  // Slide the idle window, but not on every single request.
  if (Number(row.idle_seconds) > 60) {
    await pool.query("UPDATE mall.sessions SET last_seen_at = now() WHERE id = $1", [row.id]);
  }

  return { id: row.id, token, user: publicUser(row) };
});

// Per-session CSRF token. It is an HMAC of the secret cookie value, so a
// page can hand it to scripts without exposing the cookie itself.
export function csrfTokenFor(session) {
  return createHmac("sha256", session.token).update("bali-csrf-v1").digest("base64url");
}

export function verifyCsrf(session, supplied) {
  if (typeof supplied !== "string" || !supplied) return false;
  const expected = Buffer.from(csrfTokenFor(session));
  const actual = Buffer.from(supplied);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export async function destroyCurrentSession() {
  const jar = await cookies();
  const token = jar.get(cookieName())?.value;
  if (token) {
    await pool.query(
      "UPDATE mall.sessions SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL",
      [sha256(token)],
    );
  }
  jar.set(cookieName(), "", cookieOptions(0));
}

// Sign a user out everywhere (password change, suspension, deletion...).
export async function revokeUserSessions(userId, exceptSessionId = null, client = pool) {
  await client.query(
    `UPDATE mall.sessions SET revoked_at = now()
     WHERE user_id = $1 AND revoked_at IS NULL AND ($2::uuid IS NULL OR id <> $2)`,
    [userId, exceptSessionId],
  );
}

export async function listUserSessions(userId) {
  const { rows } = await pool.query(
    `SELECT id, created_at, last_seen_at, ip, user_agent
     FROM mall.sessions
     WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > now()
     ORDER BY last_seen_at DESC LIMIT 20`,
    [userId],
  );
  return rows;
}

// Housekeeping, run opportunistically at sign-in.
export async function purgeOldAuthData() {
  await pool.query(
    "DELETE FROM mall.sessions WHERE (expires_at < now() - interval '1 day') OR (revoked_at < now() - interval '7 days')",
  );
  await pool.query("DELETE FROM mall.auth_attempts WHERE created_at < now() - interval '2 days'");
}
