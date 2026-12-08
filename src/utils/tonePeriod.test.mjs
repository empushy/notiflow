import test from "node:test";
import assert from "node:assert/strict";
import { formatPeriod, weekStart } from "./tonePeriod.js";

test("%U weeks start on Sunday; W00 is 1 Jan", () => {
  assert.equal(weekStart("2026-W00").toISOString().slice(0, 10), "2026-01-01");
  assert.equal(weekStart("2026-W01").toISOString().slice(0, 10), "2026-01-04");
  assert.equal(weekStart("2026-W16").toISOString().slice(0, 10), "2026-04-19");
  assert.equal(weekStart("2026-W48").toISOString().slice(0, 10), "2026-11-29");
  assert.equal(weekStart("nonsense"), null);
});

test("period label for the weeks in view", () => {
  assert.equal(formatPeriod(["2026-W16", "2026-W07", "2026-W10"]), "Feb to Apr 2026");
  assert.equal(formatPeriod(["2025-W48", "2026-W02"]), "Nov 2025 to Jan 2026");
  assert.equal(formatPeriod(["2026-W15", "2026-W16"]), "Apr 2026");
  assert.equal(formatPeriod([]), "");
  assert.equal(formatPeriod(undefined), "");
});
