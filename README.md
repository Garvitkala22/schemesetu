# SchemeSetu – Scheme Matching for Marginalized Entrepreneurs

**Entrepreneur & Citizen Scheme Discovery Platform**

🔗 **Live demo:** https://schemesetu-wine-pi.vercel.app

🗄️ **Live API:** [/api/health](https://schemesetu-wine-pi.vercel.app/api/health) · [/api/schemes](https://schemesetu-wine-pi.vercel.app/api/schemes) · [/api/govdata](https://schemesetu-wine-pi.vercel.app/api/govdata) — Neon Postgres database `schemesetu-db`, synced daily from data.gov.in

SchemeSetu helps Indian citizens discover government schemes they qualify for using rule-based AI eligibility matching. The front end is a single HTML/CSS/vanilla-JS file; the back end is a set of Vercel serverless API routes backed by a **Neon Postgres database** that is **synced every day from the Open Government Data Platform India (data.gov.in)**.

## Two Separate Portals

| Portal | Login URL | Primary schemes | Portal-specific profile field |
|---|---|---|---|
| 🚀 Entrepreneur | `#/entrepreneur` | 11 — PM Mudra, Startup India Seed Fund, PMEGP, CGSS, Stand-Up India, PM Vishwakarma, CGTMSE, PMFME, PM SVANidhi, Startup India Tax Exemption (80-IAC), MSME ZED Certification | Business type / stage |
| 🎓 Student | `#/student` | 10 — NSP, PM-Vidyalaxmi, Post Matric (SC), PM-USP CSSS, AICTE Pragati (girls), PM YASASVI, NMMS, INSPIRE-SHE, Post Matric (ST), PM Internship Scheme | Education level |

**Every dashboard lists all schemes in the database** — the 21 verified schemes plus every scheme record synced daily from data.gov.in (hundreds, growing with each sync) — each with its own match %, ranked for your profile and shown 24 at a time.

Each portal has its **own Log In / Sign Up**, its own accounts (an account created on one portal cannot log in to another), its own dashboard, scheme types, eligibility profile, saved schemes and AI assistant.

### Demo accounts (password `demo123`)
- demo.entrepreneur@schemesetu.in
- demo.student@schemesetu.in

Or click **Continue with Demo … Account** on any portal.

## Features

- **Portal picker + separate authentication:** Sign up / log in per portal, with email validation, minimum-6-character passwords (stored hashed), duplicate-account and wrong-portal checks. Sessions persist on reload.
- **Role dashboards:** Welcome banner, stats, "Explore by Type" cards, eligibility profile and scheme grid (all 21 schemes, ranked by match %) tailored to each portal.
- **AI Eligibility Matching Engine — 8 checks, 0–100%:** target group 25, age 15, income 15, gender 10, social category 10, **State / UT 10**, **rural / urban area 10** and **disability (PwD) 5**, with `Highly Eligible` (80%+ and every check met), `Partially Eligible` (50–79%) and `Not Eligible` badges and a plain-English explanation. For live data.gov.in records the rules (women-only, SC/ST/OBC, state, rural/urban, PwD, senior citizens) are read from the record's title, ministry and sector.
- **Search, Filters, Bookmarks & Details Modal:** Keyword search, type and match-level filters, per-account saved bookmarks, and a modal with benefits, eligibility rules, documents and official portal links.
- **Portal-aware AI Assistant:** Answers top matches, scheme-by-name questions, documents, how-to-apply and scheme types; answers about any of the 21 schemes with its match %.
- **Light & Dark Mode**, responsive mobile layout.

## Architecture

```
Browser (index.html) ──► /api/schemes   ─┐
                     ──► /api/govdata   ─┼─► Neon Postgres (Vercel Storage)
                     ──► /api/health    ─┘          ▲
Vercel Cron (daily 06:00 IST) ──► /api/sync ────────┘  ◄── api.data.gov.in/lists (OGD catalogue API)
```

| Route | What it does |
|---|---|
| `GET /api/schemes` | The 21 verified schemes (with eligibility rules) from the `schemes` table. Seeds the table from `data/schemes.json` on first use. `?portal=entrepreneur\|student` filters. |
| `GET /api/govdata` | Scheme datasets synced from data.gov.in (`gov_datasets` table). `?portal=entrepreneur\|student\|citizen`, `?q=search`, `?limit`, `?offset`. Returns counts per portal and the last successful sync. |
| `GET /api/sync` | Pulls the newest scheme datasets from the data.gov.in catalogue (keywords: scheme, yojana, scholarship, msme, startup, mission), classifies each into a portal and upserts it. Run daily by Vercel Cron (`vercel.json`). Without `CRON_SECRET`, manual runs are limited to one per 30 minutes. |
| `GET /api/health` | Database connection check, row counts and last sync status. |

**Database tables:** `schemes` (curated schemes as JSONB), `gov_datasets` (data.gov.in datasets), `sync_log` (one row per sync). They are created automatically on the first request.

If the API or database is unreachable, the website keeps working with the 21 built-in schemes.

### Environment variables (Vercel → Project → Settings → Environment Variables)

| Name | Required | Notes |
|---|---|---|
| `DATABASE_URL` | Yes | Added automatically when a Neon database is connected from Vercel → Storage. |
| `DATA_GOV_IN_API_KEY` | Optional | Free key from https://data.gov.in (My Account). The catalogue API works without it; a key gives higher rate limits. |
| `CRON_SECRET` | Optional | Any random string. When set, `/api/sync` only accepts `Authorization: Bearer <CRON_SECRET>` (Vercel Cron sends it automatically). |

### Data sources

- **Open Government Data Platform India** – catalogue API `https://api.data.gov.in/lists`, used for the daily sync of scheme datasets.
- **Verified schemes** – the 21 curated schemes in `data/schemes.json` (with links to official portals such as myScheme.gov.in).
- myScheme.gov.in has no public API and its Terms of Use do not allow automated scraping, so SchemeSetu only links to it. Official API access can be requested from NeGD (support-myscheme@digitalindia.gov.in).

## Run Locally

Open `index.html` in a browser to use the front end with the built-in schemes (no installation needed). To run the API locally, install the Vercel CLI, run `npm install`, set `DATABASE_URL`, and start `vercel dev`.

## Deploy on Vercel

1. Push this repository to GitHub and import it at https://vercel.com/new (**Framework Preset: Other**, no build command).
2. In the project, open **Storage → Create Database → Neon (Postgres)** and connect it to the project. This adds `DATABASE_URL`.
3. Redeploy, then open `/api/sync` once to fill the database. After that, Vercel Cron refreshes it every day.

## Editing Scheme Data

Edit `data/schemes.json` (used to seed the database) and the matching `SCHEMES_DATA` array in `index.html` (the offline fallback). Each scheme has a `role` (portal), a `type`, `rules` (age, income, gender, categories and an optional portal-specific `fit`), `documents` and an `applyLink`. Portal settings live in the `ROLES` object.

> Prototype note: user accounts are stored in the browser's localStorage. Always verify final guidelines on the official government portals.
