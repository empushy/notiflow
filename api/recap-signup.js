// POST /api/recap-signup  { email, company_site (honeypot), page }
// The optional "Send me the Black Friday recap" form on the free tools (/tools). Stores one row in the "signups"
// tab of the same Google Sheet as the www.empushy.com/recap sign-ups, with page = the tool path ("/tools/decoder").
// Only the email is sent; nothing the visitor typed into a tool.
// Env: RECAP_SHEET_WEBHOOK_URL, RECAP_SHEET_SECRET (see _lib/sheet.js).
import { appendRow, readBody } from "./_lib/sheet.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PAGE_RE = /^\/tools(\/[a-z-]{1,20})?$/;
const CONSENT = "We'll email you the recap and the occasional NotiFlow update. Unsubscribe any time.";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false });
  }

  const body = readBody(req);
  // Bots fill the hidden field; pretend success and store nothing.
  if (body.company_site) return res.status(200).json({ ok: true });
  const email = String(body.email || "").trim().toLowerCase().slice(0, 254);
  if (!EMAIL_RE.test(email)) return res.status(400).json({ ok: false, error: "invalid_email" });
  const page = PAGE_RE.test(String(body.page || "")) ? String(body.page) : "/tools";

  const result = await appendRow(
    "signup",
    {
      email,
      consent: CONSENT,
      page,
      referrer: String(req.headers.referer || "").slice(0, 300),
      country: String(req.headers["x-vercel-ip-country"] || ""),
    },
    5000
  );
  if (!result.stored) {
    // So a sign-up isn't silently lost: it shows in Vercel's runtime logs.
    console.error("recap-signup NOT STORED", JSON.stringify({ email, page, reason: result.reason || result.status }));
  }
  // The visitor gets the sample link either way.
  return res.status(200).json({ ok: true });
}
