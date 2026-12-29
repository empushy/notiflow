// Weekly tracker digest: subject + plain text + HTML email for one user's picked brands, from the tracker data
// (GET /web/tracker/data; never a public file).
// Pure (no React, no Vite env), so the browser preview (/tracker/digest) and the Node CLI
// (scripts/tracker_digest/preview.mjs) produce the same email. Nothing here sends anything.
//
// Each brand is described as a change against its own previous week (+50% vs the week before) and as shares of its own
// pushes; never push counts (outward rule, 2026-12-29). Times are UTC.
import { STANDARD_LINE } from "./siteNumbers.js";
import { signedPct } from "./pace.js";

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const sum = (a) => a.reduce((x, y) => x + y, 0);
const hh = (h) => `${String(h).padStart(2, "0")}:00`;
const day = (iso) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const pctOf = (part, whole) => (whole > 0 ? Math.round((100 * part) / whole) : 0);

// The tracker document keeps the collector's wall clock (local civil time). Outward copy is UTC (2026-12-29):
// the EU summer-time rule (last Sunday of March 01:00 UTC to last Sunday of October 01:00 UTC) gives the offset.
function lastSundayUtc(year, month) {
  const d = new Date(Date.UTC(year, month + 1, 0, 1));
  d.setUTCDate(d.getUTCDate() - d.getUTCDay());
  return d.getTime();
}
export function localOffsetHours(isoLocal) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(String(isoLocal || ""));
  if (!m) return 0;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 12), +(m[5] || 0)) - 3600000;
  return t >= lastSundayUtc(+m[1], 2) && t < lastSundayUtc(+m[1], 9) ? 1 : 0;
}
// "2026-12-28T09:05" (collector clock) -> "Mon 28 Dec 09:05 UTC"
export function utcWhen(isoLocal) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(isoLocal || ""));
  if (!m) return "";
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) - localOffsetHours(isoLocal) * 3600000);
  const wd = d.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
  const dm = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" });
  return `${wd} ${dm} ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")} UTC`;
}
// "2026-12-28 05:59 <zone word>" -> "2026-12-28 05:59 UTC" (the zone word never reaches the email)
export function utcDataTo(s) {
  if (/\bUTC\s*$/.test(String(s || ""))) return String(s).trim();   // already UTC (push snapshot schema 4)
  const m = /^(\d{4}-\d{2}-\d{2}) (\d{2}):(\d{2})/.exec(String(s || ""));
  if (!m) return String(s || "").replace(/\s+[A-Za-z/_]+$/, "");
  const d = new Date(`${m[1]}T${m[2]}:${m[3]}:00Z`).getTime() - localOffsetHours(`${m[1]}T${m[2]}:${m[3]}`) * 3600000;
  return `${new Date(d).toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

// Biggest % off named in 30 days (max_pct_off; older data only has the 3 most used).
export function maxPctOff(o = {}) {
  if (o.max_pct_off != null) return o.max_pct_off;
  return (o.top_pct_off || []).length ? Math.max(...o.top_pct_off.map((x) => x.pct)) : null;
}

// One brand's week, described only as an index against its own previous week and as shares of its own pushes
// (outward rule: no push counts).
export function brandWeek(page) {
  const n = page.per_day.length;
  const week = page.per_day.slice(n - 7);
  const prev = page.per_day.slice(Math.max(0, n - 14), n - 7);
  const from = page.days[n - 7];
  const to = page.days[n - 1];
  const shift = localOffsetHours(to);
  const hours = (page.hours || [])
    .map((v, h) => ({ h, v }))
    .filter((x) => x.v > 0)
    .sort((a, b) => b.v - a.v)
    .slice(0, 2)
    .map((x) => (x.h - shift + 24) % 24);
  const latest = (page.recent || []).filter((q) => !q.at || q.at.slice(0, 10) >= from).slice(0, 3);
  const o = page.offers || {};
  const total30 = sum(page.per_day.slice(Math.max(0, n - 30)));
  const w = sum(week);
  const p = sum(prev);
  return {
    name: page.name,
    slug: page.slug,
    from,
    to,
    sent: w > 0,
    sentBefore: p > 0,
    index: p > 0 ? Math.round((100 * w) / p) : null,
    activeDays: week.filter((v) => v > 0).length,
    hours,
    offers30: {
      pct: pctOf(o.with_pct_off || 0, total30),
      freeDelivery: pctOf(o.free_delivery || 0, total30),
      code: pctOf(o.promo_code || 0, total30),
      topPct: maxPctOff(o),
    },
    latest,
  };
}

function changeText(b) {
  if (!b.sentBefore && !b.sent) return "no pushes this week or the week before";
  if (!b.sentBefore) return "sending again after a quiet week";
  if (!b.sent) return "no pushes this week";
  const d = Math.round(b.index - 100);
  if (Math.abs(d) <= 3) return "about the same pace as the week before";
  return b.index >= 200 ? `${(b.index / 100).toFixed(1)}x its pace the week before` : `${signedPct(d)} vs the week before`;
}

function offersText(b) {
  const o = b.offers30;
  const parts = [];
  if (o.pct) parts.push(`${o.pct}% of its pushes named a % off${o.topPct ? ` (up to ${o.topPct}%)` : ""}`);
  if (o.freeDelivery) parts.push(`${o.freeDelivery}% mentioned free delivery or returns`);
  if (o.code) parts.push(`${o.code}% carried a promo code`);
  return parts.length ? `Last 30 days: ${parts.join(", ")}.` : "Last 30 days: no % off, free delivery or promo codes named.";
}

const activeText = (b) => `Active on ${b.activeDays} of 7 days, ${changeText(b)}.`;
const quoteWhen = (q) => utcWhen(q.at) || q.when;

/**
 * Turn a tracker data document ({rule, max_brands, brands: {slug: page}}, the private document the API reads)
 * into the shape GET /web/tracker/data returns: brand list (name, slug, category; A to Z) + pages for the picks only.
 * The API does this server-side; this copy serves the dev-only preview and the digest CLI.
 */
export function trackerView(doc, picks = []) {
  const pages = doc?.brands || {};
  const brands = Object.values(pages)
    .map((p) => ({ slug: p.slug, name: p.name, category: p.category }))
    .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
  const max = doc?.max_brands || 4;
  const mine = (picks || []).filter((s) => pages[s]).slice(0, max);
  return {
    access: true,
    generated_utc: doc?.generated_utc,
    data_to: doc?.data_to,
    caveat: doc?.caveat,
    demo: !!doc?.demo,
    tracker: { brands, categories: [...new Set(brands.map((b) => b.category).filter(Boolean))].sort(), rule: doc?.rule, max_brands: max },
    brand_pages: Object.fromEntries(mine.map((s) => [s, pages[s]])),
  };
}

/**
 * @param data   tracker data as served by GET /web/tracker/data (brand_pages holds only the user's picks)
 * @param slugs  the user's picked brand slugs (max 4); slugs without data are skipped
 * @param opts   { appUrl } link back to the tracker
 * @returns { subject, text, html, brands } or null when none of the picks has data
 */
export function buildDigest(data, slugs, { appUrl = "https://notiflow.empushy.com/tracker" } = {}) {
  const snap = data;
  const pages = data?.brand_pages || {};
  const brands = (slugs || []).filter((s) => pages[s]).slice(0, 4).map((s) => brandWeek(pages[s]));
  if (!brands.length) return null;

  const { from, to } = brands[0];
  const subject = `Your competitors' pushes, ${day(from)} to ${day(to)}: ${brands.map((b) => b.name).join(", ")}`;

  const textBlocks = brands.map((b) =>
    [
      `${b.name}`,
      activeText(b),
      b.hours.length ? `Usually sends around ${b.hours.map(hh).join(" and ")} UTC (last 30 days).` : "",
      offersText(b),
      ...(b.latest.length
        ? ["Latest pushes, word for word:", ...b.latest.map((q) => `  ${quoteWhen(q)}: ${[q.title, q.body].filter(Boolean).join(" / ")}`)]
        : ["No quotable pushes this week."]),
    ]
      .filter(Boolean)
      .join("\n")
  );
  const footer = [STANDARD_LINE, snap.caveat, `Data to ${utcDataTo(snap.data_to)}.`, `Change your brands: ${appUrl}`];
  const text = [subject, "", ...textBlocks.flatMap((t) => [t, ""]), ...footer].join("\n");

  const pink = "#db2777";
  const brandHtml = brands
    .map(
      (b) => `
  <tr><td style="padding:20px 24px;border-top:1px solid #e2e8f0">
    <p style="margin:0 0 4px;font-size:18px;font-weight:700;color:#0f172a">${esc(b.name)}</p>
    <p style="margin:0 0 8px;font-size:14px;color:#334155">${esc(activeText(b))}</p>
    ${b.hours.length ? `<p style="margin:0 0 8px;font-size:14px;color:#334155">Usually sends around ${b.hours.map(hh).join(" and ")} UTC (last 30 days).</p>` : ""}
    <p style="margin:0 0 12px;font-size:14px;color:#334155">${esc(offersText(b))}</p>
    ${
      b.latest.length
        ? b.latest
            .map(
              (q) => `<div style="margin:0 0 8px;padding:10px 12px;border:1px solid #e2e8f0;border-radius:10px;background:#ffffff">
      <p style="margin:0 0 2px;font-size:12px;color:#64748b">${esc(quoteWhen(q))}</p>
      ${q.title ? `<p style="margin:0;font-size:14px;font-weight:600;color:#0f172a">${esc(q.title)}</p>` : ""}
      ${q.body ? `<p style="margin:0;font-size:14px;color:#334155">${esc(q.body)}</p>` : ""}
    </div>`
            )
            .join("\n    ")
        : `<p style="margin:0;font-size:14px;color:#64748b">No quotable pushes this week.</p>`
    }
  </td></tr>`
    )
    .join("");

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden">
  <tr><td style="padding:24px">
    <p style="margin:0 0 4px;font-size:13px;font-weight:600;color:${pink}">NotiFlow competitor tracker</p>
    <h1 style="margin:0;font-size:22px;line-height:1.3;color:#0f172a">Your competitors' pushes, ${esc(day(from))} to ${esc(day(to))}</h1>
  </td></tr>${brandHtml}
  <tr><td style="padding:20px 24px;border-top:1px solid #e2e8f0">
    <a href="${esc(appUrl)}" style="display:inline-block;padding:10px 16px;border-radius:10px;background:${pink};color:#ffffff;font-weight:600;font-size:14px;text-decoration:none">Open your tracker</a>
  </td></tr>
  <tr><td style="padding:16px 24px;background:#f8fafc;font-size:12px;line-height:1.5;color:#64748b">
    <p style="margin:0 0 4px">${esc(STANDARD_LINE)}</p>
    <p style="margin:0 0 4px">${esc(snap.caveat)}</p>
    <p style="margin:0">Data to ${esc(utcDataTo(snap.data_to))}. Pushes picked for an individual shopper are counted but never quoted.</p>
  </td></tr>
</table></td></tr></table>
</body></html>`;

  return { subject, text, html, brands: brands.map((b) => b.slug) };
}
