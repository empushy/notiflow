# Competitor tracker: /tracker and /tracker/digest

Added 2026-11-28, data moved behind the API 2026-11-29. **Off by default.** Nothing is deployed, scheduled or sent.
This is the self-serve version of the €250 Christmas competitor tracking: sign in, pick up to 4 brands, see each
brand's own timeline, preview a weekly email.

## What the user sees
- **/tracker**, signed out: an "early access" panel with a Sign in button (Auth0, returns to /tracker).
- Signed in but not allowlisted: "<email> isn't on the early-access list yet. Email kieran@empushy.com."
  (Unverified emails are told to verify first.)
- Allowlisted, no picks yet: the brand picker, grouped by category (Fashion, Marketplaces, ...), up to 4.
  The page states the coverage by category and the data rule; it never says how many apps are covered.
- Allowlisted with picks:
  - **Live timeline**: the latest pushes of the picked brands, word for word, newest first.
  - One panel **per brand**: pushes in 30 days, pushes per week, days with a push, biggest % off; pushes per day
    (30 bars); send hours (24 bars, Dublin); offers (% off, free delivery/returns, promo codes).
  - Brands are never ranked or charted against each other.
- **/tracker/digest**: the weekly email for the user's picks (subject, HTML in a sandboxed iframe, plain text).
  It says plainly that it is a preview and is not being sent.

## Which brands are offered (the threshold)
> 10+ pushes in the last 30 days, on at least 7 different days, with one in the last 7 days.

About 2–3 pushes a week spread across the month: enough for a per-day pattern, typical send hours and an offer
mix, and the "last 7 days" rule drops brands that have gone quiet. The rule is applied when the data is built and
shown on the page (the API returns it as `tracker.rule`). Brands are sorted by name, never by volume.

## Data: served only by the API
The per-brand tracker data is **not** in the public push snapshot or any other public file. The page reads it from
`GET /web/tracker/data`, which only answers allowlisted users with a verified email, and returns:

- `tracker.brands`: the brands that pass the rule, as `{slug, name, category}` only, A to Z (for the picker);
- `tracker.categories`, `tracker.rule`, `tracker.max_brands`;
- `brand_pages`: the full per-brand data **for the caller's own saved picks only** (max 4);
- `data_to`, `caveat`, `demo`.

It returns 503 `no_data` until the private daily build has written the data. How that build works and where it
runs is documented in the private ops repo, not here.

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
- `PUT /web/tracker/brands` `{brands: [slug, ...]}` (max 4) → saved on the user's record as
  `tracker: {brands, updated_at}`.
- `GET /web/tracker/data` → as above; same 403s.

Access needs the email to be on the list **and verified** in Auth0 (from the token or Auth0 /userinfo, cached
10 min), so nobody can sign up with a tester's address and get in.

**Add a tester:** Render → notiflow-api → Environment → edit `TRACKER_ALLOWLIST`, append `,their@email`, Save
(Render restarts the service, about a minute). They sign in at notiflow.empushy.com/tracker with that email
(Google sign-in or a verified email/password account). Remove someone by deleting their address.

## Weekly digest (generator + preview only)
`src/utils/trackerDigest.js` → `buildDigest(data, slugs)` → `{subject, text, html}`. Per brand: pushes this
week vs its own previous week, days with a push, usual send hours, 30-day offers, up to 3 of this week's pushes
word for word. Used by /tracker/digest and by the CLI (synthetic sample data):

```
node scripts/tracker_digest/preview.mjs --data public/data/tracker-data.sample.json --brands demo-fashion,demo-beauty --out digest.html
```

## Review locally
```
VITE_FEATURE_PUSH_PAGES=1 VITE_FEATURE_TRACKER=1 npm run dev
```
then open `http://localhost:5173/tracker?preview=1` (or `?preview=demo-fashion,demo-beauty` to seed picks).
`?preview` works only under `npm run dev` (`import.meta.env.DEV`): no sign-in or API, picks kept in localStorage,
synthetic data from `public/data/tracker-data.sample.json`. Built bundles ignore it.
API tests: `cd api && python -m pytest tests -q` (no network or database needed).

## Going live (Kieran)
1. Data: the private daily build writes the tracker data (steps in the private ops repo).
2. Push api (deploys) and set `TRACKER_ENABLED=1` + `TRACKER_ALLOWLIST` on Render.
3. Push web and set `VITE_FEATURE_TRACKER=1` on Vercel, redeploy.
4. Sending the digest: a weekly job that reads users with `tracker.brands` and an allowlisted email, calls
   `buildDigest`, and sends via the existing SMTP settings; needs an unsubscribe link and a consent line at pick
   time before it sends.
5. Paid: Stripe Checkout sets `tracker_access` on the user (replace or extend the allowlist check in `_access()`);
   `/data` already serves only signed-in, allowed users.
