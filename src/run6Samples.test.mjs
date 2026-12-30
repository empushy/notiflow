// Run 6 web samples (REQUEST-2026-12-30-persona-run6-fixes items 6, 7, 8, 10, 15, 18, 19, 20; Aoife Irish brief).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

import { RUN6_WEB } from "./flags.js";
import { busiestHourNote, previewUntil, quotable, sampleCoverage, tidyPunct, toneHeading } from "./utils/sampleBrand.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const json = (p) => JSON.parse(read(p));
const META = json("./data/samples/meta.json");
const files = readdirSync(new URL("./data/samples/", import.meta.url)).filter((f) => f.endsWith(".json") && f !== "meta.json");
const brands = files.flatMap((f) => json(`./data/samples/${f}`).brands.map((b) => ({ ...b, file: f })));

test("RUN6_WEB is on by default", () => assert.equal(RUN6_WEB, true));

test("items 6 + 15: a tile never says each of the 28 days when the timeline has gaps, on any sample", () => {
  for (const b of brands.filter((x) => !x.email_only)) {
    const c = sampleCoverage(b, META.to);
    const gaps = (b.days || []).some((d) => d.index == null);
    if (gaps) {
      assert.doesNotMatch(c.tile.label, /each of the \d+ days/, b.name);
      assert.notEqual(c.grade, "good", `${b.name}: gaps cannot grade good`);
      assert.match(c.label, /gaps/);
    }
    if (c.tile.value === "Every day") assert.equal(c.grade === "good" || c.grade === "preview", true, b.name);
    assert.equal(b.coverage_label, c.label, `${b.name}: stored label = the one rule`);
  }
});

test("lookfantastic and The Irish Times read fair with a gap tile", () => {
  for (const name of ["lookfantastic", "The Irish Times"]) {
    const b = brands.find((x) => x.name === name);
    const c = sampleCoverage(b, META.to);
    assert.equal(c.grade, "fair");
    assert.equal(c.tile.value, "Every day with data");
  }
});

test("item 8: DramaBox uses the coverage page's preview rule (December 2026 -> 23 Feb 2027)", () => {
  const b = brands.find((x) => x.name === "DramaBox");
  assert.equal(b.since_label, "December 2026");
  const c = sampleCoverage(b, META.to);
  assert.equal(c.grade, "preview");
  assert.equal(c.preview_until, "2027-02-23");
  assert.match(c.label, /preview until 23 Feb 2027/);
  assert.doesNotMatch(c.label, /good/);
  assert.equal(previewUntil("May 2021", "2026-12-28"), null);
});

test("item 18: no full stop after terminal punctuation in verbatims", () => {
  assert.equal(tidyPunct("Play a game!. Time to train"), "Play a game! Time to train");
  assert.equal(tidyPunct("Ready?. Go"), "Ready? Go");
  assert.equal(tidyPunct("Have we been forgotten? 😔. Even a quick workout!"), "Have we been forgotten? 😔 Even a quick workout!");
  assert.equal(tidyPunct("today! 🙌."), "today! 🙌");
  assert.equal(tidyPunct("Sale now on."), "Sale now on.");
  for (const b of brands) for (const p of b.pushes || []) {
    const t = quotable(p.text);
    if (t) assert.doesNotMatch(t, /[!?…]\.(\s|$)/, t);
  }
});

test("item 19: the fitness sample leads with a brand that pushes every week, tone heading counts the list", () => {
  const f = json("./data/samples/fitness.json").brands[0];
  const weeks = new Set((f.pushes || []).map((p) => Math.floor((Date.parse(`${META.to}T23:59:59Z`) - Date.parse(p.at)) / (7 * 86400000))));
  assert.deepEqual([...weeks].sort(), [0, 1, 2, 3]);
  assert.equal(toneHeading(1), "The leading tone in the brand's pushes, to the nearest 5 points.");
  assert.match(toneHeading(2), /^The two leading tones/);
  assert.match(toneHeading(3), /^The three leading tones/);
  assert.match(read("./pages/sample/SampleBrand.jsx"), /toneHeading\(tone\.length\)/);
});

test("item 20: the busiest single hour is labelled when its day-part is not the biggest", () => {
  const parts = [{ label: "Morning (6-12)", share: 0.35 }, { label: "Afternoon (12-18)", share: 0.35 }, { label: "Evening (18-24)", share: 0.2 }];
  assert.match(busiestHourNote(18, parts), /^18:00 is the single busiest hour; .*morning\.$/);
  assert.equal(busiestHourNote(8, [{ label: "Morning (6-12)", share: 0.6 }]), "");
  assert.match(read("./pages/sample/SampleBrand.jsx"), /single busiest email hour/);
});

test("items 7 + 10: email blocks carry their dates; the all-markets block reads the same public overview", () => {
  const page = read("./pages/sample/SampleBrand.jsx");
  assert.match(page, /\/web\/email\/overview/);
  assert.match(page, /rangeText\(e\)/);
  for (const k of ["retail", "beauty"]) {
    const e = json(`./data/samples/${k}.json`).email_market;
    assert.ok(e.from && e.to, k);
  }
  const s = META.email_market.dayparts.reduce((a, d) => a + Math.round(d.share * 100), 0);
  assert.ok(s >= 99 && s <= 101);
});

test("Aoife: the Irish fashion brief is the job's real week with previews named, no composed lines", () => {
  const b = json("./data/sampleBrief.json").briefs.find((x) => x.key === "irish-fashion");
  assert.deepEqual(b.brands, ["Zara", "ASOS"]);
  assert.deepEqual(b.lines, []);
  assert.ok(b.previews.includes("Brown Thomas"));
  assert.doesNotMatch(JSON.stringify(b), /Dublin|panel|\bapps?\b/i);
});
