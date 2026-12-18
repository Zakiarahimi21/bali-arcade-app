import { route, clientIp, intParam, json, parse, readJson } from "../../../../../lib/http";
import { withTransaction } from "../../../../../lib/db";
import { audit } from "../../../../../lib/auth/audit";
import { requireOwnedStore } from "../../../../../lib/stores";
import { shopProfileSchema } from "../../../../../lib/validation";

// Update the public profile of a shop the caller owns.
export const PUT = route({ roles: ["shopkeeper"] }, async ({ request, params, user }) => {
  const id = intParam(params.id);
  const data = parse(shopProfileSchema, await readJson(request, 600 * 1024));

  await withTransaction(async (client) => {
    await requireOwnedStore(user.id, id, client, true);
    await client.query(
      "UPDATE mall.stores SET name = $1, category = $2, status = $3 WHERE id = $4",
      [data.name, data.category, data.status, id],
    );
    // image: undefined keeps the current one, "" / null removes it.
    const imageProvided = data.image !== undefined;
    await client.query(
      `INSERT INTO mall.store_details
         (store_id, description, hours, contact_phone, contact_email, website, products, brands, image)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (store_id) DO UPDATE SET
         description = EXCLUDED.description,
         hours = EXCLUDED.hours,
         contact_phone = EXCLUDED.contact_phone,
         contact_email = EXCLUDED.contact_email,
         website = EXCLUDED.website,
         products = EXCLUDED.products,
         brands = EXCLUDED.brands,
         image = CASE WHEN $10::boolean THEN EXCLUDED.image ELSE mall.store_details.image END`,
      [
        id,
        data.description,
        data.hours,
        data.contactPhone,
        data.contactEmail,
        data.website,
        data.products,
        data.brands,
        data.image || null,
        imageProvided,
      ],
    );
    await audit({ actor: user, action: "shop.updated", targetType: "store", targetId: id, ip: clientIp(request) }, client);
  });
  return json({ ok: true });
});
