import test from "node:test";
import assert from "node:assert/strict";

import {
  NIGHT_LABEL, busiestHourHeadline, busiestSlotHeadline, nightShareHeadline, roundShares, shareTexts, windowFoot, windowText,
} from "./metricHeadline.js";

test("window text names whole weeks and the as-of date", () => {
  assert.equal(windowText({ from: "2026-11-02", to: "2026-12-27" }), "8 weeks to 27 Dec");
  assert.equal(windowText({ from: "2026-12-21", to: "2026-12-27" }), "1 week to 27 Dec");
  assert.equal(windowText({ from: "2026-11-03", to: "2026-12-27" }), "3 Nov–27 Dec");
  assert.equal(windowText({ to: "2026-12-27" }), "to 27 Dec");
  assert.equal(windowText({ label: "27 Oct 2020 to 24 Apr 2026" }), "27 Oct 2020 to 24 Apr 2026");
  assert.equal(windowText({}), "");
  assert.equal(windowFoot({ from: "2026-11-02", to: "2026-12-27" }), "8 weeks to 27 Dec · Irish time");
});

test("busiest hour: one phrasing, with the window, and the slot only when no hour leads", () => {
  const w = { from: "2026-11-02", to: "2026-12-27" };
  assert.equal(busiestHourHeadline({ hour: 19, holds: true, window: w }), "Busiest hour, 8 weeks to 27 Dec: 19:00 (Irish time).");
  assert.equal(
    busiestHourHeadline({ hour: null, holds: false, slot: { weekday: 6, hour: 20 }, window: w }),
    "Busiest hour, 8 weeks to 27 Dec: no single hour leads; busiest slot of the week Sun 20:00 (Irish time).",
  );
  assert.equal(busiestHourHeadline({ hour: null, holds: false }), "Busiest hour: no single hour leads (Irish time).");
});

test("busiest slot names the scope and period", () => {
  assert.equal(
    busiestSlotHeadline({ weekday: 3, hour: 19, scope: "retail", window: { label: "27 Oct 2020 to 24 Apr 2026" } }),
    "Busiest slot of the week, retail, 27 Oct 2020 to 24 Apr 2026: Thu 19:00 (Irish time).",
  );
});

test("late-night share names its hours and window", () => {
  assert.equal(NIGHT_LABEL, "Late-night share (23:00 to 06:59)");
  assert.equal(nightShareHeadline({ share: 0.1389, window: { from: "2026-11-02", to: "2026-12-27" } }), "Late-night share (23:00 to 06:59), 8 weeks to 27 Dec: 14%.");
  assert.equal(nightShareHeadline({ share: null }), "");
});

test("day shares round to exactly 100 (largest remainder)", () => {
  // the live all-markets week on 27 Dec: plain rounding gives 13+13+13+14+14+14+20 = 101
  const week = [0.1258, 0.1323, 0.1314, 0.1391, 0.1358, 0.1367, 0.1989];
  assert.equal(week.map((v) => Math.round(v * 100)).reduce((a, b) => a + b), 101);
  const r = roundShares(week);
  assert.equal(r.reduce((a, b) => a + b), 100);
  assert.deepEqual(r, [12, 13, 13, 14, 14, 14, 20]);
  assert.deepEqual(shareTexts(week), ["12%", "13%", "13%", "14%", "14%", "14%", "20%"]);
});

test("rounding: thirds, percents, gaps and empty input", () => {
  assert.deepEqual(roundShares([1 / 3, 1 / 3, 1 / 3]), [34, 33, 33]);
  assert.deepEqual(roundShares([50.5, 49.5], { scale: 1 }), [51, 49]);
  assert.deepEqual(roundShares([0.5, null, 0.5]), [50, null, 50]);
  assert.deepEqual(roundShares([]), []);
  assert.deepEqual(roundShares([0, 0]), [0, 0]);
  for (const v of [[0.07, 0.11, 0.13, 0.19, 0.2, 0.15, 0.15], [0.142857, 0.142857, 0.142857, 0.142857, 0.142857, 0.142857, 0.142858]]) {
    assert.equal(roundShares(v).reduce((a, b) => a + b), 100);
  }
});
