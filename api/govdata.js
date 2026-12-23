// GET /api/govdata — scheme datasets synced daily from data.gov.in.
// Query: ?portal=entrepreneur|student|citizen  &q=search  &limit=20  &offset=0
import { getSql, ensureSchema, lastSync, sendJson } from "../lib/db.js";

export default async function handler(req, res) {
  try {
    const sql = getSql();
    await ensureSchema(sql);
    const q = req.query || {};
    const portal = ["entrepreneur", "student", "citizen"].includes(q.portal) ? q.portal : "";
    const search = String(q.q || "").trim().slice(0, 80);
    const limit = Math.min(Math.max(parseInt(q.limit, 10) || 20, 1), 100);
    const offset = Math.max(parseInt(q.offset, 10) || 0, 0);

    const where = [];
    const params = [];
    if (portal) { params.push(portal); where.push(`portal = $${params.length}`); }
    if (search) { params.push(`%${search}%`); where.push(`(title ILIKE $${params.length} OR orgs ILIKE $${params.length} OR sectors ILIKE $${params.length})`); }
    const w = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const [{ total }] = await sql.query(`SELECT COUNT(*)::int AS total FROM gov_datasets ${w}`, params);
    const items = await sql.query(
      `SELECT id, title, description, org_type, orgs, sectors, source, portal, updated_at
       FROM gov_datasets ${w} ORDER BY updated_at DESC NULLS LAST, title LIMIT ${limit} OFFSET ${offset}`,
      params
    );
    const counts = await sql.query(`SELECT portal, COUNT(*)::int AS n FROM gov_datasets GROUP BY portal`);
    const byPortal = Object.fromEntries(counts.map((c) => [c.portal, c.n]));
    const all = counts.reduce((a, c) => a + c.n, 0);
    return sendJson(res, 200, { ok: true, total, all, byPortal, lastSync: await lastSync(sql), items }, "s-maxage=300, stale-while-revalidate=3600");
  } catch (err) {
    return sendJson(res, 500, { ok: false, error: String(err.message || err) });
  }
}
