// Bulk coverage check (persona run 3, Priya; BULK_COVERAGE): paste up to 25 brands, get one row each.
// API: POST /web/coverage/bulk {names} -> {rows: [{query, status: tracked|thin|archive|not_tracked, name, slug,
// channels: [{channel, label, since_label, thin_history}], archive: [{channel, label, until_label}], similar, line,
// alias_of}]} (api engineer/run3-1229, COVERAGE_BULK_ENABLED). Until that route is live (404), each name goes through
// GET /web/coverage/check, one at a time. Names, channels and months only: no counts, no totals. Pure + fetch.

import { RUN4_WEB } from "../flags.js";
import { EMAIL_WORDS, displayNames, emailBeingAdded, emailStatus } from "./coverage.js";
import { EMAIL_LIVE } from "../flags.js";

export const BULK_MAX = 25;

// One brand per line (commas and semicolons split too), trimmed, duplicates once (case-insensitive), first 25.
export function parseNames(text) {
  const seen = new Set();
  const all = [];
  for (const raw of String(text || "").split(/[\n,;]+/)) {
    const n = raw.replace(/\s+/g, " ").trim().slice(0, 80);
    if (!n || seen.has(n.toLowerCase())) continue;
    seen.add(n.toLowerCase());
    all.push(n);
  }
  return { names: all.slice(0, BULK_MAX), more: all.length > BULK_MAX };
}

const isPush = (c) => /push/.test(String(c?.channel || ""));
const isEmail = (c) => String(c?.channel || "") === "email";

// A bulk row (or a /check answer mapped to one) as the table shows it: Brand, Push, Email, Since, What you get.
export function tableRow(r) {
  const chans = Array.isArray(r?.channels) ? r.channels : [];
  const arch = Array.isArray(r?.archive) ? r.archive : [];
  const cell = (pick) => {
    const c = chans.find(pick);
    if (c) return `Since ${c.since_label}`;
    const a = arch.find(pick);
    return a ? `Archive to ${a.until_label}` : "";
  };
  const since = chans.map((c) => c.since_label).filter(Boolean);
  const base = { query: r?.query || "", brand: r?.name || r?.query || "", slug: r?.slug || "", push: cell(isPush), email: cell(isEmail), alias: r?.alias_of && r.alias_of !== r.query ? `${r.query} -> ${r.alias_of}` : "" };
  // run 4 (Aoife): a brand on the email capture list
  if (!base.email && r?.status !== "not_tracked" && emailBeingAdded({ slug: r?.slug, name: r?.name, channels: chans, email_status: r?.email_status })) base.email = "Being added";
  // run 5 item 8 (EMAIL_LIVE): every tracked brand without email says so in words, never a bare dash
  if (EMAIL_LIVE && !base.email && r?.status && r.status !== "not_tracked")
    base.email = EMAIL_WORDS[emailStatus({ slug: r?.slug, name: r?.name, channels: chans, email_status: r?.email_status })] || EMAIL_WORDS.none;
  // Earliest month: the channels arrive oldest first from the API; keep the first.
  base.since = since[0] || "";
  switch (r?.status) {
    case "tracked":
      return { ...base, status: "tracked", get: "Brand page", line: "" };
    case "thin":
      return { ...base, status: "thin", get: "Thin history: market view", line: r.line || "" };
    case "archive":
      return { ...base, status: "archive", get: "Archive view", line: r.line || "" };
    default: {
      const similar = (r?.similar || []).map((s) => s.name).filter(Boolean);
      // run 4 item 8: "similar brands" only when there are some (a junk entry has none)
      const get = RUN4_WEB && !similar.length ? "Not tracked yet" : "Not tracked yet: similar brands";
      // run 6 item 17: the API names the cohort page members and links that page (one source for both)
      return { ...base, brand: r?.query || "", slug: "", status: "not_tracked", get, line: "", similar, cohort: typeof r?.cohort === "string" && r.cohort.startsWith("/cohort?") ? r.cohort : "" };
    }
  }
}

// A /web/coverage/check answer -> a bulk row (the fallback path).
export function rowFromCheck(query, a) {
  if (a?.found && a.brand) {
    const thin = !!(a.brand.history?.thin_history || a.brand.thin_history);
    return { query, status: thin ? "thin" : "tracked", name: a.brand.name, slug: a.brand.slug, channels: a.brand.channels || [], line: a.brand.history?.line || "", alias_of: a.alias_of || undefined };
  }
  if (Array.isArray(a?.archive) && a.archive.length && a.brand?.name)
    return { query, status: "archive", name: a.brand.name, slug: a.brand.slug, archive: a.archive, line: `In our archive to ${a.archive.map((x) => x.until_label).join(", ")}` };
  return { query, status: "not_tracked", similar: a?.similar || [] };
}

export async function checkBulk(apiUrl, names, fetchImpl = globalThis.fetch) {
  try {
    const r = await fetchImpl(`${apiUrl}/web/coverage/bulk`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ names }) });
    if (r.ok) {
      const body = await r.json();
      if (Array.isArray(body?.rows)) return RUN4_WEB ? displayNames(body.rows) : body.rows;
    } else if (r.status === 429) {
      throw Object.assign(new Error("too_many"), { status: 429 });
    }
  } catch (e) {
    if (e?.status === 429) throw e;
  }
  const rows = [];
  for (const q of names) {
    try {
      const r = await fetchImpl(`${apiUrl}/web/coverage/check?q=${encodeURIComponent(q)}`);
      if (r.status === 429) throw Object.assign(new Error("too_many"), { status: 429 });
      rows.push(rowFromCheck(q, r.ok ? (RUN4_WEB ? displayNames(await r.json()) : await r.json()) : null));
    } catch (e) {
      if (e?.status === 429) throw e;
      rows.push(rowFromCheck(q, null));
    }
  }
  return rows;
}

const csvCell = (v) => {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

// The table as CSV: the five columns only.
export function tableCsv(rows) {
  const head = ["Brand", "Push", "Email", "Since", "What you get"];
  const body = rows.map((t) => [t.brand, t.push, t.email, t.since, [t.get, t.line].filter(Boolean).join(": ")]);
  return [head, ...body].map((r) => r.map(csvCell).join(",")).join("\n") + "\n";
}

// The Agency email with the brand list in the body.
export function agencyMailto(to, rows, subject = "NotiFlow Agency, €249 a month") {
  const list = rows.map((t) => `- ${t.brand}${t.status === "not_tracked" ? " (not tracked yet)" : ""}`).join("\n");
  const body = `Agency name:\n\nThe brands I checked:\n${list}\n\nWe check we cover them and send you a payment link.`;
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
