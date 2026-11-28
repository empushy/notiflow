# Competitor tracker: /tracker and /tracker/digest

Added 2026-11-28. **Off by default.** Nothing is deployed, scheduled or sent. This is the self-serve version of the
€250 Christmas competitor tracking: sign in, pick up to 4 brands, see each brand's own timeline, preview a weekly email.

## What the user sees
- **/tracker**, signed out: an "early access" panel with a Sign in button (Auth0, returns to /tracker).
- Signed in but not allowlisted: "<email> isn't on the early-access list yet. Email kieran@empushy.com."
  (Unverified emails are told to verify first.)
- Allowlisted, no picks yet: the brand picker, grouped by category (Fashion, Marketplaces, ...), up to 4.
  The page states the coverage by category and the data rule; it never says how many apps are covered.
- Allowlisted with picks:
  - **Live timeline**: the latest pushes of the picked brands, word for word, newest first (up to 12).
  - One panel **per brand**: pushes in 30 days, pushes per week, days with a push, biggest % off; pushes per day
    (30 bars); send hours (24 bars, Dublin); offers (% off, free delivery/returns, promo codes, most used % off).
  - Brands are never ranked or charted against each other.
- **/tracker/digest**: the weekly email for the user's picks (subject, HTML in a sandboxed iframe, plain text).
  It says plainly that it is a preview and is not being sent.

## Which brands are offered (the threshold)
Set in `scripts/push_snapshot/build_snapshot.py` (`TRACKER_*`) and shown on the page:

> 10+ pushes in the last 30 days, on at least 7 different days, with one in the last 7 days.

About 2–3 pushes a week spread across the month: enough for a per-day pattern, typical send hours and an offer
mix, and the "last 7 days" rule drops brands whose capture has gone quiet. The public /brand page keeps its
stricter 20-push bar (`public_page` in the snapshot). On the 2026-11-27 data the rule passes 4 brands (2 with a
20-push bar). Brands sorted by name, never by volume.

## Data path
The same daily **push snapshot** as /this-week and /brand (`VITE_PUSH_SNAPSHOT_URL`, built from the Firebase
archive by `build_snapshot.py`; see `docs/push-pages.md`). Snapshot schema 2 adds, per brand entry: `category`,
`public_page`, `hours` (24), `active_days`, `last_push`, up to 10 `recent` quotes with an ISO `at`; and a top-level
`tracker` block (`brands`, `categories`, `rule`, `max_brands`). Redaction is still entirely
`hub/team/insights/push_features.py` (scrub, quotable, leaks); personalised pushes are counted, never quoted.
No new service and no Mongo push data (Mongo has been stale since 2026-04-24).

Note: the snapshot is a public file, so a tracker brand's numbers and latest pushes can be fetched by anyone who
finds the URL; the allowlist gates the tracker UI, not the data. Fine for free testers. Before charging, move the
per-brand block to a private object served through the API (see "Going live").

## Access: flag + allowlist (no Stripe yet)
| Where | Name | Value |
|---|---|---|
| Vercel (notiflow web, build time) | `VITE_FEATURE_TRACKER` | `1` adds the /tracker and /tracker/digest routes |
| Vercel | `VITE_NOTIFLOW_API_URL`, `VITE_AUTH0_*` | already set |
| Render (notiflow-api) | `TRACKER_ENABLED` | `1` turns on `/web/tracker/*` (404 otherwise) |
| Render | `TRACKER_ALLOWLIST` | comma-separated emails, case-insensitive, e.g. `a@tcd.ie,b@example.com` |

API (`api/app/routes/tracker.py`, mounted at `/web/tracker`, Auth0 Bearer token):
- `GET /web/tracker/me` → 200 `{access: true, email, brands, max_brands}` or 403 `{access: false, reason}`
  (`not_on_allowlist`, `email_not_verified`, `email_unavailable`).
- `PUT /web/tracker/brands` `{brands: [slug, ...]}` (max 4) → saved on the user's Mongo `users` doc as
  `tracker: {brands, updated_at}`.
Access needs the email to be on the list **and verified** in Auth0 (from the token or Auth0 /userinfo, cached
10 min), so nobody can sign up with a tester's address and get in.

**Add a tester:** Render → notiflow-api → Environment → edit `TRACKER_ALLOWLIST`, append `,their@email`, Save
(Render restarts the service, about a minute). They sign in at notiflow.empushy.com/tracker with that email
(Google sign-in or a verified email/password account). Remove someone by deleting their address.

## Weekly digest (generator + preview only)
`src/utils/trackerDigest.js` → `buildDigest(snapshot, slugs)` → `{subject, text, html}`. Per brand: pushes this
week vs its own previous week, days with a push, usual send hours, 30-day offers, up to 3 of this week's pushes
word for word. Used by /tracker/digest and by the CLI:

```
node scripts/tracker_digest/preview.mjs --snapshot public/data/push-snapshot.sample.json --brands demo-fashion,demo-beauty --out digest.html
```

## Review locally
```
VITE_FEATURE_PUSH_PAGES=1 VITE_FEATURE_TRACKER=1 npm run dev
```
then open `http://localhost:5173/tracker?preview=1`. `?preview=1` works only under `npm run dev`
(`import.meta.env.DEV`): no sign-in or API, picks kept in localStorage, demo snapshot. Built bundles ignore it.
API tests: `cd api && python -m pytest tests -q` (no network or Mongo needed).

## Going live (Kieran)
1. Data: set up the daily snapshot job (`docs/push-pages.md`, option 1) and `VITE_PUSH_SNAPSHOT_URL`.
2. Push api (deploys) and set `TRACKER_ENABLED=1` + `TRACKER_ALLOWLIST` on Render.
3. Push web and set `VITE_FEATURE_TRACKER=1` on Vercel, redeploy.
4. Sending the digest: a weekly job (same GitHub Action as the snapshot) that reads users with `tracker.brands`
   and an allowlisted email, calls `buildDigest`, and sends via the existing SMTP settings; needs an unsubscribe
   link and a consent line at pick time before it sends.
5. Paid: Stripe Checkout sets `tracker_access` on the user (replace or extend the allowlist check), and the
   per-brand data moves behind `GET /web/tracker/data` so only paying users can read it.
