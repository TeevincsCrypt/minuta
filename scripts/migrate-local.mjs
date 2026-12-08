// Apply netlify/database/migrations/*/migration.sql to the database in NETLIFY_DB_URL.
// On Netlify, migrations are applied automatically on deploy; with the Netlify CLI you can also run
// `netlify database migrations apply`. This script is a dependency-free equivalent for any Postgres
// (e.g. a local Postgres used for development and CI).
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import pg from "pg";

const url = process.env.NETLIFY_DB_URL;
if (!url) {
  console.error("NETLIFY_DB_URL is not set");
  process.exit(1);
}
const dir = join(process.cwd(), "netlify/database/migrations");
const client = new pg.Client({ connectionString: url });
await client.connect();
await client.query(`CREATE TABLE IF NOT EXISTS _local_migrations (name text PRIMARY KEY, applied_at timestamptz DEFAULT now())`);
const applied = new Set((await client.query(`SELECT name FROM _local_migrations`)).rows.map((r) => r.name));
const entries = (await readdir(dir, { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name).sort();
for (const name of entries) {
  if (applied.has(name)) continue;
  const sql = await readFile(join(dir, name, "migration.sql"), "utf8");
  process.stdout.write(`Applying ${name}... `);
  await client.query("BEGIN");
  try {
    await client.query(sql);
    await client.query(`INSERT INTO _local_migrations (name) VALUES ($1)`, [name]);
    await client.query("COMMIT");
    console.log("done");
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("failed\n", error.message);
    process.exit(1);
  }
}
await client.end();
console.log("Migrations up to date.");
