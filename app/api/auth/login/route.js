import { route, HttpError, clientIp, json, parse, readJson, userAgent } from "../../../../lib/http";
import { pool } from "../../../../lib/db";
import { audit } from "../../../../lib/auth/audit";
import { DUMMY_HASH, hashPassword, needsRehash, verifyPassword } from "../../../../lib/auth/password.mjs";
import { assertLoginAllowed, identifierHash, recordAttempt } from "../../../../lib/auth/rate-limit";
import { createSession, purgeOldAuthData } from "../../../../lib/auth/session";
import { safeNext } from "../../../../lib/auth/config";
import { loginSchema } from "../../../../lib/validation";

const GENERIC = "Incorrect email or password.";

export const POST = route({ auth: false }, async ({ request }) => {
  const ip = clientIp(request);
  const body = await readJson(request);
  const { email, password } = parse(loginSchema, body);
  const identifier = identifierHash(email);

  await assertLoginAllowed(identifier, ip);

  const { rows } = await pool.query(
    `SELECT id, email, role, status, password_hash
     FROM mall.users WHERE lower(email) = $1`,
    [email],
  );
  const user = rows[0];

  // Always run one scrypt verification, even for unknown emails, so timing
  // does not reveal which accounts exist.
  const valid = await verifyPassword(password, user?.password_hash ?? DUMMY_HASH);

  if (!user || !valid) {
    await recordAttempt("login", identifier, ip, false);
    if (user) {
      await audit({ actor: user, action: "auth.login_failed", targetType: "user", targetId: user.id, ip });
    }
    throw new HttpError(401, GENERIC);
  }
  if (user.status !== "active") {
    throw new HttpError(403, "This account has been suspended. Contact the mall administrator.");
  }

  await recordAttempt("login", identifier, ip, true);

  if (needsRehash(user.password_hash)) {
    await pool.query("UPDATE mall.users SET password_hash = $1 WHERE id = $2", [
      await hashPassword(password),
      user.id,
    ]);
  }
  await pool.query("UPDATE mall.users SET last_login_at = now() WHERE id = $1", [user.id]);
  await createSession(user, { ip, userAgent: userAgent(request) });
  await audit({ actor: user, action: "auth.login", targetType: "user", targetId: user.id, ip });
  if (Math.random() < 0.02) purgeOldAuthData().catch((error) => console.error(error));

  return json({ redirect: safeNext(body?.next, user.role) });
});
