# Deploying RateMyNaijaLecturer

The app runs on Vercel with a Supabase Postgres database. Locally it needs nothing:
`npm run dev` uses a built-in PGlite database in `./.pglite`, seeded from `data/`.

## 1. Accounts (Dr. Max, about 20 minutes)
1. **Supabase** (supabase.com): create a project in region **eu-west** (closest to Nigeria). Save the database password.
2. **Cloudflare** (dash.cloudflare.com) → Turnstile → *Add site* → your domain. Copy the **site key** and **secret key**.
3. **Vercel** (vercel.com): sign in with GitHub (DrMax-RethinkNaija) and import the `Naija_Uni_Rate` repo.
4. **Domain** (optional at first; Vercel gives a `*.vercel.app` address). Use WHOIS privacy and a role mailbox such as `reports@yourdomain`.

## 2. Load the database (once)
Supabase → Project Settings → Database → Connection string. Use the **Session / direct** string (port 5432):

    DATABASE_URL='postgresql://postgres:...@db.xxxx.supabase.co:5432/postgres' node scripts/db-setup.mjs

Expected output: `80 universities, 2404 lecturers in database`. Safe to re-run.

## 3. Vercel environment variables
| Name | Value |
|---|---|
| `DATABASE_URL` | Supabase **Transaction pooler** string (port **6543**) |
| `APP_SECRET` | output of `openssl rand -hex 32` |
| `ADMIN_PASSWORD` | 16+ characters, kept in a password manager |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | from Cloudflare |
| `TURNSTILE_SECRET_KEY` | from Cloudflare |
| `NEXT_PUBLIC_CONTACT_EMAIL` | the takedown address shown on the Disclaimer page |

Without `TURNSTILE_SECRET_KEY`, production **rejects** all reviews and reports (fails closed).

## 4. Moderating
Go to `/admin` and sign in with `ADMIN_PASSWORD`.
- **Waiting for approval:** reviews with abuse tags, and reviews of suggested new lecturers. Check a suggested name against the department's staff page before approving; approving creates the lecturer.
- **Open reports:** published reviews someone reported. *Take down* hides the review; *Keep* dismisses the reports.
- Takedown emails go to the contact address. The Disclaimer promises a response within 7 days.

## What is stored
Reviews with no author identity. Daily-salted HMAC hashes of IP addresses, used for rate limiting and one-vote-per-person, are deleted after 2 days. No raw IPs, accounts or emails are stored. `data/reviews.json` and `data/votes.json` are no longer used.
