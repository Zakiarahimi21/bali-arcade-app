import { route, clientIp, json } from "../../../../lib/http";
import { audit } from "../../../../lib/auth/audit";
import { listUserSessions, revokeUserSessions } from "../../../../lib/auth/session";

export const GET = route({}, async ({ session, user }) => {
  const sessions = await listUserSessions(user.id);
  return json({
    sessions: sessions.map((item) => ({
      id: item.id,
      current: item.id === session.id,
      createdAt: item.created_at,
      lastSeenAt: item.last_seen_at,
      ip: item.ip,
      userAgent: item.user_agent,
    })),
  });
});

// Sign out of every other device.
export const DELETE = route({}, async ({ request, session, user }) => {
  await revokeUserSessions(user.id, session.id);
  await audit({ actor: user, action: "auth.sessions_revoked", targetType: "user", targetId: user.id, ip: clientIp(request) });
  return json({ ok: true });
});
