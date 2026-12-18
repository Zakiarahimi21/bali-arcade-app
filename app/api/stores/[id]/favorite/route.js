import { route, HttpError, json } from "../../../../../lib/http";
import { pool } from "../../../../../lib/db";

async function shopId(storeKey) {
  const { rows } = await pool.query("SELECT id FROM mall.stores WHERE store_id = $1 AND type = 'shop'", [storeKey]);
  if (!rows.length) throw new HttpError(404, "Shop not found.");
  return rows[0].id;
}

export const PUT = route({ roles: ["visitor", "shopkeeper"] }, async ({ params, user }) => {
  await pool.query(
    "INSERT INTO mall.favorites (user_id, store_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
    [user.id, await shopId(params.id)],
  );
  return json({ ok: true });
});

export const DELETE = route({ roles: ["visitor", "shopkeeper"] }, async ({ params, user }) => {
  await pool.query("DELETE FROM mall.favorites WHERE user_id = $1 AND store_id = $2", [user.id, await shopId(params.id)]);
  return json({ ok: true });
});
