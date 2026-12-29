# Competitor tracker: /tracker and /tracker/digest

> **Switched off (decision 19, 2026-12-08).** The watchlist (/watchlist, docs in src/pages/Watchlist.jsx and the api
> app/routes/watchlist.py) is the EUR 99 product. VITE_FEATURE_TRACKER, VITE_FEATURE_TRACKER_EXPORT and
> VITE_FEATURE_COPY_CHECK are default OFF in src/flags.js (only "1" turns them on), and /tracker, /tracker/digest and
> /tracker/copy-check redirect to /watchlist (src/routes.jsx REDIRECTS). On the api, TRACKER_ENABLED,
> TRACKER_EXPORT_ENABLED and TRACKER_COPYCHECK_ENABLED are default OFF too, so /web/tracker/* answers 404.
> The rest of this page describes the tracker as built, kept for reference.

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

## Access: flag + allowlist (free testers)
| Where | Name | Value |
|---|---|---|
| Vercel (notiflow web, build time) | `VITE_FEATURE_TRACKER` | default OFF again since decision 19 (2026-12-08): `1` adds the /tracker and /tracker/digest routes; unset or `0` = they redirect to /watchlist |
| Vercel | `VITE_NOTIFLOW_API_URL`, `VITE_AUTH0_*` | already set |
| Render (notiflow-api) | `TRACKER_ENABLED` | on by default since 2026-12-08: `/web/tracker/*` live unless `0` (then 404) |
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

## Paid plan: pricing page, Stripe Checkout, request a brand (added 2026-11-29, off by default)
Tracker: **€99/month** or **€990/year** (2 months free). Not VAT-registered, so prices are final: no tax is added at
checkout. Free = the tools + weekly snapshot email. Custom = "talk to us" (mailto).

| Where | Name | Value |
|---|---|---|
| Vercel (build time) | `VITE_FEATURE_TRACKER_BILLING` | `1` (with `VITE_FEATURE_TRACKER=1`) swaps /pricing to the new page and shows subscribe/billing links on /tracker |
| Vercel | `RECAP_SHEET_WEBHOOK_URL`, `RECAP_SHEET_SECRET` | already set; the free plan's weekly email sign-up (`api/weekly-signup.js`) writes to the "weekly" tab |
| API | `TRACKER_BILLING_ENABLED` | `1` (with `TRACKER_ENABLED=1`) turns on `/web/billing/*` (404 otherwise) |
| API | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Stripe secret key and the webhook signing secret |
| API | `STRIPE_PRICE_TRACKER_MONTHLY`, `STRIPE_PRICE_TRACKER_ANNUAL` | the two Stripe price ids |
| API | `TRACKER_WEB_URL` | optional, default `https://notiflow.empushy.com` (Checkout/portal return here) |
| API | `STRIPE_ALLOW_LIVE` | must be `1` before a live key (`sk_live_...`) or live webhook events are accepted |

With the web flag off, /pricing shows the old page and nothing below is linked.

**Flow:** /pricing → "Start tracking" (signs in first if needed, then comes back and continues) →
`POST /web/billing/checkout {plan}` → Stripe Checkout → back to `/tracker?checkout=success`, which waits a few
seconds for the webhook, then shows the brand picker. Cancelled checkouts return to `/pricing?checkout=cancelled`.

**API** (`api/app/routes/billing.py`, Auth0 Bearer except the webhook):
- `POST /web/billing/checkout` `{plan: "monthly"|"annual"}` → `{url}`. 409 `already_subscribed`, 503 `billing_not_configured`.
- `POST /web/billing/portal` → `{url}` of the Stripe customer portal (cancel, change card, invoices). 404 if no subscription.
- `POST /web/billing/webhook`: signature checked with `STRIPE_WEBHOOK_SECRET`. Handles `checkout.session.completed`,
  `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_failed`; sets
  `tracker_access.active` on the user (on: paid checkout, subscription `active`/`trialing`; off: any other status,
  deleted, payment failed). Older events never overwrite newer ones. Everything else gets 200 and is ignored.

**Access** = active paid subscription **or** verified allowlisted email (free testers keep working). `GET /web/tracker/me`
now also returns `billing` (`{source: "stripe", plan, status, current_period_end, cancel_at_period_end, can_manage}` or
`{source: "allowlist"}`); 403s carry `can_subscribe`.

**Brands:** only brands that meet the rule can be picked (`PUT /brands` returns 400 `brand_not_tracked` otherwise).
`GET /web/tracker/catalogue` (public) lists them, names and categories only, A to Z, so buyers can check before paying.
**Request a brand:** `POST /web/tracker/requests` `{brand, store_url?}`, public, 10 per hour per IP, honeypot field; the
email is stored only for signed-in users. Counts for Kieran: `GET /admin/brand-requests` with header `X-Admin-API-Key`
(add `?emails=1` for requesters' emails).

Review locally: `VITE_FEATURE_TRACKER=1 VITE_FEATURE_TRACKER_BILLING=1 npm run dev`, then `/pricing?preview=1`
(demo catalogue; "Start tracking" shows the opening-checkout state and goes nowhere) or `/pricing?preview=checkout&plan=annual`.

## Market tracker: pick a market, not brands (added 2026-11-30, off by default)
Same price, same Stripe product, same checkout and webhook as the paid plan above. The buyer picks one market instead
of brands and gets a market-wide digest; nothing names, counts or ranks the apps in a market.

| Where | Name | Value |
|---|---|---|
| Vercel (build time) | `VITE_FEATURE_MARKET_TRACKER` | `1` (with `VITE_FEATURE_TRACKER=1`; the /pricing card also needs `VITE_FEATURE_TRACKER_BILLING=1`) |
| API | `MARKET_TRACKER_ENABLED` | `1` (with `TRACKER_ENABLED=1`) turns on `/web/tracker/markets` and `market` at checkout |
| API | `MARKET_TRACKER_MARKETS` | optional, comma-separated keys on sale; default `news,streaming,games` |

Markets: `news` (News & weather, weekly), `streaming` (Entertainment & video, weekly), `games` (Mobile games,
monthly). `retail` and `health` exist but are not on sale until they are busy enough.

- /pricing: the paid card becomes "Market tracker" with a market choice; the brand list is replaced by a real sample
  digest page (`public/market-tracker/sample-entertainment-video-p1.png`, page 1 only).
- `POST /web/billing/checkout {plan, market}`: `market` must be on sale (400 `unknown_market`; 400
  `market_tracker_disabled` with the API flag off). It goes into the Checkout and subscription metadata.
- Webhook: `checkout.session.completed` saves it on the user as `tracker_markets: {markets: [key], source, updated_at}`;
  subscription events only fill it in when the user has none (a picker change is never undone).
- `GET /web/tracker/markets` (public) → `{markets: [{key, label, cadence}], max_markets: 1}`.
  `PUT /web/tracker/markets {markets: [key]}` (signed in, with access) switches market. `/me` adds `markets`,
  `open_markets`, `max_markets`.
- /tracker: a subscriber without brand picks sees their market and can switch it. Allowlisted testers can still open
  the brand picker. A checkout without `market` still sells the brand tracker.
- The digest itself is not sent by this repo.

Review locally: `VITE_FEATURE_TRACKER=1 VITE_FEATURE_TRACKER_BILLING=1 VITE_FEATURE_MARKET_TRACKER=1 npm run dev`, then
`/pricing?preview=1` or `/tracker?preview=1&market=news`.

## Weekly digest (generator + preview only)
`src/utils/trackerDigest.js` → `buildDigest(data, slugs)` → `{subject, text, html}`. Per brand: the change in
sending against its own previous week (e.g. +50%; never push counts), days with a push (of 7), send hours in UTC, 30-day offer
shares, up to 3 of this week's pushes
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
2. Push api (deploys; `TRACKER_ENABLED` is on by default since 2026-12-08) and set `TRACKER_ALLOWLIST` on Render.
3. Push web (`VITE_FEATURE_TRACKER` off by default since decision 19; `1` on Vercel + redeploy turns it on).
4. Sending the digest: a weekly job that reads users with `tracker.brands` and an allowlisted email, calls
   `buildDigest`, and sends via the existing SMTP settings; needs an unsubscribe link and a consent line at pick
   time before it sends.
5. Paid: see "Paid plan" above. The Stripe setup steps (products, prices, webhook, portal) are in the private ops repo.
