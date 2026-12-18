import { route, HttpError, clientIp, json, parse, readJson } from "../../../../lib/http";
import { pool } from "../../../../lib/db";
import { audit } from "../../../../lib/auth/audit";
import { claimSchema } from "../../../../lib/validation";

// Ask the administrator to assign another unclaimed shop to this account.
export const POST = route({ roles: ["shopkeeper"] }, async ({ request, user }) => {
  const { storeId, message } = parse(claimSchema, await readJson(request));

  const store = await pool.query("SELECT id FROM mall.stores WHERE id = $1 AND type = 'shop' AND owner_id IS NULL", [storeId]);
  if (!store.rows.length) throw new HttpError(400, "That shop is not available to claim.");

  const pending = await pool.query(
    "SELECT count(*)::int AS total FROM mall.store_claims WHERE user_id = $1 AND status = 'pending'",
    [user.id],
  );
  if (pending.rows[0].total >= 5) {
    throw new HttpError(429, "You already have several pending requests. Wait for a decision first.");
  }

  let rows;
  try {
    ({ rows } = await pool.query(
      "INSERT INTO mall.store_claims (user_id, store_id, message) VALUES ($1, $2, $3) RETURNING id",
      [user.id, storeId, message],
    ));
  } catch (error) {
    if (error?.code === "23505") throw new HttpError(409, "You already requested this shop.");
    throw error;
  }
  await audit({ actor: user, action: "shop.claim_requested", targetType: "claim", targetId: rows[0].id, metadata: { storeId }, ip: clientIp(request) });
  return json({ id: rows[0].id }, 201);
});
