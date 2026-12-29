#!/usr/bin/env node
// Builds public/samples/notiflow-sample-aggregates.csv, the sample dataset linked from /pricing under Custom
// (persona re-run 2026-12-29, CUSTOM_DATA_KIT). Public API only (no key), signed-out answers:
//   GET /web/explore/overview  each market's weekly index (100 = its usual week), offer and emoji shares
//   GET /web/explore/when      share of pushes by hour of day, all markets (summed over weekdays)
//   GET /web/email/overview    share of emails by time of day, all markets
// Aggregates only: indices and shares. No counts, no app or brand lists, no panel size.
//   node scripts/build_sample_csv.mjs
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

const rows = [["channel", "market", "metric", "period", "value", "unit"]];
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

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, rows.map((r) => r.map(cell).join(",")).join("\n") + "\n");
console.log(`wrote ${path.relative(ROOT, OUT)} (${rows.length - 1} rows)`);
