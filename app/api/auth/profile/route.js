import { route, json, parse, readJson } from "../../../../lib/http";
import { pool } from "../../../../lib/db";
import { profileSchema } from "../../../../lib/validation";

export const PATCH = route({}, async ({ request, user }) => {
  const data = parse(profileSchema, await readJson(request));
  await pool.query(
    `UPDATE mall.users
     SET full_name = $1, phone = $2,
         business_name = CASE WHEN role = 'shopkeeper' THEN $3 ELSE business_name END
     WHERE id = $4`,
    [data.fullName, data.phone, data.businessName, user.id],
  );
  return json({ ok: true });
});
