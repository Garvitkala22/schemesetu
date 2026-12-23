// GET /api/schemes — the curated schemes (with eligibility rules) from the database.
// Optional: ?portal=entrepreneur|student
import { getSql, ensureSchema, seedSchemes, sendJson } from "../lib/db.js";

export default async function handler(req, res) {
  try {
    const sql = getSql();
    await ensureSchema(sql);
    let rows = await sql.query(`SELECT data FROM schemes WHERE active ORDER BY portal, name`);
    if (!rows.length) {
      await seedSchemes(sql);
      rows = await sql.query(`SELECT data FROM schemes WHERE active ORDER BY portal, name`);
    }
    const portal = (req.query && req.query.portal) || "";
    const schemes = rows.map((r) => r.data).filter((s) => !portal || s.role === portal);
    return sendJson(res, 200, { ok: true, source: "database", count: schemes.length, schemes }, "s-maxage=300, stale-while-revalidate=3600");
  } catch (err) {
    return sendJson(res, 500, { ok: false, error: String(err.message || err) });
  }
}
