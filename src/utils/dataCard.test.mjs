import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bannedHits, coverageHasCounts, fmtMonth, spanLine, LABELS } from "./dataCard.js";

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

test("span lines read as months and breaks", () => {
  assert.equal(fmtMonth("2020-10"), "Oct 2020");
  assert.equal(
    spanLine({ from: "2020-10", to: "2026-12-19", breaks: [["2024-11", "2024-12"], ["2026-05", "2026-05"]] }),
    "Oct 2020 to 19 Dec 2026, with breaks in Nov 2024 to Dec 2024, May 2026",
  );
});

test("every label row has plain words and no raw decimals", () => {
  for (const l of fig.labels) {
    assert.ok(l.plain && l.label && l.channel);
    assert.equal(/0\.\d/.test(l.plain), false, l.plain);
  }
});
