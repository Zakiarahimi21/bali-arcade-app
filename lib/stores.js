import { HttpError } from "./http";
import { pool } from "./db";

// Load a store the shopkeeper owns, or fail with 404 (not 403, so shop ids
// that belong to other people are not revealed).
export async function requireOwnedStore(userId, storeId, client = pool, lock = false) {
  const { rows } = await client.query(
    `SELECT id, store_id, name, category, status, type FROM mall.stores
     WHERE id = $1 AND owner_id = $2 ${lock ? "FOR UPDATE" : ""}`,
    [storeId, userId],
  );
  if (!rows.length) throw new HttpError(404, "Shop not found.");
  return rows[0];
}
