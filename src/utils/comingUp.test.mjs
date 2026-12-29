// node --test src/utils/comingUp.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import * as flags from "../flags.js";
import {
  BANNED,
  COUNTISH,
  FOOTNOTE,
  NO_BRAND_ITEMS,
  NO_SECTOR_ITEMS,
  QUIET_COMING,
  QUIET_LINE,
  briefSections,
  confidenceText,
  dayLabel,
  mondayOf,
  sectorPayloadOk,
  timeline,
  weekRange,
} from "./comingUp.js";

const ITEMS = [
  { app: "ShopA", moment: "black_friday", date: "2026-11-13", dated: true, conf: "2 of 3", confidence: "did this 2 of 3 years", line: "x" },
  { app: "ShopA", moment: "christmas", date: "2026-11-02", dated: false, conf: "1 of 1", confidence: "did this 1 of 1 years", line: "y" },
  { app: "ShopB", moment: "boxing_day", date: "2026-12-26", dated: true, conf: "1 of 1", line: "z" },
];

test("Coming up (2026-12-28) and the weekly brief (2026-12-29) are on by default", () => {
  assert.equal(flags.COMING_UP, true);
  assert.equal(flags.WEEKLY_BRIEF, true);
  assert.ok(flags.DEFAULT_ON.includes("COMING_UP") && flags.DEFAULT_ON.includes("WEEKLY_BRIEF"));
});

test("dates and weeks", () => {
  assert.equal(mondayOf("2026-11-01"), "2026-10-26"); // a Sunday belongs to the week before
  assert.equal(mondayOf("2026-11-02"), "2026-11-02");
  assert.equal(dayLabel("2026-11-13"), "Fri 13 Nov");
});

test("timeline: 4 weeks from today's week, sale days on their day, themes on their week, outside dropped", () => {
  const cols = timeline(ITEMS, "2026-11-01");
  assert.deepEqual(cols.map((c) => c.start), ["2026-10-26", "2026-11-02", "2026-11-09", "2026-11-16"]);
  assert.equal(cols[1].items[0].chip, "this week"); // theme: never a day
  assert.equal(cols[2].items[0].chip, "Fri 13 Nov"); // sale day: its date
  assert.equal(cols.flatMap((c) => c.items).length, 2); // Boxing Day is past the 4 weeks
});

test("confidence label", () => {
  assert.equal(confidenceText(ITEMS[0]), "Did this 2 of 3 years");
  assert.equal(confidenceText(ITEMS[2]), "Did this 1 of 1 years");
  assert.equal(confidenceText({}), "");
});

test("a sector payload with brand names, ids or counts is refused", () => {
  const ok = { view: "sector", items: [{ moment: "black_friday", when: "Fri 13 Nov", share_band: "most", line: "Last year most brands in this sector named Black Friday." }] };
  assert.equal(sectorPayloadOk(ok), true);
  assert.equal(sectorPayloadOk({ ...ok, items: [{ ...ok.items[0], app: "ShopA" }] }), false);
  assert.equal(sectorPayloadOk({ ...ok, items: [{ line: "12 brands named it" }] }), false);
  assert.equal(sectorPayloadOk({ view: "brands", items: [] }), false);
});

test("brief sections and quiet state", () => {
  assert.equal(briefSections({ lines: [], coming_up: [] }).quiet, true);
  const s = briefSections({ lines: [{ type: "new_offer", line: "a" }], coming_up: [{ line: "b" }] });
  assert.equal(s.lines.length, 1);
  assert.equal(s.coming.length, 1);
  assert.equal(weekRange({ week_start: "2026-12-07", week_end: "2026-12-13" }), "7 Dec to 13 Dec");
});

test("our own copy holds no banned words, counts or promises", () => {
  for (const t of [FOOTNOTE, NO_BRAND_ITEMS, NO_SECTOR_ITEMS, QUIET_LINE, QUIET_COMING]) {
    assert.doesNotMatch(t, BANNED);
    assert.doesNotMatch(t, COUNTISH);
    assert.doesNotMatch(t, /\bwill\b/i);
  }
  for (const f of ["../components/watch/ComingUp.jsx", "../pages/watch/Brief.jsx"]) {
    const src = readFileSync(new URL(f, import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, "");
    const text = src.replace(/className="[^"]*"/g, "");
    assert.doesNotMatch(text, BANNED, f);
    assert.doesNotMatch(text, /click[- ]?rates?|open[- ]?rates?/i, f);
  }
});

test("a running moment (API running: true, date already passed) shows in week 1 as on now", async () => {
  const { timeline } = await import("./comingUp.js");
  const cols = timeline([{ moment: "january_sales", date: "2026-12-26", dated: true, running: true, line: "x" }], "2026-12-29");
  assert.equal(cols[0].items.length, 1);
  assert.equal(cols[0].items[0].chip, "on now");
  const old = timeline([{ moment: "x", date: "2026-12-14", dated: true, line: "x" }], "2026-12-29");
  assert.equal(old.flatMap((c) => c.items).length, 0);
});
