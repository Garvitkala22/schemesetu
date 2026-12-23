// SchemeSetu database layer (Neon Postgres on Vercel).
// All queries use sql.query(text, params) so the same code runs on Neon in
// production and on a local Postgres in tests.
import { neon } from "@neondatabase/serverless";
import { readFileSync } from "node:fs";
import { join } from "node:path";

let client = null;

export function getSql() {
  if (client) return client;
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Connect a Neon database to this Vercel project.");
  client = neon(url);
  return client;
}

// Lets tests plug in a different client (for example a local Postgres).
export function setSql(custom) {
  client = custom;
}

let schemaReady = false;

export async function ensureSchema(sql = getSql()) {
  if (schemaReady) return;
  await sql.query(`
    CREATE TABLE IF NOT EXISTS schemes (
      id          TEXT PRIMARY KEY,
      portal      TEXT NOT NULL,
      type        TEXT NOT NULL,
      name        TEXT NOT NULL,
      data        JSONB NOT NULL,
      source      TEXT NOT NULL DEFAULT 'curated',
      active      BOOLEAN NOT NULL DEFAULT TRUE,
      updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
  await sql.query(`
    CREATE TABLE IF NOT EXISTS gov_datasets (
      id           TEXT PRIMARY KEY,
      title        TEXT NOT NULL,
      description  TEXT,
      org_type     TEXT,
      orgs         TEXT,
      sectors      TEXT,
      source       TEXT,
      portal       TEXT NOT NULL,
      keyword      TEXT,
      created_at   TIMESTAMPTZ,
      updated_at   TIMESTAMPTZ,
      fetched_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
  await sql.query(`CREATE INDEX IF NOT EXISTS gov_datasets_updated_idx ON gov_datasets (updated_at DESC)`);
  await sql.query(`CREATE INDEX IF NOT EXISTS gov_datasets_portal_idx ON gov_datasets (portal)`);
  await sql.query(`
    CREATE TABLE IF NOT EXISTS sync_log (
      id         SERIAL PRIMARY KEY,
      ran_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      source     TEXT NOT NULL,
      ok         BOOLEAN NOT NULL,
      fetched    INTEGER NOT NULL DEFAULT 0,
      upserted   INTEGER NOT NULL DEFAULT 0,
      total      INTEGER NOT NULL DEFAULT 0,
      message    TEXT
    )`);
  await sql.query(`ALTER TABLE sync_log ADD COLUMN IF NOT EXISTS catalogue JSONB`);
  schemaReady = true;
}

export function resetSchemaFlag() {
  schemaReady = false;
}

export function loadSeedSchemes() {
  const file = join(process.cwd(), "data", "schemes.json");
  return JSON.parse(readFileSync(file, "utf8"));
}

// Inserts or refreshes the curated schemes (the ones with full eligibility rules).
export async function seedSchemes(sql = getSql(), list = loadSeedSchemes()) {
  if (!list.length) return 0;
  await sql.query(
    `INSERT INTO schemes (id, portal, type, name, data, source, updated_at)
     SELECT x.id, x.role, x.type, x.name, x.obj, 'curated', NOW()
     FROM jsonb_to_recordset($1::jsonb) AS x(id TEXT, role TEXT, type TEXT, name TEXT, obj JSONB)
     ON CONFLICT (id) DO UPDATE SET
       portal = EXCLUDED.portal, type = EXCLUDED.type, name = EXCLUDED.name,
       data = EXCLUDED.data, updated_at = NOW()`,
    [JSON.stringify(list.map((s) => ({ id: s.id, role: s.role, type: s.type, name: s.name, obj: s })))]
  );
  return list.length;
}

export async function lastSync(sql = getSql(), onlySuccessful = true) {
  const rows = await sql.query(
    `SELECT ran_at, ok, fetched, upserted, total, message, catalogue FROM sync_log ${onlySuccessful ? "WHERE ok" : ""} ORDER BY ran_at DESC LIMIT 1`
  );
  return rows[0] || null;
}

export function sendJson(res, status, body, cache = "no-store") {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", cache);
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.status(status).send(JSON.stringify(body));
}
