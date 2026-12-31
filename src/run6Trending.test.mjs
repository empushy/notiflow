// Persona run 6 (REQUEST-2026-12-30-persona-run6-fixes items 3, 4, 21, Claire; RUN6_WEB): Trending and Mentions.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { RUN6_WEB } from "./flags.js";
import { novelFallback, optionText, risingEmptyText, FALLBACK_TOP } from "./utils/trending.js";
import { weekOptions, PAST_YEAR_WEEKS } from "./utils/trendWeeks.js";
import { TREND_GUIDE_ITEMS } from "./content/guide.js";

const src = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const WEEKS = ["2026-12-14", "2026-12-07", "2026-11-30", "2026-11-23", "2026-11-16", "2026-06-29", "2026-04-13"];

test("RUN6_WEB is on by default", () => assert.equal(RUN6_WEB, true));

test("week picker: the latest week is named and every week of the year is listed (item 3)", () => {
  const opts = weekOptions({ weeks_available: WEEKS, weeks_open: WEEKS.slice(0, 4), current_week: "2026-12-21" }, { run6: true });
  assert.equal(opts[0].value, "");
  assert.equal(opts[0].label, "Week of 21 Dec (latest)");
  assert.equal(opts[1].label, "Week of 14 Dec");                       // no jump: 21 Dec, then 14 Dec
  assert.equal(opts.length, 1 + PAST_YEAR_WEEKS);                     // 52 weeks in all
  const nd = opts.filter((o) => o.noData);
  assert.ok(nd.length > 0 && nd.every((o) => /\(no data\)$/.test(o.label) && !o.locked));
  assert.ok(opts.find((o) => o.value === "2026-11-09").noData);
  assert.equal(opts.find((o) => o.value === "2026-11-16").locked, true);
  for (let i = 2; i < opts.length; i += 1) {
    const gap = (Date.parse(opts[i - 1].value) - Date.parse(opts[i].value)) / 86400000;
    assert.equal(gap, 7);                                              // continuous Mondays
  }
  // off: run 5 behaviour
  const old = weekOptions({ weeks_available: WEEKS, weeks_open: [], current_week: "2026-12-21" });
  assert.equal(old[0].label, "This week");
  assert.equal(old.length, 1 + WEEKS.length);
});

test("signed out fallback shows this week's top five, not three (item 3)", () => {
  const items = ["seasonal", "seasonal", "seasonal", "rising", "seasonal", "rising"].map((s, i) => ({ term_id: `t${i}`, status: s }));
  const fb = novelFallback({ status: "new" }, { items: [] }, { items }, { run6: true });
  assert.equal(fb.rows.length, FALLBACK_TOP);
  assert.match(fb.line, /top terms/);
  assert.equal(novelFallback({ status: "new" }, { items: [] }, { items }).rows.length, 2);   // run 5: rising only, 3 max
});

test("guide promise matches the teaser (item 3) and Mentions names events (item 21)", () => {
  const tr = TREND_GUIDE_ITEMS.find((x) => x.id === "explore-trending");
  assert.match(tr.plan, /top five/);
  const mn = TREND_GUIDE_ITEMS.find((x) => x.id === "explore-mentions");
  assert.match(mn.what, /events/);
});

test("Rising empty line never contradicts rows tagged Rising (item 4)", () => {
  assert.equal(risingEmptyText([{ status: "rising" }]), "The rising names are marked in Most named above.");
  assert.equal(risingEmptyText([{ status: "steady" }, { status: "fading" }]), "Nothing is rising this week.");
  assert.doesNotMatch(src("./pages/explore/ExploreTrending.jsx"), /RUN6_WEB \? "Nothing else rising/);
});

test("countries and markets of the one list without enough data read not enough yet (items 3, 5, Claire)", () => {
  assert.equal(optionText("France", true, true), "France (not enough yet)");
  assert.equal(optionText("France", false, true), "France");
  assert.equal(optionText("Finance", true, false), "Finance (coming soon)");
  const page = src("./pages/explore/ExploreTrending.jsx");
  assert.match(page, /m\.available === false/);
  assert.match(page, /disabled=\{o\.noData \|\| undefined\}/);
  assert.doesNotMatch(optionText("Belgium", true, true), /\d/);
});
