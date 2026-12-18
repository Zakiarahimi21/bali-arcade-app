// Password hashing with scrypt (built into Node - no native add-ons needed).
// This is an .mjs file so both Next.js and the plain Node scripts
// (scripts/create-admin.mjs) can import it.
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

// OWASP-recommended scrypt cost: N=2^17 is strongest, N=2^15 is a solid
// balance for a web request. Parameters are stored in the hash, so they can
// be raised later without breaking existing accounts.
const PARAMS = { N: 32768, r: 8, p: 1 };
const KEY_LENGTH = 64;
const MAX_MEM = 128 * PARAMS.N * PARAMS.r * 2;

function derive(password, salt, { N, r, p }) {
  return new Promise((resolve, reject) => {
    scrypt(
      password.normalize("NFKC"),
      salt,
      KEY_LENGTH,
      { N, r, p, maxmem: Math.max(MAX_MEM, 128 * N * r * 2) },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });
}

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, PARAMS);
  return [
    "scrypt",
    PARAMS.N,
    PARAMS.r,
    PARAMS.p,
    salt.toString("base64url"),
    key.toString("base64url"),
  ].join("$");
}

export async function verifyPassword(password, stored) {
  try {
    const [scheme, n, r, p, salt, hash] = String(stored || "").split("$");
    if (scheme !== "scrypt" || !salt || !hash) return false;
    const expected = Buffer.from(hash, "base64url");
    const actual = await derive(password, Buffer.from(salt, "base64url"), {
      N: Number(n),
      r: Number(r),
      p: Number(p),
    });
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

// True when a stored hash uses weaker parameters than the current ones.
export function needsRehash(stored) {
  const [scheme, n, r, p] = String(stored || "").split("$");
  return (
    scheme !== "scrypt" ||
    Number(n) < PARAMS.N ||
    Number(r) < PARAMS.r ||
    Number(p) < PARAMS.p
  );
}

// Verified against when an email is unknown so response time does not reveal
// which accounts exist.
export const DUMMY_HASH =
  "scrypt$32768$8$1$AAAAAAAAAAAAAAAAAAAAAA$" + "A".repeat(86);
