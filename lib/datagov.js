// Fetches scheme-related datasets from the Open Government Data (OGD)
// Platform India catalogue API: https://api.data.gov.in/lists
// The catalogue endpoint works without a key. If DATA_GOV_IN_API_KEY is set,
// it is sent too (registered keys get higher rate limits).

export const KEYWORDS = [
  "scheme", "yojana", "scholarship", "msme", "startup", "mission", "pradhan mantri",
  "welfare", "pension", "subsidy", "loan", "skill", "women", "rural", "housing"
];

const STUDENT_RX = /scholar|student|educat|school|college|fellowship|skill|iti\b|hostel|university|shreyas|inspire|apprentice|coaching/i;
const ENTREPRENEUR_RX = /msme|startup|start-up|enterprise|entrepreneur|loan|credit|industr|mudra|pmegp|food process|cluster|export|subsid|business|self.?employ|artisan|khadi|handloom|handicraft|pmfme|stand.?up|udyam|venture|incubat/i;

export function classifyPortal(text) {
  if (STUDENT_RX.test(text)) return "student";
  if (ENTREPRENEUR_RX.test(text)) return "entrepreneur";
  return "citizen";
}

const toIso = (v) => {
  if (!v) return null;
  if (typeof v === "number") return new Date(v * 1000).toISOString();
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

const joinList = (v) => (Array.isArray(v) ? v.filter(Boolean).join("; ") : v ? String(v) : "");

export function normaliseRecord(r, keyword) {
  if (!r || !r.index_name || !r.title) return null;
  const title = String(r.title).replace(/\s+/g, " ").trim();
  const desc = String(r.desc || "").replace(/\s+/g, " ").trim();
  const orgs = joinList(r.org);
  const sectors = joinList(r.sector);
  return {
    id: String(r.index_name),
    title: title.slice(0, 500),
    description: desc && desc !== title ? desc.slice(0, 1000) : "",
    org_type: r.org_type ? String(r.org_type) : "",
    orgs: orgs.slice(0, 500),
    sectors: sectors.slice(0, 300),
    source: r.source ? String(r.source) : "data.gov.in",
    portal: classifyPortal(`${title} ${desc} ${sectors} ${orgs}`),
    keyword,
    created_at: toIso(r.created_date || r.created),
    updated_at: toIso(r.updated_date || r.updated)
  };
}

export function listUrl(keyword, offset, limit, apiKey) {
  const p = new URLSearchParams({ format: "json", limit: String(limit), offset: String(offset) });
  p.set("filters[title]", keyword);
  p.set("sort[updated]", "desc");
  p.set("notfilters[source]", "visualize.data.gov.in");
  if (apiKey) p.set("api-key", apiKey);
  return `https://api.data.gov.in/lists?${p.toString()}`;
}

async function fetchJson(url, fetchImpl, timeoutMs) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { signal: ctrl.signal, headers: { Accept: "application/json", "User-Agent": "SchemeSetu/1.0 (college project)" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Returns { records, totals, errors }. Fetches the newest `pages` pages per keyword,
// a few requests at a time, retrying once when data.gov.in rate-limits (HTTP 429).
export async function fetchSchemeDatasets({ keywords = KEYWORDS, pages = 2, limit = 100, apiKey = process.env.DATA_GOV_IN_API_KEY, fetchImpl = fetch, timeoutMs = 15000, concurrency = 3, retryDelayMs = 2000 } = {}) {
  const jobs = [];
  for (const kw of keywords) for (let p = 0; p < pages; p++) jobs.push({ kw, offset: p * limit });
  const totals = {};
  const errors = [];
  const byId = new Map();
  const runJob = async (j) => {
    const url = listUrl(j.kw, j.offset, limit, apiKey);
    try {
      return await fetchJson(url, fetchImpl, timeoutMs);
    } catch (err) {
      if (!/HTTP 429|HTTP 5\d\d|abort/i.test(String(err && err.message))) throw err;
      await sleep(retryDelayMs);
      return fetchJson(url, fetchImpl, timeoutMs);
    }
  };
  for (let i = 0; i < jobs.length; i += concurrency) {
    const batch = jobs.slice(i, i + concurrency);
    const results = await Promise.allSettled(batch.map((j) => runJob(j).then((json) => ({ j, json }))));
    for (const r of results) {
      if (r.status === "rejected") { errors.push(String(r.reason && r.reason.message || r.reason)); continue; }
      const { j, json } = r.value;
      if (typeof json.total === "number") totals[j.kw] = json.total;
      for (const rec of json.records || []) {
        const n = normaliseRecord(rec, j.kw);
        if (n && !byId.has(n.id)) byId.set(n.id, n);
      }
    }
  }
  return { records: [...byId.values()], totals, errors };
}

export async function upsertDatasets(sql, records) {
  if (!records.length) return 0;
  await sql.query(
    `INSERT INTO gov_datasets (id, title, description, org_type, orgs, sectors, source, portal, keyword, created_at, updated_at, fetched_at)
     SELECT x.id, x.title, x.description, x.org_type, x.orgs, x.sectors, x.source, x.portal, x.keyword, x.created_at, x.updated_at, NOW()
     FROM jsonb_to_recordset($1::jsonb) AS x(id TEXT, title TEXT, description TEXT, org_type TEXT, orgs TEXT, sectors TEXT,
          source TEXT, portal TEXT, keyword TEXT, created_at TIMESTAMPTZ, updated_at TIMESTAMPTZ)
     ON CONFLICT (id) DO UPDATE SET
       title = EXCLUDED.title, description = EXCLUDED.description, org_type = EXCLUDED.org_type,
       orgs = EXCLUDED.orgs, sectors = EXCLUDED.sectors, source = EXCLUDED.source, portal = EXCLUDED.portal,
       updated_at = EXCLUDED.updated_at, fetched_at = NOW()`,
    [JSON.stringify(records)]
  );
  return records.length;
}
