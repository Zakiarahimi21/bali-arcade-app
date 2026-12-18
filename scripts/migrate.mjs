// Applies database/auth_schema.sql (idempotent). Usage: npm run db:migrate
import { readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";
import { projectRoot } from "./_env.mjs";

const client = new pg.Client({
  user: process.env.DB_USER || process.env.PGUSER || "postgres",
  password: process.env.DB_PASS || process.env.PGPASSWORD,
  host: process.env.DB_HOST || process.env.PGHOST || "localhost",
  database: process.env.DB_NAME || process.env.PGDATABASE || "bali_arcade",
  port: Number(process.env.DB_PORT || process.env.PGPORT || 5432),
});

try {
  await client.connect();
  const sql = readFileSync(join(projectRoot, "database", "auth_schema.sql"), "utf8");
  await client.query(sql);
  console.log("✅ Auth schema is up to date.");
  console.log("   Next: create an administrator with `npm run create-admin`.");
} catch (error) {
  console.error("❌ Migration failed:", error.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
