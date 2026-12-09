# Launch review: RateMyNaijaLecturer

Reviewed 2026-12-08 by Claude, at Dr. Max's request (priority 3: "get it live").
Scope: the code in `src/`, the data in `data/`, dependencies, and the disclaimer. This is an engineering review, not legal advice; the legal points are risks to put to a Nigerian lawyer, not conclusions.

> **Update 2026-12-08 (branch `launch-hardening`):** A1–A5 are fixed and tested end to end. Policy: abuse-tagged reviews and new-lecturer suggestions are held for moderation (Dr. Max moderates at `/admin`); untagged reviews publish immediately. Section B (legal) still needs a lawyer. Deployment steps: `DEPLOY.md`.

**Original verdict: not launchable as is.** The site would publish unmoderated allegations, including sexual harassment, against 2,404 real, named lecturers, with no way to remove them, and its storage would lose data or fail outright on a typical host.

---

## A. Blockers

### A1. No moderation exists, but the site claims it does
- Every review is public the moment it is posted (`status: "unreviewed"` is stored, but nothing hides unreviewed reviews).
- There is no admin page, no review queue and no way to remove a review except hand-editing `data/reviews.json`.
- The disclaimer promises a "moderation team", "Verified/Unverified" labels (the code uses `reviewed/unreviewed`) and "contact us" for takedowns, but there is no contact address anywhere on the site.
- **Fix:** hold back any review carrying an abuse tag, at least, until a moderator approves it; that is the defamation exposure. Add an admin queue (approve, reject, edit, remove) behind authentication, a "Report this review" button on every review, and a real takedown contact with a stated response time.

### A2. Anyone can create a "lecturer" with any name
- `POST /api/lecturers` and the review form's free-text lecturer name create new public lecturer profiles with no checks. Someone could invent a profile for any real person (a classmate, an ex) and attach a sexual-harassment tag to it.
- **Fix:** reviews may only target lecturers in the sourced directory. A lecturer not listed becomes a *suggestion* that a moderator verifies against the university's staff page before it goes live. Remove the public `POST /api/lecturers`.

### A3. No protection against spam or manipulation
- No rate limiting on reviews, votes or lecturer creation, and no CAPTCHA; a script can post thousands of reviews.
- The vote "fingerprint" is supplied by the client (`VoteButtons.tsx`), so anyone can cast unlimited votes by sending new fingerprints.
- **Fix:** rate-limit per IP (a hash, not stored long term; see C2) and add a CAPTCHA (Cloudflare Turnstile is free and privacy-friendly) on review submission. Vote limits must be enforced on the server.

### A4. Storage won't survive deployment
- Data is stored as JSON files that the server rewrites. On Vercel and similar serverless hosts the filesystem is read-only or ephemeral, so reviews would fail or vanish on the next deploy.
- On a normal server it still loses data: each request reads the whole file, modifies it and writes it back, so two reviews posted at the same moment overwrite each other (`writeQueue` orders the writes but not the read-modify-write).
- **Fix:** move to a database. Postgres on Supabase or Neon has a free tier and fits the current schema; the 2,404-lecturer directory imports from `data/lecturers.json`.

### A5. Vulnerable dependencies
- `npm audit` (production): 1 critical (`next` 14.2.35: request smuggling and denial-of-service advisories) and 3 high (`postcss`, `nanoid`, `source-map-js`).
- **Fix:** upgrade Next.js to the latest patched release (ideally 15.x) and re-run the audit.

---

## B. Legal risks (to confirm with a Nigerian lawyer before launch)

1. **Defamation.** Nigerian law has no equivalent of the US "Section 230" platform immunity. A site that publishes, and especially one that *promotes* via abuse tags and safety ratings, allegations against identifiable individuals can be treated as their publisher. Pre-moderating allegation-bearing reviews (A1) and fast takedown are the main mitigations.
2. **Cybercrimes (Prohibition, Prevention, etc.) Act 2015, s. 24 (cyberstalking / false messages),** as amended in 2024. It has been used against online critics in Nigeria. The operator's personal exposure is real. **Consider operating through a company, not personally.**
3. **Nigeria Data Protection Act 2023.** Lecturers' names combined with allegations are personal data, and allegations of sexual misconduct are likely *sensitive* personal data. That needs a privacy notice, a stated lawful basis (probably legitimate interests: student safety), a named data controller, a route for data-subject requests (access, correction, erasure), and possibly registration with the NDPC depending on volume.
4. **Your safety and exposure.** The site will anger powerful people. Decide what operator identity appears publicly (WHOIS privacy, a company name, a contact mailbox that isn't personal).
5. **Disclaimer accuracy.** It currently claims things that aren't true: moderation, "Verified" labels, a contact route, and "we do not track IP addresses" (hosts log IPs by default; A3's rate limiting needs short-lived IP hashes). Inaccurate terms weaken the protection they're meant to give. Rewrite it after the fixes so it describes what the site actually does.

---

## C. Recommended hosting (once A1–A5 are fixed)

| Piece | Recommendation | Cost |
|---|---|---|
| App | Vercel (Hobby, then Pro if it gains traction) | free → $20/mo |
| Database | Supabase Postgres (Nigeria-friendly latency via EU region) | free tier |
| Spam control | Cloudflare Turnstile | free |
| Domain + DNS | a neutral domain behind Cloudflare, WHOIS privacy on | ~$10–15/yr |
| Takedown inbox | a role address on the domain (e.g. reports@) | free with domain email forwarding |

## D. Suggested order of work
1. Database migration plus the server-side data layer (A4).
2. Restrict lecturer creation and add suggestions (A2).
3. Moderation queue with admin auth, the report button and takedown contact (A1).
4. Rate limits, Turnstile and server-side votes (A3).
5. Next.js upgrade and audit (A5).
6. Rewrite the disclaimer and privacy notice to match → **lawyer review** → soft launch at one or two universities → widen.

Steps 1–5 are engineering Claude can do; step 6 needs Dr. Max's decisions (operator entity, contact address, moderators) and a lawyer.
