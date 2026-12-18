import { route, HttpError, clientIp, intParam, json, parse, readJson } from "../../../../../../lib/http";
import { pool } from "../../../../../../lib/db";
import { audit } from "../../../../../../lib/auth/audit";
import { replySchema } from "../../../../../../lib/validation";

const OWNED = "id = $1 AND store_id IN (SELECT id FROM mall.stores WHERE owner_id = $2)";

export const PUT = route({ roles: ["shopkeeper"] }, async ({ request, params, user }) => {
  const id = intParam(params.id);
  const { reply } = parse(replySchema, await readJson(request));
  const { rowCount } = await pool.query(
    `UPDATE mall.reviews SET owner_reply = $3, owner_replied_at = now() WHERE ${OWNED}`,
    [id, user.id, reply],
  );
  if (!rowCount) throw new HttpError(404, "Review not found.");
  await audit({ actor: user, action: "review.replied", targetType: "review", targetId: id, ip: clientIp(request) });
  return json({ ok: true });
});

export const DELETE = route({ roles: ["shopkeeper"] }, async ({ request, params, user }) => {
  const id = intParam(params.id);
  const { rowCount } = await pool.query(
    `UPDATE mall.reviews SET owner_reply = NULL, owner_replied_at = NULL WHERE ${OWNED}`,
    [id, user.id],
  );
  if (!rowCount) throw new HttpError(404, "Review not found.");
  await audit({ actor: user, action: "review.reply_removed", targetType: "review", targetId: id, ip: clientIp(request) });
  return json({ ok: true });
});
