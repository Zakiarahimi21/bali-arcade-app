import { route, HttpError, clientIp, intParam, json } from "../../../../../../lib/http";
import { pool } from "../../../../../../lib/db";
import { audit } from "../../../../../../lib/auth/audit";
import { revokeUserSessions } from "../../../../../../lib/auth/session";

// Force a user to sign in again on every device.
export const DELETE = route({ roles: ["admin"] }, async ({ request, params, user }) => {
  const id = intParam(params.id);
  const { rows } = await pool.query("SELECT id, role FROM mall.users WHERE id = $1", [id]);
  if (!rows.length) throw new HttpError(404, "User not found.");
  if (rows[0].role === "admin" && id !== user.id) {
    throw new HttpError(403, "Administrator accounts can only be managed from the server.");
  }
  await revokeUserSessions(id);
  await audit({ actor: user, action: "admin.sessions_revoked", targetType: "user", targetId: id, ip: clientIp(request) });
  return json({ ok: true });
});
