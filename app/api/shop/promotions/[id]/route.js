import { route, HttpError, clientIp, intParam, json, parse, readJson } from "../../../../../lib/http";
import { pool } from "../../../../../lib/db";
import { audit } from "../../../../../lib/auth/audit";
import { promotionSchema } from "../../../../../lib/validation";

const OWNED = "id = $1 AND store_id IN (SELECT id FROM mall.stores WHERE owner_id = $2)";

export const PUT = route({ roles: ["shopkeeper"] }, async ({ request, params, user }) => {
  const id = intParam(params.id);
  const data = parse(promotionSchema, await readJson(request));
  const { rowCount } = await pool.query(
    `UPDATE mall.promotions
     SET title = $3, description = $4, discount_label = $5, starts_on = $6, ends_on = $7, is_active = $8
     WHERE ${OWNED}`,
    [id, user.id, data.title, data.description, data.discountLabel, data.startsOn, data.endsOn, data.isActive],
  );
  if (!rowCount) throw new HttpError(404, "Promotion not found.");
  await audit({ actor: user, action: "shop.promotion_updated", targetType: "promotion", targetId: id, ip: clientIp(request) });
  return json({ ok: true });
});

export const DELETE = route({ roles: ["shopkeeper"] }, async ({ request, params, user }) => {
  const id = intParam(params.id);
  const { rowCount } = await pool.query(`DELETE FROM mall.promotions WHERE ${OWNED}`, [id, user.id]);
  if (!rowCount) throw new HttpError(404, "Promotion not found.");
  await audit({ actor: user, action: "shop.promotion_deleted", targetType: "promotion", targetId: id, ip: clientIp(request) });
  return json({ ok: true });
});
