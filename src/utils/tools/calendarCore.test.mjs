// Retail calendar dates (audit 2026-12-29 C6: on 29 Dec the January sales jumped to 2027).
import test from "node:test";
import assert from "node:assert/strict";
import { occurrences, onNow } from "./calendarCore.js";

const JAN = { key: "january_sales", dates: { 2026: "2026-12-26", 2027: "2027-12-26" } };
const BOXING = { key: "boxing_day", dates: { 2026: "2026-12-26", 2027: "2027-12-26" } };
const iso = (d) => d.toISOString().slice(0, 10);

test("January sales stay on the current season through January", () => {
  for (const day of ["2026-12-29T10:00:00", "2027-01-15T10:00:00", "2027-01-31T10:00:00"]) {
    const from = new Date(day);
    const occ = occurrences(JAN, from, 2);
    assert.equal(iso(occ[0]), "2026-12-26", day);
    assert.equal(onNow(JAN, occ[0], from), true, day);
  }
  const feb = new Date("2027-02-01T10:00:00");
  assert.equal(iso(occurrences(JAN, feb, 1)[0]), "2027-12-26");
});

test("one-day moments still roll to next year once passed", () => {
  const from = new Date("2026-12-29T10:00:00");
  assert.equal(iso(occurrences(BOXING, from, 1)[0]), "2027-12-26");
  assert.equal(onNow(BOXING, new Date("2027-12-26T00:00:00Z"), from), false);
});

test("rule-only January sales also stay current in January", () => {
  const ev = { key: "january_sales" };
  assert.equal(iso(occurrences(ev, new Date("2027-01-10T10:00:00"), 1)[0]), "2027-01-01");
});
