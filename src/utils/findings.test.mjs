import test from "node:test";
import assert from "node:assert/strict";
import { liveFindings } from "./findings.js";

test("cards appear only from their show_from date", () => {
  assert.deepEqual(liveFindings("2026-12-07").map((c) => c.id), []);
  assert.deepEqual(liveFindings("2026-12-08").map((c) => c.id), ["quiet_hours_2026"]);
  assert.deepEqual(liveFindings("2026-12-11").map((c) => c.id), ["quiet_hours_2026"]);
  assert.equal(liveFindings("2027-01-19").length, 4);
});

test("the withdrawn Black Friday 2.1x card is not shipped (pre-fix capture, held 2026-12-08)", () => {
  const ids = liveFindings("2099-01-01").map((c) => c.id);
  assert.equal(ids.includes("black_friday_ieuk_2026_vs_2025"), false);
  for (const c of liveFindings("2099-01-01")) assert.equal(/2\.1x|3\.6x/.test(JSON.stringify(c)), false, c.id);
});

test("internal fields are never shipped", () => {
  for (const c of liveFindings("2099-01-01")) {
    for (const k of ["source", "approval", "do_not"]) assert.equal(k in c, false, `${c.id}.${k}`);
  }
});
