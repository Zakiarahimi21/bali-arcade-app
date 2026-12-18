import { route, clientIp, json } from "../../../../lib/http";
import { audit } from "../../../../lib/auth/audit";
import { destroyCurrentSession } from "../../../../lib/auth/session";

export const POST = route({ auth: false, optionalAuth: true }, async ({ request, user }) => {
  await destroyCurrentSession();
  if (user) {
    await audit({ actor: user, action: "auth.logout", targetType: "user", targetId: user.id, ip: clientIp(request) });
  }
  return json({ ok: true });
});
