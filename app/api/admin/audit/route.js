import { route, json, pagination } from "../../../../lib/http";
import { pool } from "../../../../lib/db";

export const GET = route({ roles: ["admin"] }, async ({ request }) => {
  const { size, offset, params } = pagination(request, 30);
  const group = ["auth", "admin", "shop", "review"].includes(params.get("group")) ? params.get("group") : null;
  const q = (params.get("q") || "").trim().slice(0, 100);
  const args = [group ? `${group}.%` : null, q ? `%${q.replace(/[%_\\]/g, "\\$&")}%` : null];
  const where = "($1::text IS NULL OR action LIKE $1) AND ($2::text IS NULL OR actor_label ILIKE $2 OR action ILIKE $2 OR target_id ILIKE $2)";

  const [list, total] = await Promise.all([
    pool.query(
      `SELECT id, actor_label, action, target_type, target_id, metadata, ip, created_at
       FROM mall.audit_log WHERE ${where} ORDER BY created_at DESC, id DESC LIMIT $3 OFFSET $4`,
      [...args, size, offset],
    ),
    pool.query(`SELECT count(*)::int AS total FROM mall.audit_log WHERE ${where}`, args),
  ]);

  return json({
    total: total.rows[0].total,
    entries: list.rows.map((e) => ({
      id: e.id,
      actor: e.actor_label,
      action: e.action,
      targetType: e.target_type,
      targetId: e.target_id,
      metadata: e.metadata,
      ip: e.ip,
      createdAt: e.created_at,
    })),
  });
});
