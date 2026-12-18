import { route, json, pagination } from "../../../../lib/http";
import { pool } from "../../../../lib/db";

export const GET = route({ roles: ["admin"] }, async ({ request }) => {
  const { size, offset, params } = pagination(request);
  const status = ["pending", "approved", "rejected"].includes(params.get("status")) ? params.get("status") : "pending";

  const [list, total] = await Promise.all([
    pool.query(
      `SELECT c.id, c.status, c.message, c.review_note, c.created_at, c.reviewed_at,
              u.id AS user_id, u.full_name, u.email, u.business_name, u.phone,
              s.id AS store_pk, s.store_id, s.name AS store_name, s.owner_id,
              r.full_name AS reviewer
       FROM mall.store_claims c
       JOIN mall.users u ON u.id = c.user_id
       JOIN mall.stores s ON s.id = c.store_id
       LEFT JOIN mall.users r ON r.id = c.reviewed_by
       WHERE c.status = $1
       ORDER BY c.created_at ASC LIMIT $2 OFFSET $3`,
      [status, size, offset],
    ),
    pool.query("SELECT count(*)::int AS total FROM mall.store_claims WHERE status = $1", [status]),
  ]);

  return json({
    total: total.rows[0].total,
    claims: list.rows.map((c) => ({
      id: c.id,
      status: c.status,
      message: c.message,
      reviewNote: c.review_note,
      createdAt: c.created_at,
      reviewedAt: c.reviewed_at,
      reviewer: c.reviewer,
      applicant: { id: c.user_id, name: c.full_name, email: c.email, businessName: c.business_name, phone: c.phone },
      store: { id: c.store_pk, storeId: c.store_id, name: c.store_name, alreadyOwned: c.owner_id !== null },
    })),
  });
});
