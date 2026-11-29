# Public push pages: /this-week, /brand/:slug, /alerts

Added 2026-11-27. **Everything here is off by default.** Nothing is scheduled, deployed or wired to secrets.

| Page | Flag (build time) | What it shows |
|---|---|---|
| `/this-week` | `VITE_FEATURE_PUSH_PAGES=1` | Last 7 days: brands A to Z, each with its own pushes-per-day row (own scale), pushes by hour (Dublin), up to 6 pushes word for word, CTA to empushy.com/recap |
| `/brand/:slug` | `VITE_FEATURE_PUSH_PAGES=1` | Last 30 days for apps with 20+ pushes: pushes per day, offers (% off, free delivery, codes), 5 latest pushes |
| `/alerts` | `VITE_FEATURE_PUSH_ALERTS=1` (+ server `PUSH_ALERTS_ENABLED=1`) | "Email me when <brand> sends a push" (daily digest) sign-up |

All three read one small public JSON file, the **push snapshot**, from `VITE_PUSH_SNAPSHOT_URL`
(default `/data/push-snapshot.sample.json`, a synthetic demo with invented brands, labelled "Demo data" on the page).
Every page carries the standard line, the counts caveat and the snapshot's "data to" time.

No volume ranking: brands are listed by name, never by how many pushes they sent, and no page says which brand
sent the most. Each brand's chart is on its own scale.

## The snapshot
Built daily by a private job that is **not in this repo**. Only aggregates and redacted quotes go in:
personalised pushes are counted but never quoted, and the build refuses to write a file that contains an app
package id. Shape (schema 3):

- `generated_utc`, `data_to`, `caveat`, `demo`
- `week`: `from`, `to`, `days`, `pushes`, `brands` (`name`, `slug`, `pushes`, `per_day`; A to Z), `hours` (24),
  `examples` (up to 6 quotes), `personalised_not_quoted`
- `brand_pages`: only brands with 20+ pushes in 30 days: `name`, `slug`, `pushes`, `days`, `per_day`,
  `busiest_hours`, `offers`, `recent` (5 quotes), `personalised_not_quoted`
- `alert_brands`

The competitor tracker's per-brand data is **not** in this file; it is served by the API to allowlisted users
only (see `docs/tracker.md`).

## Alerts sign-up
`api/alert-signup.js` (Vercel function, ESM) stores each sign-up as a row in the same sign-up Sheet as the
www.empushy.com/recap sign-ups (`signups` tab, `page` = `notiflow/alerts: <brands>`). Env for the notiflow
Vercel project: `RECAP_SHEET_WEBHOOK_URL`, `RECAP_SHEET_SECRET`, `PUSH_ALERTS_ENABLED=1`. Without the Sheet vars,
sign-ups are only logged (`alert-signup NOT STORED`). No digest is sent yet: the prototype tests demand first.

`vercel.json` keeps `/api/*` out of the SPA rewrite so the function is reachable.

## Review locally
```
VITE_FEATURE_PUSH_PAGES=1 VITE_FEATURE_PUSH_ALERTS=1 npm run build && npx vite preview
```
then open /this-week, /brand/demo-fashion, /alerts (demo data). Never commit a real snapshot to this repo; to review
with one, put it in `dist/data/` after building and point `VITE_PUSH_SNAPSHOT_URL` at it.
