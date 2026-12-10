// POST /api/count  { e: "grade" | "decoder" | "preview" | "send_times" | "calendar" | "emoji" | "check" }
// Anonymous use counter for the free tools (/tools): one row in the "clicks" tab of the Google Sheet, link = the
// event name. Only names in EVENTS are accepted. The tool pages never send what the visitor typed, only
// { e: "<tool>" }, at most once per page view. Bots and link previewers are not counted.
// Env: RECAP_SHEET_WEBHOOK_URL, RECAP_SHEET_SECRET (see _lib/sheet.js). Without them it still answers 204.
import { appendRow, readBody } from "./_lib/sheet.js";

const EVENTS = new Set(["grade", "decoder", "preview", "send_times", "calendar", "emoji", "check"]);
const BOT_RE = /bot\b|bot\/|crawl|spider|slurp|facebookexternalhit|embedly|whatsapp\/|skypeuripreview|curl|wget|python-requests|headless/i;

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false });
  }
  const e = String(readBody(req).e || "");
  if (!EVENTS.has(e)) return res.status(400).json({ ok: false });

  if (!BOT_RE.test(String(req.headers["user-agent"] || ""))) {
    await appendRow(
      "click",
      {
        link: e,
        referrer: String(req.headers.referer || "").slice(0, 300),
        country: String(req.headers["x-vercel-ip-country"] || ""),
      },
      2000
    );
  }
  return res.status(204).end();
}
