import { route, json } from "../../../../lib/http";
import { pool } from "../../../../lib/db";

export const GET = route({ roles: ["admin"] }, async () => {
  const [counts, byRole, byStatus, recent] = await Promise.all([
    pool.query(
      `SELECT
         (SELECT count(*) FROM mall.users)::int AS users,
         (SELECT count(*) FROM mall.users WHERE status = 'suspended')::int AS suspended_users,
         (SELECT count(*) FROM mall.users WHERE created_at > now() - interval '7 days')::int AS new_users_7d,
         (SELECT count(*) FROM mall.stores WHERE type = 'shop')::int AS shops,
         (SELECT count(*) FROM mall.stores WHERE type = 'shop' AND owner_id IS NOT NULL)::int AS claimed_shops,
         (SELECT count(*) FROM mall.store_claims WHERE status = 'pending')::int AS pending_claims,
         (SELECT count(*) FROM mall.reviews)::int AS reviews,
         (SELECT COALESCE(round(avg(rating), 2), 0) FROM mall.reviews) AS avg_rating,
         (SELECT count(*) FROM mall.promotions WHERE is_active AND starts_on <= current_date
            AND (ends_on IS NULL OR ends_on >= current_date))::int AS live_promotions,
         (SELECT count(*) FROM mall.audit_log WHERE action = 'auth.login'
            AND created_at > now() - interval '24 hours')::int AS logins_24h,
         (SELECT count(*) FROM mall.audit_log WHERE action = 'auth.login_failed'
            AND created_at > now() - interval '24 hours')::int AS failed_logins_24h,
         (SELECT count(*) FROM mall.sessions WHERE revoked_at IS NULL AND expires_at > now())::int AS active_sessions`,
    ),
    pool.query("SELECT role, count(*)::int AS total FROM mall.users GROUP BY role ORDER BY role"),
    pool.query("SELECT status, count(*)::int AS total FROM mall.stores WHERE type = 'shop' GROUP BY status ORDER BY status"),
    pool.query(
      `SELECT id, actor_label, action, target_type, target_id, created_at
       FROM mall.audit_log ORDER BY created_at DESC LIMIT 8`,
    ),
  ]);

  const c = counts.rows[0];
  return json({
    counts: { ...c, avg_rating: Number(c.avg_rating) },
    usersByRole: byRole.rows,
    shopsByStatus: byStatus.rows,
    recentActivity: recent.rows.map((r) => ({
      id: r.id,
      actor: r.actor_label,
      action: r.action,
      targetType: r.target_type,
      targetId: r.target_id,
      createdAt: r.created_at,
    })),
  });
});
