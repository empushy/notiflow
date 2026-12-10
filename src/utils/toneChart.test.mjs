import { test } from "node:test";
import assert from "node:assert/strict";
import { monthTicks, niceShareTicks, trendTicks } from "./toneChart.js";
import { weekStart } from "./tonePeriod.js";
import { summariseTone } from "./toneFeed.js";

test("month ticks never repeat a month", () => {
  const weeks = ["2026-W44", "2026-W45", "2026-W46", "2026-W47", "2026-W48", "2026-W49"].map((w) => weekStart(w).getTime());
  const ticks = monthTicks(weeks);
  const names = ticks.map((t) => new Date(t).toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" }));
  assert.equal(new Set(names).size, names.length);
  assert.deepEqual(names, ["Nov", "Dec"]);
});

test("share ticks start at 0, end above the max, stay round", () => {
  assert.deepEqual(niceShareTicks(0.29), [0, 0.1, 0.2, 0.3]);
  assert.deepEqual(niceShareTicks(0.07), [0, 0.02, 0.04, 0.06, 0.08]);
  assert.deepEqual(niceShareTicks(0), [0, 0.02, 0.04, 0.06]);
  const t = niceShareTicks(0.62);
  assert.ok(t[t.length - 1] >= 0.62 && t.length <= 5);
});

test("a label share is its mean weekly share (what the bar list shows)", () => {
  const s = summariseTone({ "2026-W45": { Urgency: { share: 0.3 } }, "2026-W46": { Urgency: { share: 0.2 } } }, new Date("2026-12-10T00:00:00Z"));
  assert.equal(Math.round(s.stats.Urgency.share * 100), 25);
});

test("short spans get week ticks instead of one lone month", () => {
  const weeks = ["2026-W45", "2026-W46", "2026-W47"].map((w) => weekStart(w).getTime());
  const r = trendTicks(weeks);
  assert.equal(r.weekly, true);
  assert.equal(r.ticks.length, 3);
  const long = Array.from({ length: 14 }, (_, i) => weekStart(`2026-W${String(36 + i).padStart(2, "0")}`).getTime());
  assert.equal(trendTicks(long).weekly, false);
});
