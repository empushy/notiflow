#!/usr/bin/env node
// Builds public/samples/notiflow-sample-aggregates.csv, the sample dataset linked from /pricing under Custom
// (persona re-run 2026-12-29, CUSTOM_DATA_KIT). Public API only (no key), signed-out answers:
//   GET /web/explore/overview  each market's weekly index (100 = its usual week), offer and emoji shares
//   GET /web/explore/when      share of pushes by hour of day, all markets (summed over weekdays)
//   GET /web/email/overview    share of emails by time of day, all markets
// Aggregates only: indices and shares. No counts, no app or brand lists, no panel size.
// Brand rows (Kieran decision A, 2026-12-29: brand figures are offered through the API): /sample page brands from
// src/data/samples (no API call): each day against the brand's own average day (index), share of days with a push,
// busiest hour, campaign-type shares and the 5-point tone preview; email brands: day parts, busiest hour, offer
// share and depth band, subject-line traits. Column `brand` is empty on market rows. README.txt documents every
// metric.
//   node scripts/build_sample_csv.mjs                (refresh everything from the public API)
//   node scripts/build_sample_csv.mjs --brands-only  (keep the market rows, rewrite the brand rows)
// Review the output by eye before committing.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { marketName } from "../src/utils/marketList.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const API = (process.env.VITE_NOTIFLOW_API_URL || "https://api.notiflow.empushy.com").replace(/\/+$/, "");
const OUT = path.join(ROOT, "public", "samples", "notiflow-sample-aggregates.csv");

async function get(p) {
  const r = await fetch(`${API}${p}`, { signal: AbortSignal.timeout(120000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} for ${p}`);
  return r.json();
}

const r3 = (v) => (v == null || !Number.isFinite(Number(v)) ? "" : String(Math.round(Number(v) * 1000) / 1000));
const cell = (v) => {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

// Persona run 4 items 20 + Marco: more brands, a lively example first (Woodoku's flat 100% days made a poor example),
// and email brand rows for the email-only samples. Market names are the one market list (api market_keys).
export const BRAND_SAMPLES = [
  ["news", "rte-news"], ["retail", "zara"], ["games", "f1-clash"], ["short-drama", "dramabox"], ["beauty", "lookfantastic"],
  ["experiences", "fever"], ["fitness", "female-workout"], ["retail", "etsy"],
];
export const EMAIL_SAMPLES = [["experiences", "wonderbox"], ["experiences", "smartbox"]];

const readSample = (root, file) => JSON.parse(fs.readFileSync(path.join(root, "src", "data", "samples", `${file}.json`), "utf8"));

export function brandRows(root = ROOT) {
  const out = [];
  for (const [file, slug] of BRAND_SAMPLES) {
    const m = readSample(root, file);
    const b = (m.brands || []).find((x) => x.slug === slug);
    if (!b) continue;
    const market = m.market_label || m.label;
    const row = (metric, period, value, unit) => out.push(["mobile push", market, metric, period, value, unit, b.name]);
    for (const d of b.days || []) {
      if (d.index != null) row("daily_index", d.date, String(d.index), "index, 100 = the brand's own average day");
    }
    if (b.active_day_share != null) row("days_with_a_push", "last 4 weeks", r3(b.active_day_share), "share of days with at least one push");
    if (b.busiest_hour != null) row("busiest_hour", "last 4 weeks", String(b.busiest_hour), "hour of day, Irish time");
    for (const t of b.tabs || []) {
      for (const i of t.items || []) row(`${t.key}_share`, "last 4 weeks", r3(i.share), `share of pushes: ${i.label}${t.at_least ? " (at least)" : ""}`);
    }
    for (const t of b.tone || []) row("tone_points", "last 4 weeks", String(t.points), `tone preview in 5-point steps: ${t.label}`);
  }
  for (const [file, slug] of EMAIL_SAMPLES) {
    const m = readSample(root, file);
    const b = (m.brands || []).find((x) => x.slug === slug);
    const e = b && b.email;
    if (!e) continue;
    const market = m.market_label || m.label;
    const row = (metric, period, value, unit) => out.push(["email", market, metric, period, value, unit, b.name]);
    if (e.busiest_hour != null) row("busiest_hour", "last 4 weeks", String(e.busiest_hour), "hour of day, Irish time");
    for (const d of e.dayparts || []) row("daypart_share", `${d.label}, last 4 weeks`, r3(d.share), "share of the brand's marketing emails");
    if (e.offer_share != null) row("offer_share", "last 4 weeks", r3(e.offer_share), "share of emails naming a % off");
    if (e.offer_depth) row("offer_depth_band", "last 4 weeks", e.offer_depth, "typical % off named, as a band");
    for (const t of e.traits || []) row("subject_trait_share", "last 4 weeks", r3(t.share), `share of subject lines with: ${t.label}`);
  }
  return out;
}

if (process.argv.includes("--brands-only")) {
  const lines = fs.readFileSync(OUT, "utf8").trimEnd().split(/\r?\n/); // a CRLF checkout left "unit\r,brand" (fixed 2026-12-29)
  const head = lines[0].endsWith(",brand") ? lines[0] : `${lines[0]},brand`;
  const had = lines[0].endsWith(",brand");
  const keep = had ? lines.slice(1).filter((l) => l.endsWith(",")) : lines.slice(1).map((l) => `${l},`);
  const body = [head, ...keep, ...brandRows().map((r) => r.map(cell).join(","))];
  fs.writeFileSync(OUT, body.join("\n") + "\n");
  console.log(`wrote ${path.relative(ROOT, OUT)} (brand rows from src/data/samples)`);
  process.exit(0);
}

const rows = [["channel", "market", "metric", "period", "value", "unit", "brand"]];
const ov = await get("/web/explore/overview");
const window = ov?.filters?.applied?.window || "8w";
for (const m of ov.markets || []) {
  if (!m || !m.key || m.key === "web") continue;
  const name = marketName(m.key, m.label);
  for (const w of m.weekly_index || []) {
    if (w.index == null) continue;
    rows.push(["mobile and web push", name, "weekly_index", `week of ${w.week}`, String(w.index), "index, 100 = the market's usual week"]);
  }
  if (m.offer != null) rows.push(["mobile and web push", name, "offer_share", `last ${window}`, r3(m.offer), "share of pushes naming a price, % off or code"]);
  if (m.emoji != null) rows.push(["mobile and web push", name, "emoji_share", `last ${window}`, r3(m.emoji), "share of pushes with an emoji"]);
}

const when = await get("/web/explore/when");
const heat = when?.live?.heat;
if (Array.isArray(heat) && heat.length) {
  const byHour = Array.from({ length: 24 }, (_, h) => heat.reduce((a, day) => a + (Number(day?.[h]) || 0), 0));
  const total = byHour.reduce((a, b) => a + b, 0) || 1;
  byHour.forEach((v, h) =>
    rows.push(["mobile and web push", "All markets", "hour_share", `${String(h).padStart(2, "0")}:00 Irish time, last ${window}`, r3(v / total), "share of pushes sent in this hour"]),
  );
}

const em = await get("/web/email/overview");
for (const d of em.dayparts || []) {
  rows.push(["email", "All markets", "daypart_share", `${d.label}, last ${em?.filters?.applied?.window || window}`, r3(d.share), "share of emails landing in this part of the day"]);
}

for (const r of rows.slice(1)) if (r.length < 7) r.push("");
rows.push(...brandRows());
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, rows.map((r) => r.map(cell).join(",")).join("\n") + "\n");
console.log(`wrote ${path.relative(ROOT, OUT)} (${rows.length - 1} rows)`);
