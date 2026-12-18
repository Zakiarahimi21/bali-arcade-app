import { route, json, pagination } from "../../../../lib/http";
import { pool } from "../../../../lib/db";

export const GET = route({ roles: ["admin"] }, async ({ request }) => {
  const { size, offset, params } = pagination(request);
  const q = (params.get("q") || "").trim().slice(0, 100);
  const role = ["admin", "shopkeeper", "visitor"].includes(params.get("role")) ? params.get("role") : null;
  const status = ["active", "suspended"].includes(params.get("status")) ? params.get("status") : null;

  const where = `($1::text IS NULL OR u.email ILIKE $1 OR u.full_name ILIKE $1 OR u.business_name ILIKE $1)
                 AND ($2::text IS NULL OR u.role = $2)
                 AND ($3::text IS NULL OR u.status = $3)`;
  const args = [q ? `%${q.replace(/[%_\\]/g, "\\$&")}%` : null, role, status];

  const [list, total] = await Promise.all([
    pool.query(
      `SELECT u.id, u.email, u.full_name, u.role, u.status, u.business_name, u.phone,
              u.created_at, u.last_login_at,
              (SELECT count(*)::int FROM mall.stores s WHERE s.owner_id = u.id) AS shop_count,
              (SELECT count(*)::int FROM mall.sessions x
                 WHERE x.user_id = u.id AND x.revoked_at IS NULL AND x.expires_at > now()) AS active_sessions
       FROM mall.users u WHERE ${where}
       ORDER BY u.created_at DESC LIMIT $4 OFFSET $5`,
      [...args, size, offset],
    ),
    pool.query(`SELECT count(*)::int AS total FROM mall.users u WHERE ${where}`, args),
  ]);

  return json({
    total: total.rows[0].total,
    users: list.rows.map((u) => ({
      id: u.id,
      email: u.email,
      fullName: u.full_name,
      role: u.role,
      status: u.status,
      businessName: u.business_name,
      phone: u.phone,
      createdAt: u.created_at,
      lastLoginAt: u.last_login_at,
      shopCount: u.shop_count,
      activeSessions: u.active_sessions,
    })),
  });
});
