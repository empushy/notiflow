// POST /api/state-of-push-signup  { email, company_site (honeypot) }
// The "email me the report" form on /state-of-push (State of App Push 2026). One row in the "signups" tab of the
// same Google Sheet as the recap sign-ups, with page = "state-of-push", so no Apps Script change is needed.
// The report is emailed by hand for now; the PDF is never in this repo.
// Env (Vercel project settings for this app, names only):
//   RECAP_SHEET_WEBHOOK_URL, RECAP_SHEET_SECRET  (see _lib/sheet.js)
//   STATE_OF_PUSH_ENABLED=1     otherwise this returns 404, matching VITE_FEATURE_STATE_OF_PUSH being off
//   STATE_OF_PUSH_REPORT_URL    optional download link for the PDF, empty by default. When set, it is returned
//                               after a valid sign-up and the page shows a download button; it is never in the bundle.
import { appendRow, readBody } from "./_lib/sheet.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CONSENT =
  "We'll email you the State of App Push 2026 report and the occasional NotiFlow update. Unsubscribe any time.";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (process.env.STATE_OF_PUSH_ENABLED !== "1") return res.status(404).json({ ok: false });
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false });
  }

  const body = readBody(req);
  if (body.company_site) return res.status(200).json({ ok: true }); // bots fill the hidden field
  const email = String(body.email || "").trim().toLowerCase().slice(0, 254);
  if (!EMAIL_RE.test(email)) return res.status(400).json({ ok: false, error: "invalid_email" });

  const result = await appendRow(
    "signup",
    {
      email,
      consent: CONSENT,
      page: "state-of-push",
      referrer: String(req.headers.referer || "").slice(0, 300),
      country: String(req.headers["x-vercel-ip-country"] || ""),
    },
    5000
  );
  if (!result.stored) {
    // So a sign-up isn't silently lost: it shows in Vercel's runtime logs.
    console.error("state-of-push-signup NOT STORED", JSON.stringify({ email, reason: result.reason || result.status }));
  }
  const url = String(process.env.STATE_OF_PUSH_REPORT_URL || "").trim();
  return res.status(200).json(/^https:\/\//.test(url) ? { ok: true, url } : { ok: true });
}
