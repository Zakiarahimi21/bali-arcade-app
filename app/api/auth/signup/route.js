import { randomBytes } from "node:crypto";
import { route, HttpError, clientIp, json, parse, readJson, userAgent } from "../../../../lib/http";
import { withTransaction } from "../../../../lib/db";
import { audit } from "../../../../lib/auth/audit";
import { hashPassword } from "../../../../lib/auth/password.mjs";
import { checkPassword } from "../../../../lib/auth/policy.mjs";
import { assertSignupAllowed, identifierHash, recordAttempt } from "../../../../lib/auth/rate-limit";
import { createSession } from "../../../../lib/auth/session";
import { homeForRole } from "../../../../lib/auth/config";
import { signupSchema } from "../../../../lib/validation";

function usernameFrom(fullName) {
  const base = fullName.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 20) || "user";
  return `${base}-${randomBytes(3).toString("hex")}`;
}

// Public sign-up for visitors and shopkeepers. The role is validated against
// an allow-list: "admin" can never be requested here.
export const POST = route({ auth: false }, async ({ request }) => {
  const ip = clientIp(request);
  await assertSignupAllowed(ip);
  const data = parse(signupSchema, await readJson(request));

  const strength = checkPassword(data.password, { email: data.email, name: data.fullName });
  if (!strength.ok) {
    throw new HttpError(400, strength.errors[0], { fields: { password: strength.errors[0] } });
  }

  await recordAttempt("signup", identifierHash(data.email), ip, true);
  const passwordHash = await hashPassword(data.password);

  let user;
  try {
    user = await withTransaction(async (client) => {
      if (data.role === "shopkeeper") {
        const store = await client.query(
          "SELECT id FROM mall.stores WHERE id = $1 AND type = 'shop' AND owner_id IS NULL FOR UPDATE",
          [data.storeId],
        );
        if (!store.rows.length) {
          throw new HttpError(400, "That shop is not available to claim.", {
            fields: { storeId: "That shop is not available to claim." },
          });
        }
      }

      const created = await client.query(
        `INSERT INTO mall.users (username, email, password_hash, full_name, phone, business_name, role)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, email, role`,
        [
          usernameFrom(data.fullName),
          data.email,
          passwordHash,
          data.fullName,
          data.phone,
          data.role === "shopkeeper" ? data.businessName : null,
          data.role,
        ],
      );
      const row = created.rows[0];

      if (data.role === "shopkeeper") {
        await client.query(
          "INSERT INTO mall.store_claims (user_id, store_id, message) VALUES ($1, $2, $3)",
          [row.id, data.storeId, data.message],
        );
      }
      await audit(
        { actor: row, action: "auth.signup", targetType: "user", targetId: row.id, metadata: { role: row.role }, ip },
        client,
      );
      return row;
    });
  } catch (error) {
    if (error?.code === "23505") {
      throw new HttpError(409, "An account with this email already exists.", {
        fields: { email: "An account with this email already exists." },
      });
    }
    throw error;
  }

  await createSession(user, { ip, userAgent: userAgent(request) });
  return json({ redirect: homeForRole(user.role) }, 201);
});
