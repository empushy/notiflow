// Weekly tracker digest: subject + plain text + HTML email for one user's picked brands, from the tracker data
// (GET /web/tracker/data; never a public file).
// Pure (no React, no Vite env), so the browser preview (/tracker/digest) and the Node CLI
// (scripts/tracker_digest/preview.mjs) produce the same email. Nothing here sends anything.
//
// Each brand is described against its own previous week, never against the other brands (no rankings).
import { STANDARD_LINE } from "./siteNumbers.js";

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const sum = (a) => a.reduce((x, y) => x + y, 0);
const hh = (h) => `${String(h).padStart(2, "0")}:00`;
const day = (iso) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// Biggest % off named in 30 days (max_pct_off; older data only has the 3 most used).
export function maxPctOff(o = {}) {
  if (o.max_pct_off != null) return o.max_pct_off;
  return (o.top_pct_off || []).length ? Math.max(...o.top_pct_off.map((x) => x.pct)) : null;
}

export function brandWeek(page) {
  const n = page.per_day.length;
  const week = page.per_day.slice(n - 7);
  const prev = page.per_day.slice(Math.max(0, n - 14), n - 7);
  const from = page.days[n - 7];
  const to = page.days[n - 1];
  const hours = (page.hours || [])
    .map((v, h) => ({ h, v }))
    .filter((x) => x.v > 0)
    .sort((a, b) => b.v - a.v)
    .slice(0, 2)
    .map((x) => x.h);
  const latest = (page.recent || []).filter((q) => !q.at || q.at.slice(0, 10) >= from).slice(0, 3);
  const o = page.offers || {};
  const topPct = maxPctOff(o);
  return {
    name: page.name,
    slug: page.slug,
    from,
    to,
    pushes: sum(week),
    prev: sum(prev),
    activeDays: week.filter((v) => v > 0).length,
    hours,
    offers30: { pct: o.with_pct_off || 0, freeDelivery: o.free_delivery || 0, code: o.promo_code || 0, topPct },
    latest,
  };
}

function changeText(b) {
  if (!b.prev && !b.pushes) return "no pushes this week or last";
  if (!b.prev) return "none the week before";
  const d = b.pushes - b.prev;
  if (d === 0) return "the same as the week before";
  return `${Math.abs(d)} ${d > 0 ? "more" : "fewer"} than the week before (${b.prev})`;
}

function offersText(b) {
  const o = b.offers30;
  const parts = [];
  if (o.pct) parts.push(`${plural(o.pct, "push", "pushes")} named a % off${o.topPct ? ` (up to ${o.topPct}%)` : ""}`);
  if (o.freeDelivery) parts.push(`${o.freeDelivery} mentioned free delivery or returns`);
  if (o.code) parts.push(`${o.code} carried a promo code`);
  return parts.length ? `Last 30 days: ${parts.join(", ")}.` : "Last 30 days: no % off, free delivery or promo codes named.";
}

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
      `${plural(b.pushes, "push", "pushes")} on ${plural(b.activeDays, "day")}, ${changeText(b)}.`,
      b.hours.length ? `Usually sends around ${b.hours.map(hh).join(" and ")} (Irish time, last 30 days).` : "",
      offersText(b),
      ...(b.latest.length
        ? ["Latest pushes, word for word:", ...b.latest.map((q) => `  ${q.when}: ${[q.title, q.body].filter(Boolean).join(" / ")}`)]
        : ["No quotable pushes this week."]),
    ]
      .filter(Boolean)
      .join("\n")
  );
  const footer = [STANDARD_LINE, snap.caveat, `Data to ${snap.data_to}.`, `Change your brands: ${appUrl}`];
  const text = [subject, "", ...textBlocks.flatMap((t) => [t, ""]), ...footer].join("\n");

  const pink = "#db2777";
  const brandHtml = brands
    .map(
      (b) => `
  <tr><td style="padding:20px 24px;border-top:1px solid #e2e8f0">
    <p style="margin:0 0 4px;font-size:18px;font-weight:700;color:#0f172a">${esc(b.name)}</p>
    <p style="margin:0 0 8px;font-size:14px;color:#334155"><strong>${plural(b.pushes, "push", "pushes")}</strong> on ${plural(b.activeDays, "day")}, ${esc(changeText(b))}.</p>
    ${b.hours.length ? `<p style="margin:0 0 8px;font-size:14px;color:#334155">Usually sends around ${b.hours.map(hh).join(" and ")} (Irish time, last 30 days).</p>` : ""}
    <p style="margin:0 0 12px;font-size:14px;color:#334155">${esc(offersText(b))}</p>
    ${
      b.latest.length
        ? b.latest
            .map(
              (q) => `<div style="margin:0 0 8px;padding:10px 12px;border:1px solid #e2e8f0;border-radius:10px;background:#ffffff">
      <p style="margin:0 0 2px;font-size:12px;color:#64748b">${esc(q.when)} (Irish time)</p>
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
    <p style="margin:0">Data to ${esc(snap.data_to)}. Pushes picked for an individual shopper are counted but never quoted.</p>
  </td></tr>
</table></td></tr></table>
</body></html>`;

  return { subject, text, html, brands: brands.map((b) => b.slug) };
}
