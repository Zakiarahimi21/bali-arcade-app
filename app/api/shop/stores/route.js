import { route, json } from "../../../../lib/http";
import { pool } from "../../../../lib/db";

// Full editable profile of every shop the signed-in shopkeeper owns.
export const GET = route({ roles: ["shopkeeper"] }, async ({ user }) => {
  const { rows } = await pool.query(
    `SELECT s.id, s.store_id, s.name, s.category, s.status, f.floor_name,
            d.description, d.hours, d.contact_phone, d.contact_email, d.website,
            COALESCE(d.products, '{}') AS products, COALESCE(d.brands, '{}') AS brands, d.image
     FROM mall.stores s
     LEFT JOIN mall.floors f ON f.id = s.floor_id
     LEFT JOIN mall.store_details d ON d.store_id = s.id
     WHERE s.owner_id = $1 ORDER BY s.name`,
    [user.id],
  );
  return json({
    stores: rows.map((s) => ({
      id: s.id,
      storeId: s.store_id,
      name: s.name,
      category: s.category,
      status: s.status,
      floor: s.floor_name,
      description: s.description || "",
      hours: s.hours || "",
      contactPhone: s.contact_phone || "",
      contactEmail: s.contact_email || "",
      website: s.website || "",
      products: s.products,
      brands: s.brands,
      image: s.image || null,
    })),
  });
});
