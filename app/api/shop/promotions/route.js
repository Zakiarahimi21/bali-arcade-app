import { route, clientIp, json, parse, readJson } from "../../../../lib/http";
import { pool } from "../../../../lib/db";
import { audit } from "../../../../lib/auth/audit";
import { requireOwnedStore } from "../../../../lib/stores";
import { promotionSchema } from "../../../../lib/validation";
import { z } from "zod";

const promotionRow = (p) => ({
  id: p.id,
  storeId: p.store_id,
  storeName: p.store_name,
  title: p.title,
  description: p.description || "",
  discountLabel: p.discount_label || "",
  startsOn: p.starts_on,
  endsOn: p.ends_on || "",
  isActive: p.is_active,
  live: p.live,
});

export const GET = route({ roles: ["shopkeeper"] }, async ({ user }) => {
  const { rows } = await pool.query(
    `SELECT p.id, p.store_id, s.name AS store_name, p.title, p.description, p.discount_label,
            to_char(p.starts_on, 'YYYY-MM-DD') AS starts_on, to_char(p.ends_on, 'YYYY-MM-DD') AS ends_on, p.is_active,
            (p.is_active AND p.starts_on <= current_date AND (p.ends_on IS NULL OR p.ends_on >= current_date)) AS live
     FROM mall.promotions p JOIN mall.stores s ON s.id = p.store_id
     WHERE s.owner_id = $1 ORDER BY live DESC, p.starts_on DESC, p.id DESC`,
    [user.id],
  );
  return json({ promotions: rows.map(promotionRow) });
});

export const POST = route({ roles: ["shopkeeper"] }, async ({ request, user }) => {
  const body = await readJson(request);
  const storeId = parse(z.object({ storeId: z.number().int().positive() }), body).storeId;
  const data = parse(promotionSchema, body);
  await requireOwnedStore(user.id, storeId);

  const { rows } = await pool.query(
    `INSERT INTO mall.promotions (store_id, title, description, discount_label, starts_on, ends_on, is_active, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
    [storeId, data.title, data.description, data.discountLabel, data.startsOn, data.endsOn, data.isActive, user.id],
  );
  await audit({ actor: user, action: "shop.promotion_created", targetType: "promotion", targetId: rows[0].id, ip: clientIp(request) });
  return json({ id: rows[0].id }, 201);
});
