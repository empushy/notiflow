import test from "node:test";
import assert from "node:assert/strict";

import { headline, homeMarkets, indexWords, latestWeeks, pickWindow, weekSummary } from "./marketWeek.js";

const META = {
  default_window: "8w",
  windows: {
    "2w": { markets: [{ key: "retail", label: "Shopping & beauty" }] },
    "4w": { markets: [{ key: "retail", label: "Shopping & beauty" }, { key: "games", label: "Games" }] },
    "8w": { markets: [{ key: "games", label: "Games" }, { key: "retail", label: "Shopping & beauty" }, { key: "news", label: "News & weather" }] },
  },
};

test("markets and windows", () => {
  assert.deepEqual(homeMarkets(META).map((m) => m.key), ["games", "retail", "news"]);
  assert.equal(pickWindow(META, "retail"), "2w");
  assert.equal(pickWindow(META, "games"), "4w");
  assert.equal(pickWindow(META, "news"), "8w");
  assert.equal(pickWindow(META, "nope"), "8w");
});

test("index words and withheld weeks skipped", () => {
  assert.equal(indexWords(85), "15% below its usual week");
  assert.equal(indexWords(132), "32% above its usual week");
  assert.equal(indexWords(102), "about its usual week");
  const { last, prev } = latestWeeks([{ week: "2026-11-16", index: 111 }, { week: "2026-11-23", index: 132 }, { week: "2026-11-30", withheld: "x" }]);
  assert.equal(last.index, 132);
  assert.equal(prev.index, 111);
});

test("summary: shares and indices only, a finding for the market, peak hour", () => {
  const overview = {
    window: "2w",
    tiles: { offer: { value: 0.06 }, emoji: { value: 0.41 } },
    findings: [{ market: "books", text: "Other." }, { market: "retail", text: "Offers doubled." }],
    markets: [{ key: "retail", label: "Shopping & beauty", offer: 0.22, emoji: 0.52, weekly_index: [{ week: "2026-11-23", index: 132 }, { week: "2026-11-30", index: 85 }] }],
  };
  const when = { live: { peak_hour_holds: true, peak_hour: 19, cadence: 1.4 } };
  const s = weekSummary({ meta: META, overview, when, market: "retail" });
  assert.equal(s.week.label, "30 Nov");
  assert.equal(s.trend, -1);
  assert.deepEqual(s.offer, { value: 0.22, all: 0.06 });
  assert.deepEqual(s.peak, { hour: 19, clear: true });
  assert.equal(s.finding, "Offers doubled.");
  // fallback (no pace): the last FULL week with its dates
  assert.equal(headline(s), "Last full week (30–6 Dec): Shopping & beauty ran 15% below its usual week.".replace("30–", "30 Nov–"));
  assert.equal(headline(null), "");
  // nothing countable leaks into the summary
  assert.doesNotMatch(JSON.stringify(s), /count|apps|n_/i);
  assert.equal(weekSummary({ meta: META, overview, when: null, market: "games" }), null);
  assert.equal(weekSummary({ meta: META, overview, when: { live: { withheld: "x" } }, market: "retail" }).peak, null);
});
