# SchemeSetu – Scheme Matching for Marginalized Entrepreneurs

**Entrepreneur & Citizen Scheme Discovery Platform**

🔗 **Live demo:** https://schemesetu-wine-pi.vercel.app

SchemeSetu is a zero-dependency, single-file front-end prototype built with plain HTML, CSS, and vanilla JavaScript. It helps Indian citizens discover government schemes they qualify for using rule-based AI eligibility matching.

## Two Separate Portals

| Portal | Login URL | Primary schemes | Portal-specific profile field |
|---|---|---|---|
| 🚀 Entrepreneur | `#/entrepreneur` | 11 — PM Mudra, Startup India Seed Fund, PMEGP, CGSS, Stand-Up India, PM Vishwakarma, CGTMSE, PMFME, PM SVANidhi, Startup India Tax Exemption (80-IAC), MSME ZED Certification | Business type / stage |
| 🎓 Student | `#/student` | 10 — NSP, PM-Vidyalaxmi, Post Matric (SC), PM-USP CSSS, AICTE Pragati (girls), PM YASASVI, NMMS, INSPIRE-SHE, Post Matric (ST), PM Internship Scheme | Education level |

**21 schemes in total. Every dashboard lists all 21 schemes**, each with its own match % — the portal's primary schemes rank first.

Each portal has its **own Log In / Sign Up**, its own accounts (an account created on one portal cannot log in to another), its own dashboard, scheme types, eligibility profile, saved schemes and AI assistant.

### Demo accounts (password `demo123`)
- demo.entrepreneur@schemesetu.in
- demo.student@schemesetu.in

Or click **Continue with Demo … Account** on any portal.

## Features

- **Portal picker + separate authentication:** Sign up / log in per portal, with email validation, minimum-6-character passwords (stored hashed), duplicate-account and wrong-portal checks. Sessions persist on reload.
- **Role dashboards:** Welcome banner, stats, "Explore by Type" cards, eligibility profile and scheme grid (all 21 schemes, ranked by match %) tailored to each portal.
- **AI Eligibility Matching Engine:** 0–100% score (portal fit 30, age 25, income 25, gender & social category 20) with `Highly Eligible` (80%+), `Partially Eligible` (50–79%) and `Not Eligible` (<50%) badges and a plain-English explanation.
- **Search, Filters, Bookmarks & Details Modal:** Keyword search, type and match-level filters, per-account saved bookmarks, and a modal with benefits, eligibility rules, documents and official portal links.
- **Portal-aware AI Assistant:** Answers top matches, scheme-by-name questions, documents, how-to-apply and scheme types; answers about any of the 21 schemes with its match %.
- **Light & Dark Mode**, responsive mobile layout.

## Run Locally

Download or clone this repository and open `index.html` in any web browser — no installation or build step required.

## Deploy on Vercel

1. Push this repository to GitHub.
2. Import the repository at https://vercel.com/new.
3. Choose **Framework Preset: Other** (no build command needed) and click **Deploy**.

## Editing Scheme Data

Open `index.html` and edit the `SCHEMES_DATA` array inside the `<script>` tag. Each scheme has a `role` (portal), a `type`, `rules` (age, income, gender, categories and an optional portal-specific `fit`), `documents` and an `applyLink`. Portal settings live in the `ROLES` object.

> Prototype note: accounts and data are stored in the browser's localStorage. Always verify final guidelines on the official government portals.
