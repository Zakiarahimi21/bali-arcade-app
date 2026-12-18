import { route, json } from "../../../lib/http";
import { pool } from "../../../lib/db";

export const GET = route({ roles: ["visitor", "shopkeeper"] }, async ({ user }) => {
  const { rows } = await pool.query(
    `SELECT s.store_id, s.name, s.category, s.status, f.floor_name
     FROM mall.favorites v
     JOIN mall.stores s ON s.id = v.store_id
     LEFT JOIN mall.floors f ON f.id = s.floor_id
     WHERE v.user_id = $1 ORDER BY v.created_at DESC`,
    [user.id],
  );
  return json({
    favorites: rows.map((s) => ({ storeId: s.store_id, name: s.name, category: s.category, status: s.status, floor: s.floor_name })),
  });
});
