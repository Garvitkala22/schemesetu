// GET /api/govdata — scheme records synced daily from data.gov.in.
// Query: ?portal=entrepreneur|student|citizen  &q=search  &limit=20  &offset=0
//        ?compact=1  -> every record with only the fields the website needs (for matching)
import { getSql, ensureSchema, lastSync, sendJson } from "../lib/db.js";

export default async function handler(req, res) {
  try {
    const sql = getSql();
    await ensureSchema(sql);
    const q = req.query || {};
    const compact = q.compact === "1" || q.compact === "true";
    const portal = ["entrepreneur", "student", "citizen"].includes(q.portal) ? q.portal : "";
    const search = String(q.q || "").trim().slice(0, 80);
    const limit = compact ? Math.min(Math.max(parseInt(q.limit, 10) || 5000, 1), 5000) : Math.min(Math.max(parseInt(q.limit, 10) || 20, 1), 100);
    const offset = Math.max(parseInt(q.offset, 10) || 0, 0);

    const where = [];
    const params = [];
    if (portal) { params.push(portal); where.push(`portal = $${params.length}`); }
    if (search) { params.push(`%${search}%`); where.push(`(title ILIKE $${params.length} OR orgs ILIKE $${params.length} OR sectors ILIKE $${params.length})`); }
    const w = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const [{ total }] = await sql.query(`SELECT COUNT(*)::int AS total FROM gov_datasets ${w}`, params);
    const cols = compact
      ? "id, title, org_type, orgs, sectors, portal, updated_at"
      : "id, title, description, org_type, orgs, sectors, source, portal, updated_at";
    const items = await sql.query(
      `SELECT ${cols} FROM gov_datasets ${w} ORDER BY updated_at DESC NULLS LAST, title LIMIT ${limit} OFFSET ${offset}`,
      params
    );
    const counts = await sql.query(`SELECT portal, COUNT(*)::int AS n FROM gov_datasets GROUP BY portal`);
    const byPortal = Object.fromEntries(counts.map((c) => [c.portal, c.n]));
    const all = counts.reduce((a, c) => a + c.n, 0);
    const sync = await lastSync(sql);
    const catalogue = sync && sync.catalogue ? sync.catalogue : {};
    const catalogueTotal = Number(catalogue.scheme) || Math.max(0, ...Object.values(catalogue).map(Number).filter(Number.isFinite));
    if (sync) delete sync.catalogue;
    return sendJson(res, 200, { ok: true, total, all, byPortal, catalogueTotal, lastSync: sync, items }, "s-maxage=300, stale-while-revalidate=3600");
  } catch (err) {
    return sendJson(res, 500, { ok: false, error: String(err.message || err) });
  }
}
