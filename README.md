# RateMyNaijaLecturer

A platform for Nigerian university students to anonymously share genuine
experiences with lecturers — teaching quality, safety, and misconduct —
to promote transparency and accountability in Nigerian higher education.

All reviews are anonymous and unverified opinions; see
[`/disclaimer`](src/app/disclaimer/page.tsx) for full terms.

## Features

- Browse universities and their lecturers by department
- Search lecturers and universities by name
- Submit a review (teaching rating, safety rating, free text, optional
  abuse tags: harassment, extortion, intimidation, grade manipulation,
  verbal abuse)
- Upvote/downvote reviews
- Per-lecturer aggregate teaching/safety ratings, computed from reviews

## Tech stack

Next.js 14 (App Router) · React 18 · TypeScript · Tailwind CSS. Data is
stored as flat JSON files under `data/` (no database) — see `src/lib/data.ts`
for the read/write layer and `src/lib/types.ts` for the schema.

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

```bash
npm run build   # production build
npm run lint    # eslint
```

## Data

| File | Contents |
|---|---|
| `data/universities.json` | 80 Nigerian universities (federal/state/private) with departments |
| `data/lecturers.json` | Lecturer directory — name, department, university, aggregate ratings |
| `data/reviews.json` | Student-submitted reviews |
| `data/votes.json` | Upvote/downvote records |

### Lecturer directory provenance

The lecturer directory (2,404 entries across 78 of 80 universities, as of
the last data pipeline run) was seeded from each university's own public
staff/department pages, not hand-entered. For every lecturer, the source
page is recorded in `data/staging/<university-id>.json` (not loaded by the
app, kept for audit/traceability).

Two universities have no entries because the underlying data genuinely
doesn't exist, not because of a scraping gap: **FUDUTSINMA** (the live
site has no staff sub-pages at all yet) and **FUWUKARI** (the site's
department pages serve identical fake placeholder names recycled across
unrelated departments — excluded rather than ingested).

Ratings start at zero for every seeded lecturer; they only move once real
reviews come in.

### Re-running or extending the data pipeline

- `scripts/university-domains.json` — resolved official domain per
  university (plus `mode: archive` for sites that block live fetches, and
  `mode: skip` for ones currently unreachable).
- `scripts/merge_lecturers.py` — rebuilds `data/lecturers.json` from
  `data/staging/*.json`, dedupes, matches departments against each
  university's known list (backfilling new ones it finds), and writes
  `scripts/merge-report.json` with per-university counts.
- `data/university_updates.csv` — manual template for adding a university
  or department (`add_university` / `add_department` rows).

To add a university or department, update `universities.json` (or the
CSV template) and `scripts/university-domains.json`, drop a matching
`data/staging/<id>.json`, then re-run `python3 scripts/merge_lecturers.py`.

## Project structure

```
src/app/              Next.js App Router pages + API routes
src/components/       UI components (forms, cards, layout)
src/lib/              types.ts, data.ts (JSON read/write), constants.ts, utils.ts
data/                 JSON "database" + staging/ provenance + CSV import template
scripts/              Data pipeline: domain map, merge script, merge report
```
