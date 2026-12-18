import { route, HttpError, clientIp, intParam, json, parse, readJson } from "../../../../../lib/http";
import { pool, withTransaction } from "../../../../../lib/db";
import { audit } from "../../../../../lib/auth/audit";
import { revokeUserSessions } from "../../../../../lib/auth/session";
import { adminUserSchema } from "../../../../../lib/validation";

async function loadTarget(client, id, actor) {
  const { rows } = await client.query("SELECT id, email, role, status FROM mall.users WHERE id = $1 FOR UPDATE", [id]);
  const target = rows[0];
  if (!target) throw new HttpError(404, "User not found.");
  if (target.id === actor.id) throw new HttpError(400, "You cannot change your own account here.");
  if (target.role === "admin") {
    throw new HttpError(403, "Administrator accounts can only be managed from the server (see the README).");
  }
  return target;
}

// Suspend or re-activate an account. Suspending also ends all its sessions.
export const PATCH = route({ roles: ["admin"] }, async ({ request, params, user }) => {
  const id = intParam(params.id);
  const { status } = parse(adminUserSchema, await readJson(request));

  await withTransaction(async (client) => {
    await loadTarget(client, id, user);
    await client.query("UPDATE mall.users SET status = $1 WHERE id = $2", [status, id]);
    if (status === "suspended") await revokeUserSessions(id, null, client);
    await audit(
      {
        actor: user,
        action: status === "suspended" ? "admin.user_suspended" : "admin.user_activated",
        targetType: "user",
        targetId: id,
        ip: clientIp(request),
      },
      client,
    );
  });
  return json({ ok: true });
});

export const DELETE = route({ roles: ["admin"] }, async ({ request, params, user }) => {
  const id = intParam(params.id);
  await withTransaction(async (client) => {
    const target = await loadTarget(client, id, user);
    await client.query("DELETE FROM mall.users WHERE id = $1", [id]);
    await audit(
      { actor: user, action: "admin.user_deleted", targetType: "user", targetId: id, metadata: { email: target.email, role: target.role }, ip: clientIp(request) },
      client,
    );
  });
  return json({ ok: true });
});
