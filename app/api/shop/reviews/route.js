import { route, json, pagination } from "../../../../lib/http";
import { pool } from "../../../../lib/db";

export const GET = route({ roles: ["shopkeeper"] }, async ({ request, user }) => {
  const { size, offset, params } = pagination(request);
  const unanswered = params.get("filter") === "unanswered";
  const where = "s.owner_id = $1 AND ($2::boolean = false OR r.owner_reply IS NULL)";

  const [list, summary, total] = await Promise.all([
    pool.query(
      `SELECT r.id, r.rating, r.comment, r.owner_reply, r.owner_replied_at, r.created_at,
              s.name AS store_name, u.full_name
       FROM mall.reviews r
       JOIN mall.stores s ON s.id = r.store_id
       JOIN mall.users u ON u.id = r.user_id
       WHERE ${where} ORDER BY r.created_at DESC LIMIT $3 OFFSET $4`,
      [user.id, unanswered, size, offset],
    ),
    pool.query(
      `SELECT COALESCE(round(avg(r.rating), 2), 0) AS average, count(*)::int AS total,
              count(*) FILTER (WHERE r.owner_reply IS NULL)::int AS unanswered
       FROM mall.reviews r JOIN mall.stores s ON s.id = r.store_id WHERE s.owner_id = $1`,
      [user.id],
    ),
    pool.query(
      `SELECT count(*)::int AS total FROM mall.reviews r JOIN mall.stores s ON s.id = r.store_id WHERE ${where}`,
      [user.id, unanswered],
    ),
  ]);

  const sum = summary.rows[0];
  return json({
    total: total.rows[0].total,
    summary: { average: Number(sum.average), total: sum.total, unanswered: sum.unanswered },
    reviews: list.rows.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      ownerReply: r.owner_reply,
      ownerRepliedAt: r.owner_replied_at,
      createdAt: r.created_at,
      storeName: r.store_name,
      // Only the first name is shown to shop owners.
      author: String(r.full_name || "Visitor").split(" ")[0],
    })),
  });
});
