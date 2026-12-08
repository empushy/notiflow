import test from "node:test";
import assert from "node:assert/strict";
import { liveFindings } from "./findings.js";

test("cards appear only from their show_from date", () => {
  assert.deepEqual(liveFindings("2026-12-07").map((c) => c.id), []);
  assert.deepEqual(liveFindings("2026-12-08").map((c) => c.id), ["quiet_hours_2026"]);
  assert.deepEqual(liveFindings("2026-12-11").map((c) => c.id), ["quiet_hours_2026", "black_friday_ieuk_2026_vs_2025"]);
  assert.equal(liveFindings("2027-01-19").length, 5);
});

test("internal fields are never shipped", () => {
  for (const c of liveFindings("2099-01-01")) {
    for (const k of ["source", "approval", "do_not"]) assert.equal(k in c, false, `${c.id}.${k}`);
  }
});
