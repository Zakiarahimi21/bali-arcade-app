import { route, HttpError, clientIp, json, parse, readJson } from "../../../../lib/http";
import { pool } from "../../../../lib/db";
import { audit } from "../../../../lib/auth/audit";
import { hashPassword, verifyPassword } from "../../../../lib/auth/password.mjs";
import { checkPassword } from "../../../../lib/auth/policy.mjs";
import { assertLoginAllowed, identifierHash, recordAttempt } from "../../../../lib/auth/rate-limit";
import { revokeUserSessions } from "../../../../lib/auth/session";
import { changePasswordSchema } from "../../../../lib/validation";

export const POST = route({}, async ({ request, session, user }) => {
  const { currentPassword, newPassword } = parse(changePasswordSchema, await readJson(request));
  const ip = clientIp(request);
  const identifier = identifierHash(`pw:${user.id}`);
  await assertLoginAllowed(identifier, null, "password");

  const { rows } = await pool.query("SELECT password_hash, email FROM mall.users WHERE id = $1", [user.id]);
  if (!(await verifyPassword(currentPassword, rows[0]?.password_hash))) {
    await recordAttempt("password", identifier, ip, false);
    throw new HttpError(400, "Your current password is incorrect.", {
      fields: { currentPassword: "Your current password is incorrect." },
    });
  }
  if (currentPassword === newPassword) {
    throw new HttpError(400, "Choose a password you have not used before.", {
      fields: { newPassword: "Choose a password you have not used before." },
    });
  }
  const strength = checkPassword(newPassword, { email: rows[0].email, name: user.fullName });
  if (!strength.ok) {
    throw new HttpError(400, strength.errors[0], { fields: { newPassword: strength.errors[0] } });
  }

  await recordAttempt("password", identifier, ip, true);
  await pool.query(
    "UPDATE mall.users SET password_hash = $1, password_changed_at = now() WHERE id = $2",
    [await hashPassword(newPassword), user.id],
  );
  // Every other device is signed out; this one stays signed in.
  await revokeUserSessions(user.id, session.id);
  await audit({ actor: user, action: "auth.password_changed", targetType: "user", targetId: user.id, ip });
  return json({ ok: true });
});
