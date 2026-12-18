import { route, HttpError, clientIp, json, readJson } from "../../../../lib/http";
import { pool } from "../../../../lib/db";
import { audit } from "../../../../lib/auth/audit";

// Public read of a map space. (owner_id is intentionally not returned.)
export const GET = route({ auth: false }, async ({ params }) => {
  const result = await pool.query(
    `SELECT s.id, s.store_id, s.name, s.type, s.category, s.status, s.floor_id,
            s.coordinates, f.floor_name
     FROM mall.stores s
     JOIN mall.floors f ON f.id = s.floor_id
     WHERE s.store_id = $1`,
    [params.id],
  );
  if (!result.rows.length) {
    throw new HttpError(404, `Store '${params.id}' not found`);
  }
  return json(result.rows[0]);
});

// Used by the map's "Edit store" dialog. Admins can edit any space; a
// shopkeeper can only edit shops they own.
async function updateStore({ request, params, user }) {
  const id = params.id;
  const body = await readJson(request);

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const category =
    typeof body.category === "string" ? body.category.trim() || null : null;
  if (!name) throw new HttpError(400, "Store name cannot be empty");
  if (name.length > 100) throw new HttpError(400, "Store name is too long");
  if (category && category.length > 50) throw new HttpError(400, "Category is too long");
  if (/[<>]/.test(name) || (category && /[<>]/.test(category))) {
    throw new HttpError(400, "Name and category cannot contain < or >");
  }

  const owned = await pool.query(
    "SELECT id, owner_id FROM mall.stores WHERE store_id = $1",
    [id],
  );
  const store = owned.rows[0];
  if (store && user.role === "shopkeeper" && store.owner_id !== user.id) {
    throw new HttpError(403, "You can only edit shops that are assigned to you.");
  }
  if (!store && user.role !== "admin") {
    throw new HttpError(403, "You can only edit shops that are assigned to you.");
  }

  const numericId = /^\d+$/.test(id)
    ? Number(id)
    : /^\d+$/.test(String(body.id ?? ""))
      ? Number(body.id)
      : -1;
  const storeNumber = String(body.store_number || id);

  // Older databases also keep a copy in public.stores.
  const publicTable = await pool.query(
    "SELECT to_regclass('public.stores') IS NOT NULL AS available",
  );
  let updatedStore = null;
  if (publicTable.rows[0].available) {
    const publicResult = await pool.query(
      `UPDATE public.stores
       SET name = $1, store_type = COALESCE($2, store_type)
       WHERE id = $3 OR store_number = $4 OR store_number = $5
       RETURNING id, store_number, name, store_type`,
      [name, category, numericId, storeNumber, id],
    );
    updatedStore = publicResult.rows[0] ?? null;
  }

  const mallResult = await pool.query(
    `UPDATE mall.stores
     SET name = $1, category = COALESCE($2, category)
     WHERE store_id = $3
     RETURNING id, store_id, name, category`,
    [name, category, id],
  );
  updatedStore ??= mallResult.rows[0] ?? null;

  if (!updatedStore) {
    return json({
      success: false,
      message: `Store '${id}' not found in database to update`,
      rowsUpdated: 0,
    });
  }

  await audit({
    actor: user,
    action: "shop.updated",
    targetType: "store",
    targetId: mallResult.rows[0]?.id ?? id,
    metadata: { via: "map-editor" },
    ip: clientIp(request),
  });

  return json({
    success: true,
    message: "Store successfully updated in PostgreSQL database",
    store: updatedStore,
    rowsUpdated: 1,
  });
}

const guarded = route({ roles: ["admin", "shopkeeper"] }, updateStore);
export const PUT = guarded;
export const POST = guarded;
