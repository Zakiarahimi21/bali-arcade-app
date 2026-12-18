import { route, HttpError, clientIp, intParam, json, parse, readJson } from "../../../../../lib/http";
import { withTransaction } from "../../../../../lib/db";
import { audit } from "../../../../../lib/auth/audit";
import { claimDecisionSchema } from "../../../../../lib/validation";

// Approve (assigns the shop to the applicant) or reject a shop claim.
export const PATCH = route({ roles: ["admin"] }, async ({ request, params, user }) => {
  const id = intParam(params.id);
  const { decision, note } = parse(claimDecisionSchema, await readJson(request));

  await withTransaction(async (client) => {
    const claimResult = await client.query(
      "SELECT id, user_id, store_id, status FROM mall.store_claims WHERE id = $1 FOR UPDATE",
      [id],
    );
    const claim = claimResult.rows[0];
    if (!claim) throw new HttpError(404, "Claim not found.");
    if (claim.status !== "pending") throw new HttpError(409, "This claim was already reviewed.");

    if (decision === "approve") {
      const store = await client.query("SELECT id, owner_id FROM mall.stores WHERE id = $1 FOR UPDATE", [claim.store_id]);
      if (store.rows[0]?.owner_id) throw new HttpError(409, "This shop already has an owner.");
      const applicant = await client.query("SELECT role, status FROM mall.users WHERE id = $1", [claim.user_id]);
      if (applicant.rows[0]?.role !== "shopkeeper" || applicant.rows[0]?.status !== "active") {
        throw new HttpError(409, "The applicant is not an active shopkeeper.");
      }

      await client.query("UPDATE mall.stores SET owner_id = $1 WHERE id = $2", [claim.user_id, claim.store_id]);
      await client.query(
        "UPDATE mall.store_claims SET status = 'approved', reviewed_by = $1, reviewed_at = now(), review_note = $2 WHERE id = $3",
        [user.id, note, id],
      );
      // Competing applications for the same unit are closed automatically.
      await client.query(
        `UPDATE mall.store_claims
         SET status = 'rejected', reviewed_by = $1, reviewed_at = now(),
             review_note = 'This shop was assigned to another applicant.'
         WHERE store_id = $2 AND status = 'pending' AND id <> $3`,
        [user.id, claim.store_id, id],
      );
    } else {
      await client.query(
        "UPDATE mall.store_claims SET status = 'rejected', reviewed_by = $1, reviewed_at = now(), review_note = $2 WHERE id = $3",
        [user.id, note, id],
      );
    }

    await audit(
      {
        actor: user,
        action: decision === "approve" ? "admin.claim_approved" : "admin.claim_rejected",
        targetType: "claim",
        targetId: id,
        metadata: { userId: claim.user_id, storeId: claim.store_id },
        ip: clientIp(request),
      },
      client,
    );
  });
  return json({ ok: true });
});
