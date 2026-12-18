import { route, json, pagination } from "../../../../lib/http";
import { pool } from "../../../../lib/db";

export const GET = route({ roles: ["admin"] }, async ({ request }) => {
  const { size, offset, params } = pagination(request);
  const rating = Number.parseInt(params.get("rating") || "", 10);
  const q = (params.get("q") || "").trim().slice(0, 100);
  const args = [
    rating >= 1 && rating <= 5 ? rating : null,
    q ? `%${q.replace(/[%_\\]/g, "\\$&")}%` : null,
  ];
  const where = `($1::int IS NULL OR r.rating = $1)
                 AND ($2::text IS NULL OR r.comment ILIKE $2 OR s.name ILIKE $2 OR u.full_name ILIKE $2)`;

  const [list, total] = await Promise.all([
    pool.query(
      `SELECT r.id, r.rating, r.comment, r.owner_reply, r.created_at,
              s.name AS store_name, s.store_id, u.full_name, u.email
       FROM mall.reviews r
       JOIN mall.stores s ON s.id = r.store_id
       JOIN mall.users u ON u.id = r.user_id
       WHERE ${where} ORDER BY r.created_at DESC LIMIT $3 OFFSET $4`,
      [...args, size, offset],
    ),
    pool.query(
      `SELECT count(*)::int AS total FROM mall.reviews r
       JOIN mall.stores s ON s.id = r.store_id
       JOIN mall.users u ON u.id = r.user_id WHERE ${where}`,
      args,
    ),
  ]);

  return json({
    total: total.rows[0].total,
    reviews: list.rows.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      ownerReply: r.owner_reply,
      createdAt: r.created_at,
      store: { name: r.store_name, storeId: r.store_id },
      author: { name: r.full_name, email: r.email },
    })),
  });
});
