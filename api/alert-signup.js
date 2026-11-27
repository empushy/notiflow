// POST /api/alert-signup  { email, brands: [names], company_site (honeypot) }
// Prototype "email me when <brand> sends a push" sign-up. Stored the same way as the www.empushy.com/recap
// sign-ups: one row in the "signups" tab of the same Google Sheet, via its Apps Script web app, with
// page = "notiflow/alerts: <brands>". No Apps Script change is needed.
// Env (Vercel project settings for this app, names only): RECAP_SHEET_WEBHOOK_URL, RECAP_SHEET_SECRET,
// PUSH_ALERTS_ENABLED=1 (otherwise this returns 404, matching the VITE_FEATURE_PUSH_ALERTS flag being off).

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const BRAND_RE = /^[\p{L}\p{N} &'.+-]{1,40}$/u;
const CONSENT =
  "We'll email you a daily digest of pushes from the brands you pick, and the occasional NotiFlow update. Unsubscribe any time.";

async function appendRow(kind, fields, timeoutMs) {
  const url = process.env.RECAP_SHEET_WEBHOOK_URL;
  const secret = process.env.RECAP_SHEET_SECRET;
  if (!url || !secret) return { stored: false, reason: "not_configured" };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ secret, kind, ...fields }),
      redirect: "follow",
      signal: controller.signal,
    });
    const text = await res.text();
    return { stored: res.ok && text.includes('"ok":true'), status: res.status };
  } catch (err) {
    return { stored: false, reason: err.name === "AbortError" ? "timeout" : "error" };
  } finally {
    clearTimeout(timer);
  }
}

function readBody(req) {
  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      body = {};
    }
  }
  return body || {};
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (process.env.PUSH_ALERTS_ENABLED !== "1") return res.status(404).json({ ok: false });
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false });
  }

  const body = readBody(req);
  if (body.company_site) return res.status(200).json({ ok: true }); // bots fill the hidden field
  const email = String(body.email || "").trim().toLowerCase().slice(0, 254);
  const brands = [...new Set((Array.isArray(body.brands) ? body.brands : []).map((b) => String(b).trim()))]
    .filter((b) => BRAND_RE.test(b))
    .slice(0, 10);
  if (!EMAIL_RE.test(email) || !brands.length) return res.status(400).json({ ok: false, error: "invalid" });

  const result = await appendRow(
    "signup",
    {
      email,
      consent: CONSENT,
      page: `notiflow/alerts: ${brands.join(", ")}`.slice(0, 300),
      referrer: String(req.headers.referer || "").slice(0, 300),
      country: String(req.headers["x-vercel-ip-country"] || ""),
    },
    5000
  );
  if (!result.stored) {
    console.error("alert-signup NOT STORED", JSON.stringify({ email, brands, reason: result.reason || result.status }));
  }
  return res.status(200).json({ ok: true });
}
