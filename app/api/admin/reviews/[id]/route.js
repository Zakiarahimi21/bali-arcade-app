import { route, HttpError, clientIp, intParam, json } from "../../../../../lib/http";
import { pool } from "../../../../../lib/db";
import { audit } from "../../../../../lib/auth/audit";

export const DELETE = route({ roles: ["admin"] }, async ({ request, params, user }) => {
  const id = intParam(params.id);
  const { rows } = await pool.query("DELETE FROM mall.reviews WHERE id = $1 RETURNING store_id, user_id", [id]);
  if (!rows.length) throw new HttpError(404, "Review not found.");
  await audit({
    actor: user,
    action: "admin.review_deleted",
    targetType: "review",
    targetId: id,
    metadata: { storeId: rows[0].store_id, authorId: rows[0].user_id },
    ip: clientIp(request),
  });
  return json({ ok: true });
});
