import { route, HttpError, clientIp, json, parse, readJson } from "../../../../../lib/http";
import { pool } from "../../../../../lib/db";
import { audit } from "../../../../../lib/auth/audit";
import { reviewSchema } from "../../../../../lib/validation";

async function reviewableStore(storeKey, user) {
  const { rows } = await pool.query(
    "SELECT id, owner_id FROM mall.stores WHERE store_id = $1 AND type = 'shop'",
    [storeKey],
  );
  const store = rows[0];
  if (!store) throw new HttpError(404, "Shop not found.");
  if (store.owner_id === user.id) throw new HttpError(403, "You cannot review your own shop.");
  return store;
}

// Create or update the signed-in user's review (one per shop).
export const PUT = route({ roles: ["visitor", "shopkeeper"] }, async ({ request, params, user }) => {
  const data = parse(reviewSchema, await readJson(request));
  const store = await reviewableStore(params.id, user);
  await pool.query(
    `INSERT INTO mall.reviews (store_id, user_id, rating, comment)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, store_id) DO UPDATE SET rating = EXCLUDED.rating, comment = EXCLUDED.comment, updated_at = now()`,
    [store.id, user.id, data.rating, data.comment],
  );
  await audit({ actor: user, action: "review.saved", targetType: "store", targetId: store.id, ip: clientIp(request) });
  return json({ ok: true });
});

export const DELETE = route({ roles: ["visitor", "shopkeeper"] }, async ({ request, params, user }) => {
  const store = await reviewableStore(params.id, user);
  await pool.query("DELETE FROM mall.reviews WHERE store_id = $1 AND user_id = $2", [store.id, user.id]);
  await audit({ actor: user, action: "review.removed", targetType: "store", targetId: store.id, ip: clientIp(request) });
  return json({ ok: true });
});
