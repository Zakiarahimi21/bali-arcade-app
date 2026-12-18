import { route, json } from "../../../../lib/http";
import { pool } from "../../../../lib/db";

// Public: shop units nobody has claimed yet (used by the shopkeeper sign-up
// form). Only ids and names are exposed.
export const GET = route({ auth: false }, async () => {
  const { rows } = await pool.query(
    `SELECT s.id, s.store_id, s.name
     FROM mall.stores s
     WHERE s.type = 'shop' AND s.owner_id IS NULL
     ORDER BY s.name`,
  );
  return json({ stores: rows.map((r) => ({ id: r.id, storeId: r.store_id, name: r.name })) });
});
