// GET /api/health — checks the database connection and shows what is stored.
import { getSql, ensureSchema, lastSync, sendJson } from "../lib/db.js";

export default async function handler(req, res) {
  try {
    const sql = getSql();
    await ensureSchema(sql);
    const [{ schemes }] = await sql.query(`SELECT COUNT(*)::int AS schemes FROM schemes`);
    const [{ datasets }] = await sql.query(`SELECT COUNT(*)::int AS datasets FROM gov_datasets`);
    return sendJson(res, 200, { ok: true, database: "connected", schemes, govDatasets: datasets, lastSuccessfulSync: await lastSync(sql), lastAttempt: await lastSync(sql, false), dataGovKey: Boolean(process.env.DATA_GOV_IN_API_KEY) });
  } catch (err) {
    return sendJson(res, 500, { ok: false, database: "error", error: String(err.message || err) });
  }
}
