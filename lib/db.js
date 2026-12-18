import { Pool } from "pg";

const globalForPostgres = globalThis;

export const pool =
  globalForPostgres.postgresPool ??
  new Pool({
    user: process.env.DB_USER || process.env.PGUSER || "postgres",
    password: process.env.DB_PASS || process.env.PGPASSWORD,
    host: process.env.DB_HOST || process.env.PGHOST || "localhost",
    database: process.env.DB_NAME || process.env.PGDATABASE || "bali_arcade",
    port: Number(process.env.DB_PORT || process.env.PGPORT || 5432),
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });

if (process.env.NODE_ENV !== "production") {
  globalForPostgres.postgresPool = pool;
}

export function databaseError(error) {
  console.error("PostgreSQL request failed:", error);
  return Response.json(
    { error: "The database request could not be completed." },
    { status: 500 },
  );
}

// Run several statements atomically. The callback receives a client whose
// `query` behaves like `pool.query`; any thrown error rolls everything back.
export async function withTransaction(callback) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Rollback failed:", rollbackError);
    }
    throw error;
  } finally {
    client.release();
  }
}
