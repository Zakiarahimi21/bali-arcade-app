import { route, HttpError, clientIp, intParam, json, parse, readJson } from "../../../../../lib/http";
import { withTransaction } from "../../../../../lib/db";
import { audit } from "../../../../../lib/auth/audit";
import { adminStoreSchema } from "../../../../../lib/validation";

// Edit any space: name, category, status, and which shopkeeper owns it.
export const PATCH = route({ roles: ["admin"] }, async ({ request, params, user }) => {
  const id = intParam(params.id);
  const data = parse(adminStoreSchema, await readJson(request));

  await withTransaction(async (client) => {
    const found = await client.query("SELECT id, type, owner_id FROM mall.stores WHERE id = $1 FOR UPDATE", [id]);
    const store = found.rows[0];
    if (!store) throw new HttpError(404, "Store not found.");

    if (data.ownerId !== undefined && data.ownerId !== null) {
      if (store.type !== "shop") throw new HttpError(400, "Only shops can have an owner.");
      const owner = await client.query("SELECT role, status FROM mall.users WHERE id = $1", [data.ownerId]);
      if (owner.rows[0]?.role !== "shopkeeper" || owner.rows[0]?.status !== "active") {
        throw new HttpError(400, "Choose an active shopkeeper account as the owner.");
      }
    }

    await client.query(
      `UPDATE mall.stores SET
         name = COALESCE($1, name),
         category = COALESCE($2, category),
         status = COALESCE($3, status),
         owner_id = CASE WHEN $4::boolean THEN $5::integer ELSE owner_id END
       WHERE id = $6`,
      [
        data.name ?? null,
        data.category ?? null,
        data.status ?? null,
        data.ownerId !== undefined,
        data.ownerId ?? null,
        id,
      ],
    );
    await audit(
      { actor: user, action: "admin.store_updated", targetType: "store", targetId: id, metadata: data, ip: clientIp(request) },
      client,
    );
  });
  return json({ ok: true });
});
