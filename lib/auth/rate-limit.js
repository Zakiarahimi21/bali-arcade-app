import { createHash } from "node:crypto";
import { pool } from "../db";
import { HttpError } from "../http";

const WINDOW = "15 minutes";
export const LIMITS = {
  loginPerAccount: 5, // failed sign-ins per email per 15 min before a lockout
  loginPerIp: 30, // failed sign-ins per IP per 15 min
  signupPerIp: 10, // sign-ups per IP per hour
};

// Emails are hashed so the attempts table never holds addresses of people
// who do not have an account.
export const identifierHash = (email) =>
  createHash("sha256").update(String(email).trim().toLowerCase()).digest("hex");

// kind separates counters: 'login' for sign-in, 'password' for password changes.
export async function assertLoginAllowed(identifier, ip, kind = "login") {
  const account = await pool.query(
    `SELECT count(*)::int AS failures, max(created_at) AS last_failure
     FROM mall.auth_attempts
     WHERE kind = $2 AND identifier = $1 AND success = false
       AND created_at > now() - interval '${WINDOW}'`,
    [identifier, kind],
  );
  const { failures, last_failure: lastFailure } = account.rows[0];
  if (failures >= LIMITS.loginPerAccount) {
    const unlockAt = new Date(lastFailure).getTime() + 15 * 60 * 1000;
    const minutes = Math.max(1, Math.ceil((unlockAt - Date.now()) / 60000));
    throw new HttpError(
      429,
      `Too many failed attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
      { retryAfterMinutes: minutes },
    );
  }

  if (ip) {
    const byIp = await pool.query(
      `SELECT count(*)::int AS failures FROM mall.auth_attempts
       WHERE kind = $2 AND ip = $1 AND success = false
         AND created_at > now() - interval '${WINDOW}'`,
      [ip, kind],
    );
    if (byIp.rows[0].failures >= LIMITS.loginPerIp) {
      throw new HttpError(429, "Too many failed attempts from your network. Try again later.");
    }
  }
}

export async function assertSignupAllowed(ip) {
  if (!ip) return;
  const { rows } = await pool.query(
    `SELECT count(*)::int AS total FROM mall.auth_attempts
     WHERE kind = 'signup' AND ip = $1 AND created_at > now() - interval '1 hour'`,
    [ip],
  );
  if (rows[0].total >= LIMITS.signupPerIp) {
    throw new HttpError(429, "Too many sign-ups from your network. Try again later.");
  }
}

export async function recordAttempt(kind, identifier, ip, success) {
  await pool.query(
    "INSERT INTO mall.auth_attempts (kind, identifier, ip, success) VALUES ($1, $2, $3, $4)",
    [kind, identifier, ip, success],
  );
  if (success && kind !== "signup") {
    // A good sign-in clears that account's failure streak.
    await pool.query(
      "DELETE FROM mall.auth_attempts WHERE kind = $2 AND identifier = $1 AND success = false",
      [identifier, kind],
    );
  }
}
