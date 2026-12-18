// Creates (or resets the password of) an administrator account.
//
// Administrators cannot sign up through the website - this script, which needs
// access to the server and its database, is the only way to create one.
//
//   npm run create-admin                       (asks for the details)
//   ADMIN_EMAIL=a@b.com ADMIN_NAME="Ada" ADMIN_PASSWORD='...' npm run create-admin
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import pg from "pg";
import "./_env.mjs";
import { hashPassword } from "../lib/auth/password.mjs";
import { checkPassword } from "../lib/auth/policy.mjs";

const MIN_ADMIN_LENGTH = 14;

// Ask a question; when `hidden`, the typed characters are not echoed.
async function ask(question, hidden = false) {
  let muted = false;
  const output = new Writable({
    write(chunk, _enc, done) {
      if (!muted) process.stdout.write(chunk);
      done();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: true });
  const pending = rl.question(question);
  muted = hidden;
  const answer = await pending;
  rl.close();
  if (hidden) process.stdout.write("\n");
  return answer.trim();
}

const email = (process.env.ADMIN_EMAIL || (await ask("Admin email: "))).toLowerCase();
const name = process.env.ADMIN_NAME || (await ask("Full name: "));
let password = process.env.ADMIN_PASSWORD;

if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 100) {
  console.error("❌ Enter a valid email address.");
  process.exit(1);
}
if (name.length < 2 || name.length > 80) {
  console.error("❌ Name must be 2-80 characters.");
  process.exit(1);
}

if (!password) {
  password = await ask(`Password (min ${MIN_ADMIN_LENGTH} chars): `, true);
  if (password !== (await ask("Repeat password: ", true))) {
    console.error("❌ Passwords do not match.");
    process.exit(1);
  }
}

const policy = checkPassword(password, { email, name });
if (!policy.ok || password.length < MIN_ADMIN_LENGTH) {
  console.error(
    `❌ ${policy.errors[0] || `Administrator passwords need at least ${MIN_ADMIN_LENGTH} characters.`}`,
  );
  process.exit(1);
}

const client = new pg.Client({
  user: process.env.DB_USER || process.env.PGUSER || "postgres",
  password: process.env.DB_PASS || process.env.PGPASSWORD,
  host: process.env.DB_HOST || process.env.PGHOST || "localhost",
  database: process.env.DB_NAME || process.env.PGDATABASE || "bali_arcade",
  port: Number(process.env.DB_PORT || process.env.PGPORT || 5432),
});

try {
  await client.connect();
  const hash = await hashPassword(password);
  const existing = await client.query("SELECT id, role FROM mall.users WHERE lower(email) = $1", [email]);

  if (existing.rows.length) {
    if (existing.rows[0].role !== "admin") {
      console.error("❌ That email belongs to a non-admin account. Use a different email.");
      process.exitCode = 1;
    } else {
      await client.query(
        "UPDATE mall.users SET password_hash = $1, full_name = $2, status = 'active', password_changed_at = now() WHERE id = $3",
        [hash, name, existing.rows[0].id],
      );
      await client.query("UPDATE mall.sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL", [existing.rows[0].id]);
      console.log(`✅ Updated administrator ${email} (existing sessions were ended).`);
    }
  } else {
    const username = `admin-${Math.random().toString(16).slice(2, 8)}`;
    await client.query(
      `INSERT INTO mall.users (username, email, password_hash, full_name, role, status)
       VALUES ($1, $2, $3, $4, 'admin', 'active')`,
      [username, email, hash, name],
    );
    console.log(`✅ Created administrator ${email}. Sign in at /login.`);
  }
} catch (error) {
  console.error("❌ Could not create the administrator:", error.message);
  console.error("   Did you run `npm run db:migrate` first?");
  process.exitCode = 1;
} finally {
  await client.end();
}
