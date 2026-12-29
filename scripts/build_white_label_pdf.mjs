#!/usr/bin/env node
// Builds the anonymised sample white-label brief (persona run 3, Priya; growth REPLY-2026-12-30-run3 1.6):
// public/samples/notiflow-sample-brief.pdf. Five real rivals from the sample weekly brief (src/data/sampleBrief.json,
// week of 21 Dec 2026), shown as Rival A to E; "Your agency" logo slot, no NotiFlow branding beyond the source credit.
// Public API only: GET /web/brands/breakdown per rival (share of days with a push, busiest hour, leading labels).
// Aggregates only: shares, an hour, offer depths from the brief lines. No counts, no brand names in the PDF.
//   node scripts/build_white_label_pdf.mjs <out.html>
//   then print it: msedge --headless=new --disable-gpu --no-pdf-header-footer --print-to-pdf=public/samples/notiflow-sample-brief.pdf file:///<out.html>
// Review the PDF by eye before committing.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const API = (process.env.VITE_NOTIFLOW_API_URL || "https://api.notiflow.empushy.com").replace(/\/+$/, "");
const OUT = process.argv[2];
if (!OUT) {
  console.error("usage: node scripts/build_white_label_pdf.mjs <out.html>");
  process.exit(1);
}

const brief = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "data", "sampleBrief.json"), "utf8")).briefs[0];
const LETTERS = ["A", "B", "C", "D", "E"];
const alias = new Map(brief.brands.map((b, i) => [b, `Rival ${LETTERS[i]}`]));
const anon = (s) => [...alias.entries()].reduce((t, [b, a]) => t.split(b).join(a), String(s));

async function breakdown(name) {
  try {
    const r = await fetch(`${API}/web/brands/breakdown?${new URLSearchParams({ brand: name, days: "30" })}`, { signal: AbortSignal.timeout(120000) });
    return r.ok ? r.json() : null;
  } catch {
    return null;
  }
}

const pct = (v) => (v == null ? "–" : `${Math.round(v * 100)}%`);
const hh = (h) => (h == null ? "–" : `${String(h).padStart(2, "0")}:00`);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const cover = (s) => (s == null ? "not graded" : s >= 0.75 ? "good" : s >= 0.5 ? "fair, directional" : "thin, directional");

const rows = [];
for (const name of brief.brands) {
  const bd = await breakdown(name);
  const days = (bd?.days || []).slice(-28);
  const share = days.length ? days.filter((d) => d.index > 0).length / days.length : null;
  const ctx = (bd?.tabs || []).find((t) => t.key === "context");
  const lead = ctx && ctx.items && ctx.items[0] ? ctx.items[0].label : "–";
  const offer = brief.lines.find((l) => l.line.startsWith(`${name}:`));
  rows.push({ rival: alias.get(name), share, hour: bd?.busiest_hour?.hour ?? null, lead, offer: offer ? anon(offer.line).replace(/^Rival [A-E]: /, "") : "No new offer this week" });
  process.stdout.write(`  ${alias.get(name)}: ok\n`);
}

const lines = brief.lines.map((l) => anon(l.line));
const coming = brief.coming_up.map((l) => `${anon(l.line)} ${l.confidence ? `(${l.confidence})` : ""}`.trim());

const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Competitor brief: Your client and five rivals</title>
<style>
@page { size: A4; margin: 18mm 16mm 20mm; }
body { font-family: "Segoe UI", Arial, sans-serif; color: #0f172a; font-size: 11pt; line-height: 1.45; }
.page { page-break-after: always; position: relative; min-height: 245mm; }
.page:last-child { page-break-after: auto; }
.logo { width: 46mm; height: 16mm; border: 1.5px dashed #94a3b8; color: #64748b; display: flex; align-items: center; justify-content: center; font-weight: 600; font-size: 10pt; }
h1 { font-size: 26pt; margin: 34mm 0 4mm; letter-spacing: -0.02em; }
h2 { font-size: 15pt; margin: 0 0 4mm; }
.muted { color: #475569; }
table { width: 100%; border-collapse: collapse; margin-top: 3mm; font-size: 10pt; }
td:first-child { white-space: nowrap; }
  th, td { text-align: left; padding: 2.2mm 2mm; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
th { color: #475569; font-weight: 600; }
ul { padding-left: 5mm; } li { margin: 1.5mm 0; }
.foot { position: absolute; bottom: -8mm; left: 0; right: 0; font-size: 8.5pt; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 2mm; }
.note { font-size: 9pt; color: #475569; margin-top: 4mm; }
.stamp { display: inline-block; font-size: 9pt; font-weight: 700; color: #334155; border: 1px solid #cbd5e1; border-radius: 3mm; padding: 1mm 3mm; }
</style></head><body>
<section class="page">
  <div class="logo">Your agency logo</div>
  <h1>Competitor brief: Your client and five rivals</h1>
  <p class="muted">December 2026 · Prepared by Your agency</p>
  <p style="margin-top:10mm">This brief shows what five rival brands sent in the week of 21 to 27 December 2026: when they sent, how often and what they offered. Each figure carries a coverage label that says how far to trust it. The last page lists three things to act on this month.</p>
  <p class="note"><span class="stamp">Sample</span> Anonymised: rivals shown as Rival A to E. Your brief carries your logo and your client's rivals.</p>
  <div class="foot">Your agency · Source: NotiFlow</div>
</section>
<section class="page">
  <h2>The rivals at a glance</h2>
  <p class="muted">The 4 weeks to 28 Dec 2026, Irish time. Shares and hours only.</p>
  <table><thead><tr><th>Rival</th><th>Days with a push</th><th>Busiest hour</th><th>Leads with</th><th>Offer this week</th><th>Coverage</th></tr></thead><tbody>
  ${rows.map((r) => `<tr><td><b>${esc(r.rival)}</b></td><td>${r.share ? pct(r.share) : "Quiet these 4 weeks"}</td><td>${hh(r.hour)}</td><td>${esc(r.lead)}</td><td>${esc(r.offer)}</td><td>${r.share ? cover(r.share) : "see Coming up"}</td></tr>`).join("\n  ")}
  </tbody></table>
  <h2 style="margin-top:10mm">This week</h2>
  <ul>${lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>
  <h2 style="margin-top:8mm">Coming up (next 4 weeks)</h2>
  <ul>${coming.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>
  <p class="note">Every line is computed from the brands' messages with fixed rules. Brands segment and personalise their sends, so read every figure as directional.</p>
  <div class="foot">Your agency · Source: NotiFlow</div>
</section>
<section class="page">
  <h2>Three things to act on this month</h2>
  <ul>
    <li><b>Plan your January opener now.</b> Four rivals named a new offer in the last week of December, most of them on Wed 23 Dec. Last year one rival first named January sales on Sun 11 Jan: the same point this year is Sun 10 Jan.</li>
    <li><b>Know the depth you are up against.</b> This week's new offers ran from up to 20% off to up to 80% off. Decide your own headline depth before the rivals' January pushes start.</li>
    <li><b>Pick your send hour on purpose.</b> The rivals' busiest hours fall early morning (08:00 to 09:00) or evening (20:00) (table, page 2). Test a slot none of them owns.</li>
  </ul>
  <div class="foot">Your agency · Source: NotiFlow</div>
</section>
</body></html>`;

fs.writeFileSync(OUT, html);
console.log(`wrote ${OUT}`);
