import { route, HttpError, intParam, json } from "../../../../../lib/http";
import { pool } from "../../../../../lib/db";

// Withdraw a pending request.
export const DELETE = route({ roles: ["shopkeeper"] }, async ({ params, user }) => {
  const id = intParam(params.id);
  const { rowCount } = await pool.query(
    "DELETE FROM mall.store_claims WHERE id = $1 AND user_id = $2 AND status = 'pending'",
    [id, user.id],
  );
  if (!rowCount) throw new HttpError(404, "Request not found.");
  return json({ ok: true });
});
