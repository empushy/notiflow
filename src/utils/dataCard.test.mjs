import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bannedHits, coverageHasCounts, europeSummary, fmtMonth, spanLine, LABELS, MAIN_MARKETS } from "./dataCard.js";

const fig = JSON.parse(readFileSync(new URL("../data/dataCard.json", import.meta.url), "utf8"));
const page = readFileSync(new URL("../pages/DataCard.jsx", import.meta.url), "utf8");

test("figures carry no counts in coverage or spans", () => {
  assert.equal(coverageHasCounts(fig), false);
  assert.equal(coverageHasCounts({ coverage: { rows: [{ n: 12 }] }, archive_spans: {} }), true);
});

test("coverage cells use only strong / partial / thin", () => {
  for (const r of fig.coverage.rows) for (const c of Object.values(r.cells)) assert.ok(LABELS[c.label], c.label);
});

test("no capture or panel words in figures or page copy", () => {
  assert.deepEqual(bannedHits(JSON.stringify(fig)), []);
  // the page source lists rules in comments; check only the rendered strings (JSX text and string literals)
  const rendered = page.replace(/\/\/.*$/gm, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
  assert.deepEqual(bannedHits(rendered), []);
  assert.deepEqual(bannedHits("our panel of apps"), ["panel"]);
});

test("no 'N apps' or 'N brands' phrasing anywhere", () => {
  const all = JSON.stringify(fig) + page;
  assert.equal(/\b\d+\s+(apps|brands|senders|pushes)\b/i.test(all), false);
});

test("span lines read as a span plus a plain gaps note, no break list", () => {
  assert.equal(fmtMonth("2020-10"), "Oct 2020");
  assert.equal(spanLine({ from: "2020-10", to: "2026-12-19", gaps: true }), "Oct 2020 to 19 Dec 2026, with some gaps");
  assert.equal(spanLine({ from: "2026-12", to: "2026-12-19", gaps: false }), "Dec 2026 to 19 Dec 2026");
  for (const s of Object.values(fig.archive_spans)) assert.equal(s.breaks, undefined);
});

test("mobile push starts in 2020, matching 'since 2020' elsewhere", () => {
  assert.ok(fig.archive_spans["mobile push"].from.startsWith("2020"));
});

test("every covered row shows in the visible columns (games is not hidden off-screen)", () => {
  for (const r of fig.coverage.rows) {
    const visible = MAIN_MARKETS.some((m) => r.cells[m]) || europeSummary(r, fig.coverage.markets);
    assert.ok(visible, r.sector);
  }
  const games = fig.coverage.rows.find((r) => r.sector === "Games");
  assert.equal(games.cells["Global apps (English)"].label, "strong");
});

test("europe summary takes the most common label, ties to the lower one", () => {
  const ms = ["Ireland", "Germany", "France", "Spain"];
  const row = { cells: { Germany: { label: "partial", channels: ["email"] }, France: { label: "thin", channels: ["email"] } } };
  assert.equal(europeSummary(row, ms).label, "thin");
  assert.equal(europeSummary({ cells: {} }, ms), null);
});

test("every label row has plain words and no raw decimals", () => {
  for (const l of fig.labels) {
    assert.ok(l.plain && l.label && l.channel);
    assert.equal(/0\.\d/.test(l.plain), false, l.plain);
  }
});
