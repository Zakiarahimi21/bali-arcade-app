import { pool } from "../db";

// Record a security-relevant event. Never throws: auditing must not break the
// action being audited.
export async function audit(
  { actor = null, action, targetType = null, targetId = null, metadata = {}, ip = null },
  client = pool,
) {
  try {
    await client.query(
      `INSERT INTO mall.audit_log
         (actor_id, actor_label, action, target_type, target_id, metadata, ip)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        actor?.id ?? null,
        actor?.email ?? null,
        action,
        targetType,
        targetId === null ? null : String(targetId),
        JSON.stringify(metadata),
        ip,
      ],
    );
  } catch (error) {
    console.error("Audit log write failed:", error);
  }
}
