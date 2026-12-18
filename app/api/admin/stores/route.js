import { route, json, pagination } from "../../../../lib/http";
import { pool } from "../../../../lib/db";

export const GET = route({ roles: ["admin"] }, async ({ request }) => {
  const { size, offset, params } = pagination(request, 25);
  const q = (params.get("q") || "").trim().slice(0, 100);
  const type = ["shop", "facility"].includes(params.get("type")) ? params.get("type") : null;
  const status = params.get("status") || null;
  const owner = params.get("owner"); // "none" | "assigned"

  const where = `($1::text IS NULL OR s.name ILIKE $1 OR s.store_id ILIKE $1 OR s.category ILIKE $1)
                 AND ($2::text IS NULL OR s.type = $2)
                 AND ($3::text IS NULL OR s.status = $3)
                 AND ($4::text IS NULL OR ($4 = 'none' AND s.owner_id IS NULL) OR ($4 = 'assigned' AND s.owner_id IS NOT NULL))`;
  const args = [
    q ? `%${q.replace(/[%_\\]/g, "\\$&")}%` : null,
    type,
    status && status.length < 30 ? status : null,
    ["none", "assigned"].includes(owner) ? owner : null,
  ];

  const [list, total] = await Promise.all([
    pool.query(
      `SELECT s.id, s.store_id, s.name, s.type, s.category, s.status, s.owner_id,
              f.floor_name, u.full_name AS owner_name, u.email AS owner_email,
              (SELECT round(avg(rating), 1) FROM mall.reviews r WHERE r.store_id = s.id) AS rating,
              (SELECT count(*)::int FROM mall.reviews r WHERE r.store_id = s.id) AS review_count
       FROM mall.stores s
       LEFT JOIN mall.floors f ON f.id = s.floor_id
       LEFT JOIN mall.users u ON u.id = s.owner_id
       WHERE ${where}
       ORDER BY s.type, s.name LIMIT $5 OFFSET $6`,
      [...args, size, offset],
    ),
    pool.query(`SELECT count(*)::int AS total FROM mall.stores s WHERE ${where}`, args),
  ]);

  return json({
    total: total.rows[0].total,
    stores: list.rows.map((s) => ({
      id: s.id,
      storeId: s.store_id,
      name: s.name,
      type: s.type,
      category: s.category,
      status: s.status,
      floor: s.floor_name,
      owner: s.owner_id ? { id: s.owner_id, name: s.owner_name, email: s.owner_email } : null,
      rating: s.rating === null ? null : Number(s.rating),
      reviewCount: s.review_count,
    })),
  });
});
