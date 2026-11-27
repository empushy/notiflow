# Public push pages: /this-week, /brand/:slug, /alerts

Added 2026-11-27. **Everything here is off by default.** Nothing is scheduled, deployed or wired to secrets.

| Page | Flag (build time) | What it shows |
|---|---|---|
| `/this-week` | `VITE_FEATURE_PUSH_PAGES=1` | Last 7 days: pushes per brand, busiest hours (Dublin), up to 6 pushes word for word, CTA to empushy.com/recap |
| `/brand/:slug` | `VITE_FEATURE_PUSH_PAGES=1` | Last 30 days for apps with 20+ pushes: pushes per day, offers (% off, free delivery, codes), 5 latest pushes |
| `/alerts` | `VITE_FEATURE_PUSH_ALERTS=1` (+ server `PUSH_ALERTS_ENABLED=1`) | "Email me when <brand> sends a push" (daily digest) sign-up |

All three read one small JSON file, the **push snapshot**, from `VITE_PUSH_SNAPSHOT_URL`
(default `/data/push-snapshot.sample.json`, a synthetic demo with invented brands, labelled "Demo data" on the page).
Every page carries the standard line, the counts caveat and the snapshot's "data to" time.

## The snapshot
`scripts/push_snapshot/build_snapshot.py` builds it (Python 3 with pandas, requests, google-auth):

```
python scripts/push_snapshot/build_snapshot.py --out push-snapshot.json             # last 31 days from Firebase
python scripts/push_snapshot/build_snapshot.py --cache RAW_DUMP.json --out x.json    # from a raw archive dump
python scripts/push_snapshot/build_snapshot.py --demo --out public/data/push-snapshot.sample.json
```

Env (names only): `FIREBASE_EMULATOR_KEY` (path to the service-account JSON), `PUSH_FEATURES_DIR` (folder with the
insights team's `push_features.py` and `bf_data.py`; default `../hub/team/insights`).

Redaction is **not** reimplemented: `push_features.frame_from_snapshot` cleans, de-duplicates (same text from one
app within 60 min counts once), scrubs names/order numbers/emails/phones, and marks personalised or embargoed copy
as not quotable. Those pushes are counted but never quoted. On top of that the generator drops any quote where
`push_features.leaks()` finds a forbidden word, and refuses to write the file if a package id appears anywhere.
Output is about 15 KB.

## Proposed data path (Kieran decides; nothing set up)
The site can't read Firebase directly (it needs the service-account key), and MongoDB stopped receiving data on
2026-04-24, so the existing API can't serve this. Options:

1. **Recommended: daily GitHub Action + public JSON file in Cloud Storage.** A scheduled workflow in
   empushy/notiflow (06:15 Dublin) runs `build_snapshot.py` with the Firebase key from a GitHub secret and uploads
   `push-snapshot.json` to a public Google Cloud Storage bucket (`Cache-Control: max-age=3600`, CORS GET for
   notiflow.empushy.com). Set `VITE_PUSH_SNAPSHOT_URL` to the object URL. The site and the data are decoupled: a failed
   run just leaves yesterday's file, and the page shows its "data to" time.
   Cost: GitHub Actions about 60 min/month (inside the free 2,000 min for private repos); Cloud Storage well under
   €1/month (one ~15 KB object; about 1 GB egress even at 50k page views). **About €0–1/month.**
   Needs: one bucket, one service account that can only write that bucket, GitHub secrets for both keys.
2. **Zero new resources: the Action commits the JSON to `public/data/`.** €0, no bucket or CORS, but every day a bot
   pushes to `main`, which is a production deploy. Fine technically; it means unattended daily prod deploys.
3. **Not recommended: an API endpoint on Render that reads Firebase.** It puts the Firebase key on Render, adds
   load and latency per view, and needs caching code. More moving parts for the same output.

The Pi is not a good host for the job: it isn't reachable remotely yet, and if it goes down the pages go stale
silently.

Before any of this runs in CI, `push_features.py` and `bf_data.py` must be in a repo the workflow can check out.
On 2026-11-27 they are **untracked** in `hub/team/insights/`. Either commit them to empushy/notiflow-hub and check
that repo out in the workflow, or copy them next to `build_snapshot.py`.

## Alerts sign-up
`api/alert-signup.js` (Vercel function, ESM) stores each sign-up as a row in the **same Google Sheet** as the
www.empushy.com/recap sign-ups (`signups` tab, `page` = `notiflow/alerts: SHEIN, Temu`). It uses the same Apps
Script, so no script change is needed. Env for the notiflow Vercel project: `RECAP_SHEET_WEBHOOK_URL`,
`RECAP_SHEET_SECRET`, `PUSH_ALERTS_ENABLED=1`. Without the Sheet vars, sign-ups are only logged
(`alert-signup NOT STORED`). No digest is sent yet: the prototype tests demand first. If people sign up, the
digest can go out from the same daily Action, using the snapshot plus the SMTP settings blog-automation already uses.

`vercel.json` now keeps `/api/*` out of the SPA rewrite so the function is reachable.

## Review locally
```
VITE_FEATURE_PUSH_PAGES=1 VITE_FEATURE_PUSH_ALERTS=1 npm run build && npx vite preview
```
then open /this-week, /brand/demo-fashion, /alerts (demo data). To review with real data, build a snapshot from a
raw dump into `dist/data/` (not committed) and set `VITE_PUSH_SNAPSHOT_URL` to it before building.
