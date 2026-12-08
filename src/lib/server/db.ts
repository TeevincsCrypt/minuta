import "server-only";
import { getConnectionString, getDatabase, type DatabaseConnection } from "@netlify/database";
import pg from "pg";
import { types as neonTypes } from "@neondatabase/serverless";

// Return DATE columns as plain 'YYYY-MM-DD' strings instead of JS Dates shifted by timezone.
const DATE_OID = 1082;
pg.types.setTypeParser(DATE_OID, (v: string) => v);
neonTypes.setTypeParser(DATE_OID, (v: string) => v);
// NUMERIC / BIGINT (count(*)) as numbers — our counts are small.
pg.types.setTypeParser(20, (v: string) => Number(v));
pg.types.setTypeParser(1700, (v: string) => Number(v));
neonTypes.setTypeParser(20, (v: string) => Number(v));
neonTypes.setTypeParser(1700, (v: string) => Number(v));

type Queryable = { query: (text: string, params?: unknown[]) => Promise<{ rows: unknown[] }> };

let cached: { connectionString: string; db: DatabaseConnection } | null = null;

/** Netlify Database connection (NETLIFY_DB_URL is injected by Netlify; rotated strings are picked up). */
export function database(): DatabaseConnection {
  const connectionString = getConnectionString();
  if (!cached || cached.connectionString !== connectionString) {
    const previous = cached;
    cached = { connectionString, db: getDatabase() };
    if (previous) void previous.db.pool.end().catch(() => {});
  }
  return cached.db;
}

export async function query<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  const result = await (database().pool as unknown as Queryable).query(text, params);
  return result.rows as T[];
}

export async function queryOne<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

export type Tx = { query: <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]> };

/** Run statements in a single transaction on one pooled connection. */
export async function transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  const client = (await (database().pool as unknown as { connect: () => Promise<Queryable & { release: () => void }> }).connect());
  const tx: Tx = {
    query: async <R,>(text: string, params: unknown[] = []) => (await client.query(text, params)).rows as R[],
  };
  try {
    await client.query("BEGIN");
    const result = await fn(tx);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

/** Build a multi-row INSERT. `rows` must share the same keys. Returns inserted rows (RETURNING *). */
export async function insertMany<T = Record<string, unknown>>(
  tx: Tx,
  table: string,
  rows: Record<string, unknown>[],
  returning = "*",
): Promise<T[]> {
  if (rows.length === 0) return [];
  const columns = Object.keys(rows[0]);
  const params: unknown[] = [];
  const values = rows.map((row) => {
    const placeholders = columns.map((col) => {
      params.push(row[col]);
      return `$${params.length}`;
    });
    return `(${placeholders.join(", ")})`;
  });
  const sql = `INSERT INTO ${table} (${columns.join(", ")}) VALUES ${values.join(", ")} RETURNING ${returning}`;
  return tx.query<T>(sql, params);
}
