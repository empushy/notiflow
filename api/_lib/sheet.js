// Appends a row to the sign-ups Google Sheet through its Apps Script web app (the same Sheet and script as the
// www.empushy.com recap sign-ups; kinds "signup" -> tab signups, "click" -> tab clicks). Folders starting with "_"
// are not deployed as functions.
// Env (Vercel project settings for this app, names only):
//   RECAP_SHEET_WEBHOOK_URL  the Apps Script web app URL (.../exec)
//   RECAP_SHEET_SECRET       shared secret, must match SECRET in the Apps Script's Script Properties
// If either is missing, nothing is stored and this returns { stored: false, reason: "not_configured" }.

export async function appendRow(kind, fields, timeoutMs = 4000) {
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

export function readBody(req) {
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
