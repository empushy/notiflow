// POST /api/weekly-signup  { email, company_site (honeypot) }
// The free plan's "weekly snapshot email" sign-up on the new /pricing page. One row in the "weekly" tab of the same
// Google Sheet as the recap sign-ups (kind "weekly", page "/pricing"). Only the pricing page behind
// VITE_FEATURE_TRACKER_BILLING links here. Nothing is emailed automatically yet.
// Env: RECAP_SHEET_WEBHOOK_URL, RECAP_SHEET_SECRET (see _lib/sheet.js).
import { appendRow, readBody } from "./_lib/sheet.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CONSENT = "We'll email you the free weekly NotiFlow snapshot and the occasional update. Unsubscribe any time.";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false });
  }
  const body = readBody(req);
  if (body.company_site) return res.status(200).json({ ok: true });
  const email = String(body.email || "").trim().toLowerCase().slice(0, 254);
  if (!EMAIL_RE.test(email)) return res.status(400).json({ ok: false, error: "invalid_email" });

  const result = await appendRow(
    "weekly",
    {
      email,
      consent: CONSENT,
      page: "/pricing",
      referrer: String(req.headers.referer || "").slice(0, 300),
      country: String(req.headers["x-vercel-ip-country"] || ""),
    },
    5000
  );
  if (!result.stored) {
    console.error("weekly-signup NOT STORED", JSON.stringify({ email, reason: result.reason || result.status }));
  }
  return res.status(200).json({ ok: true });
}
