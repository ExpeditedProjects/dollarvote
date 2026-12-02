// Test database for the pg tests (tests/data.test.mjs) and the smoke suite (smoke/): a local Postgres rebuilt from
// db/schema.sql and seeded with db/seed.sql. TEST_DATABASE_URL names it (e.g.
// postgres://postgres:postgres@localhost:5432/dollarvote_test; CI runs a Postgres 18 service). Without it the DB
// tests skip locally and fail in CI. Run as a script (`node tests/db-setup.mjs`) to reset TEST_DATABASE_URL.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import pg from "pg";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

/** The local test database URL, or undefined (tests skip) when unset outside CI. */
export function testDatabaseUrl() {
  const url = process.env.TEST_DATABASE_URL?.trim();
  if (!url) {
    if (process.env.CI) throw new Error("TEST_DATABASE_URL must be set in CI");
    return undefined;
  }
  // .env.local may hold the production database, and this drops every table: refuse anything that isn't local.
  const host = new URL(url).hostname;
  if (!LOCAL_HOSTS.has(host)) throw new Error(`TEST_DATABASE_URL must point at a local database, got host "${host}"`);
  return url;
}

const sql = (name) => readFileSync(new URL(`../db/${name}`, import.meta.url), "utf8");

/** Drops everything in the public schema, then applies db/schema.sql and db/seed.sql. */
export async function resetTestDatabase(url) {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await client.query(sql("schema.sql"));
    await client.query(sql("seed.sql"));
  } finally {
    await client.end();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const url = testDatabaseUrl();
  if (!url) throw new Error("TEST_DATABASE_URL is not set");
  await resetTestDatabase(url);
  console.log("test database reset and seeded");
}
