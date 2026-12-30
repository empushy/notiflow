// node --test src/utils/trendWeeks.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import * as W from "./trendWeeks.js";
import * as flags from "../flags.js";

// Like the real index: newest first, a hole for 20 Jul - 18 Oct 2026 (contract section 5).
const WEEKS = ["2026-12-14", "2026-12-07", "2026-11-30", "2026-11-23", "2026-11-16", "2026-11-09", "2026-11-02",
  "2026-10-26", "2026-10-19", "2026-07-13", "2026-07-06"];

test("flag TRENDING_WEEKS is on by default and passed through the build", () => {
  assert.equal(flags.TRENDING_WEEKS, true);
  assert.ok(flags.DEFAULT_ON.includes("TRENDING_WEEKS"));
  const vite = readFileSync(new URL("../../vite.config.js", import.meta.url), "utf8");
  assert.match(vite, /'VITE_FEATURE_TRENDING_WEEKS'/);
});

test("readWeek keeps only a real Monday", () => {
  assert.equal(W.readWeek("?week=2026-11-23"), "2026-11-23");
  assert.equal(W.readWeek("?week=2026-11-24"), null);           // a Tuesday
  assert.equal(W.readWeek("?week=2026-02-30"), null);
  assert.equal(W.readWeek("?week=nope"), null);
  assert.equal(W.readWeek(""), null);
});

test("weekHref puts ?week= on the Rising and seasonal list and keeps filters", () => {
  assert.equal(W.weekHref("/explore/trending", "new", { window: "week", market: "GB", channel: "all", sector: "all" }, "2026-11-23"),
    "/explore/trending?market=GB&view=trending&week=2026-11-23");
  assert.equal(W.weekHref("/explore/trending", "trending", { window: "week" }, "2026-11-23"),
    "/explore/trending?view=trending&week=2026-11-23");
  assert.equal(W.weekHref("/explore/trending", "new", { window: "week" }, null), "/explore/trending");
});

test("labels and plain date ranges", () => {
  assert.equal(W.weekLabel("2026-11-16", "2026-12-21"), "Week of 16 Nov");
  assert.equal(W.weekLabel("2025-12-29", "2026-12-21"), "Week of 29 Dec 2025");
  assert.equal(W.weekRangeText("2026-11-23"), "23 to 29 Nov 2026");
  assert.equal(W.weekRangeText({ start: "2026-11-30", end: "2026-12-06" }), "30 Nov to 6 Dec 2026");
  assert.equal(W.weekRangeText("2025-12-29"), "29 Dec 2025 to 4 Jan 2026");
  assert.equal(W.weekRangeText(null), "");
});

test("picker options: This week first, locked weeks marked by tier", () => {
  const opts = W.weekOptions({ weeks_available: WEEKS, weeks_open: WEEKS.slice(0, 4), current_week: "2026-12-21" });
  assert.deepEqual(opts[0], { value: "", label: "This week", locked: false });
  assert.equal(opts.length, WEEKS.length + 1);
  assert.deepEqual(opts.slice(1, 6).map((o) => o.locked), [false, false, false, false, true]);
  assert.equal(opts[1].label, "Week of 14 Dec");
  assert.equal(W.weekOptions({}).length, 1);                            // no past weeks: the page hides the picker
  assert.equal(W.lockedLine("public"), W.WEEK_SIGN_UP_LINE);
  assert.equal(W.lockedLine("free"), W.WEEK_UPGRADE_LINE);
});

test("gaps are said honestly, with the known no-data span", () => {
  const gaps = W.weekGaps(WEEKS);
  assert.deepEqual(gaps, [{ from: "2026-07-20", to: "2026-10-18", known: true }]);
  assert.equal(W.gapText(gaps[0]), "No lists for 20 Jul to 18 Oct 2026: we have no data for those weeks.");
  assert.deepEqual(W.weekGaps(["2026-12-14", "2026-11-23"]).map((g) => g.known), [false]);
  assert.equal(W.gapText(W.weekGaps(["2026-12-14", "2026-11-23"])[0]), "No lists for 30 Nov to 13 Dec 2026.");
  assert.equal(W.afterGap("2026-10-19", WEEKS), true);
  assert.equal(W.afterGap("2026-11-09", WEEKS), true);
  assert.equal(W.afterGap("2026-11-16", WEEKS), false);
  assert.match(W.missingWeekText("2026-08-03"), /no data from 20 Jul to 18 Oct 2026/);
  assert.match(W.missingWeekText("2025-03-03"), /no list for the week of 3 Mar 2025/);
});

test("outward copy: no counts, no panel words", () => {
  const text = [W.WEEKS_NOTE, W.PAST_EMPTY_LINE, W.WEEK_SIGN_UP_LINE, W.WEEK_UPGRADE_LINE, W.THIN_LINE].join(" ");
  assert.doesNotMatch(text, /panel|emulator|scrap|Dublin|\b\d+ (apps|brands)\b/i);
});

test("the Trending page wires the picker, the past-week rows and the honest empty line", () => {
  const src = readFileSync(new URL("../pages/explore/ExploreTrending.jsx", import.meta.url), "utf8");
  assert.match(src, /TRENDING_WEEKS && pickerData/);
  assert.match(src, /past \? PAST_EMPTY_LINE : data\.empty_line/);
  assert.match(src, /const linked = !past \|\| t\.has_page/);
  assert.match(src, /weekStatus === 404/);
});
