// Unit tests for the demo dashboard helpers (no browser, no data): node --test src/utils/demo.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { coverageText, day, hour, indexText, keyFromHash, middleHalf, pct, range, times, withheld } from "./demo.js";

test("percentages and hours", () => {
  assert.equal(pct(0.3973), "40%");
  assert.equal(pct(0.0798, 1), "8.0%");
  assert.equal(pct(0.004), "under 1%");
  assert.equal(pct(0), "0%");
  assert.equal(pct(null), "-");
  assert.equal(hour(15), "15:00");
  assert.equal(hour(19.5), "19:30");
  assert.equal(hour(7), "07:00");
});

test("the index is never printed as a bare number", () => {
  assert.equal(indexText(128.9), "+29% vs a normal day");
  assert.equal(indexText(60), "−40% vs a normal day");
  assert.equal(indexText(100.2), "a normal day");
  assert.equal(times(152.3), "1.52x a normal day");
});

test("dates and ranges", () => {
  assert.equal(day("2026-11-27"), "Fri 27 Nov 2026");
  assert.equal(day("2026-11-08", false), "Sun 8 Nov");
  assert.equal(range("2026-11-02", "2026-11-29"), "2-29 Nov 2026");
  assert.equal(range("2026-10-18", "2026-11-29"), "18 Oct-29 Nov 2026");
  assert.equal(range("2025-01-27", "2026-04-24"), "27 Jan 2025-24 Apr 2026");
});

test("coverage labels and withheld cells", () => {
  assert.equal(coverageText({ label: "partial", skewed: true }), "coverage: partial, skewed");
  assert.equal(coverageText({ label: "good", skewed: false }), "coverage: good");
  assert.equal(coverageText(null), "coverage: not graded");
  assert.equal(middleHalf({ suppressed: true }, pct), null);
  assert.equal(middleHalf({ suppressed: false, p25: 0.1, p75: 0.5 }, (v) => pct(v)), "middle half 10% to 50%");
  assert.match(withheld("dominance"), /one sender dominates/);
  assert.match(withheld("anything"), /withheld/);
});

test("key from the link fragment", () => {
  assert.equal(keyFromHash("#key=nfdemo_abcDEF123-_x"), "nfdemo_abcDEF123-_x");
  assert.equal(keyFromHash("#x=1&key=nfdemo_abcdefgh"), "nfdemo_abcdefgh");
  assert.equal(keyFromHash("#key=short"), null);
  assert.equal(keyFromHash("#key=<script>"), null);
  assert.equal(keyFromHash(""), null);
});
