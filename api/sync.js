// GET /api/sync — pulls the latest scheme datasets from data.gov.in into the
// database and refreshes the curated schemes. Vercel Cron calls this daily.
// When CRON_SECRET is set, the request must carry "Authorization: Bearer <CRON_SECRET>"
// (Vercel Cron adds this header automatically).
import { getSql, ensureSchema, seedSchemes, lastSync, sendJson } from "../lib/db.js";

const MIN_GAP_MINUTES = 30; // without CRON_SECRET, manual runs are limited to one per 30 minutes
import { fetchSchemeDatasets, upsertDatasets } from "../lib/datagov.js";

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.authorization !== `Bearer ${secret}`) {
    return sendJson(res, 401, { ok: false, error: "Unauthorized" });
  }
  const started = Date.now();
  let sql;
  try {
    sql = getSql();
    await ensureSchema(sql);
    const isCron = /vercel-cron/i.test(req.headers["user-agent"] || "");
    if (!secret && !isCron) {
      const prev = await lastSync(sql);
      if (prev && Date.now() - new Date(prev.ran_at).getTime() < MIN_GAP_MINUTES * 60000) {
        return sendJson(res, 429, { ok: false, error: `Synced recently (${new Date(prev.ran_at).toISOString()}). Try again later.`, lastSync: prev });
      }
    }
    const curated = await seedSchemes(sql);
    const { records, totals, errors } = await fetchSchemeDatasets();
    const upserted = await upsertDatasets(sql, records);
    const [{ count }] = await sql.query(`SELECT COUNT(*)::int AS count FROM gov_datasets`);
    const ok = records.length > 0;
    const message = errors.length ? `${errors.length} request(s) failed: ${errors.slice(0, 3).join(" | ")}` : "ok";
    await sql.query(
      `INSERT INTO sync_log (source, ok, fetched, upserted, total, message, catalogue) VALUES ('data.gov.in', $1, $2, $3, $4, $5, $6::jsonb)`,
      [ok, records.length, upserted, count, message, JSON.stringify(totals)]
    );
    return sendJson(res, ok ? 200 : 502, {
      ok, curatedSchemes: curated, fetched: records.length, upserted, totalInDatabase: count,
      catalogueTotals: totals, errors, ms: Date.now() - started
    });
  } catch (err) {
    try {
      if (sql) await sql.query(`INSERT INTO sync_log (source, ok, message) VALUES ('data.gov.in', FALSE, $1)`, [String(err.message || err).slice(0, 500)]);
    } catch (_) { /* ignore logging failure */ }
    return sendJson(res, 500, { ok: false, error: String(err.message || err) });
  }
}
