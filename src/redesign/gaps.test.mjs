// Run 7 gaps (GAPS_WEB, LICENCE_V12; Kieran 31 Dec "fix the gaps and issues mentioned"): pure helpers and source checks.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { GAPS_WEB, LICENCE_V12 } from "../flags.js";
import { slugLabel } from "./strongyes.js";
import { YOY_ROUGH_NOTE, yearAgoText, yoyNote } from "./lib.js";
import { ACADEMIC_PLANS, PLAN_ROWS } from "../utils/pricingPlans.js";
import { DATA_LICENCE_TERMS } from "../content/legalTerms.js";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const read = (p) => fs.readFileSync(path.join(DIR, p), "utf8");
const card = JSON.parse(read("../data/dataCard.json"));

test("flags default on", () => {
  assert.equal(GAPS_WEB, true);
  assert.equal(LICENCE_V12, false);   // held until Kieran OKs the licence text
});

test("data card: dated 31 Dec, spans to 30 Dec, validated trigger rows only", () => {
  assert.equal(card.as_of, "2026-12-31");
  for (const s of Object.values(card.archive_spans)) assert.equal(s.to, "2026-12-30");
  const by = Object.fromEntries(card.labels.map((l) => [l.label, l.plain]));
  assert.equal(by["Urgency trigger"], "Right about 92 times in 100; finds about 94 in 100.");
  assert.equal(by["Social proof trigger"], "Right about 85 times in 100; finds about 71 in 100.");
  assert.equal(by["Reward trigger"], "Right about 94 times in 100; finds about 70 in 100, so shares are floors.");
  // never personalised, curiosity, seasonal or tone until validated
  for (const l of card.labels) assert.doesNotMatch(l.label, /personalis|curios|seasonal|tone|teaser/i, l.label);
  assert.doesNotMatch(JSON.stringify(card.labels).replace(/\b100\b/g, ""), /\b\d{3,}\b/); // no counts
});

test("/samples is a page listing the sample files", () => {
  assert.match(read("../routes.jsx"), /\{ path: "\/samples", flag: GAPS_WEB, muted: true, Page: page\(\(\) => import\("\.\/pages\/sample\/SampleFiles"\)\) \}/);
  const p = read("../pages/sample/SampleFiles.jsx");
  for (const k of ["SAMPLE_CSV_PATH", "HISTORY_CSV_PATH", "SAMPLE_README_PATH", "WHITE_LABEL_PDF"]) assert.ok(p.includes(`href: ${k}`), k);
  assert.doesNotMatch(p, /panel|\bapps? tracked\b/i);
  const readme = read("../../public/samples/README.txt");
  assert.match(readme, /market=all is one combined All-markets series/);
  assert.match(readme, /notiflow\.empushy\.com\/samples/);
});

test("44 px targets: ranking row links and calendar checkboxes", () => {
  const rs = read("../components/explore/BrandSections.jsx");
  assert.match(rs, /GAPS_WEB\s+\? "flex min-h-\[44px\] min-w-0 flex-1 items-center/);
  const cal = read("../pages/tools/RetailCalendar.jsx");
  assert.match(cal, /<label htmlFor=\{id\} className="flex-none -my-2\.5 -ml-2\.5 flex h-11 w-11/);
  assert.match(cal, /className="h-6 w-6 rounded/);
});

test("pricing: no subject-line promise, the period on EUR 1,200, no 'Full rankings'", () => {
  const rows = JSON.stringify(PLAN_ROWS);
  assert.doesNotMatch(rows, /Full rankings/);
  assert.doesNotMatch(rows, /offers and subject lines"/);
  assert.match(rows, /subject-line patterns \(length, emoji, questions\)/);
  assert.equal(ACADEMIC_PLANS.find((p) => p.name === "Teaching").line, "Or \u20ac1,200 per department a year.");
  assert.match(read("pages/Pricing.jsx"), /"Department \(\u20ac1,200 a year\)"/);
});

test("licence v1.2 (when switched on): the rankings line matches the Rankings page; in-app white-label briefs", { skip: !LICENCE_V12 }, () => {
  const all = JSON.stringify(DATA_LICENCE_TERMS);
  assert.match(all, /present a NotiFlow ranking as a measure of a brand's total sending, audience or results \(rankings cover the pushes NotiFlow tracks/);
  assert.match(all, /whether we produce them or you make them in the app, may omit the credit/);
  assert.equal(DATA_LICENCE_TERMS.version, "Version 1.2, 31 December 2026");
});

test("brand keys read as names", () => {
  assert.equal(slugLabel("boots"), "Boots");
  assert.equal(slugLabel("the-irish-times"), "The Irish Times");
  assert.equal(slugLabel("Boots"), "Boots");
  assert.equal(slugLabel("H&M Ireland"), "H&M Ireland");
  assert.equal(slugLabel(""), "");
  assert.doesNotMatch(read("pages/Clients.jsx"), /b\.replace\(\/-\/g, " "\)/);
  assert.match(read("pages/Clients.jsx"), /const name = useBrandName\(slug\);/);
  assert.match(read("pages/Dashboard.jsx"), /const shown = useBrandName\(names\[0\] \|\| ""\);/);
  assert.match(read("syui.jsx"), /\/web\/explore\/brands\?key=\$\{encodeURIComponent\(key\)\}/);
});

test("request form promises only what we keep", () => {
  const f = read("../components/coverage/AskToAdd.jsx");
  assert.match(f, /GAPS_WEB \? "We read every request\." : "We review requests every week\."/);
});

test("boards: rename through PATCH /web/redesign/boards/<id>", () => {
  const n = read("pages/Notifications.jsx");
  assert.match(n, /rename: \(id, name\) => call\(`\/\$\{id\}`, "PATCH", \{ name \}\)/);
  assert.match(n, /\{GAPS_WEB \? <BoardRename key=\{b\.id\} boards=\{boards\} b=\{b\} \/> : null\}/);
  assert.match(n, /x\?\.status === 404 \|\| x\?\.status === 405/);
});

test("year on year across collector eras is a rough guide, never like-for-like", () => {
  const across = { sure: "low", data_sure: "high", like_for_like: false, offer: 0.15 };
  assert.equal(yearAgoText(0.34, across, "offer", { basis: true }), "+19 pts vs last year (rough guide)");
  assert.equal(yearAgoText(0.34, across, "offer", { quiet: true }), "");             // flag off: as before (low)
  assert.equal(yearAgoText(0.34, { ...across, data_sure: "low" }, "offer", { basis: true, quiet: true }), "");
  const same = { sure: "high", like_for_like: true, offer: 0.15 };
  assert.equal(yearAgoText(0.34, same, "offer", { basis: true }), "+19 pts vs last year");
  assert.equal(yoyNote(across), YOY_ROUGH_NOTE);
  assert.equal(yoyNote(across, false), "");
  assert.equal(yoyNote(same), "");
  assert.equal(yoyNote(null), "");
  assert.doesNotMatch(YOY_ROUGH_NOTE, /collector|panel/i);
  for (const p of ["pages/Dashboard.jsx", "pages/Industries.jsx"]) assert.match(read(p), /yoyNote\(K\?\.year_ago, GAPS_WEB\)/);
  assert.match(read("pages/BrandProfile.jsx"), /P\.offers\.year_ago_basis\?\.like_for_like === false/);
});
