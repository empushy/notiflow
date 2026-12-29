import test from "node:test";
import assert from "node:assert/strict";

import {
  TONE_COLOR, TONE_ORDER, busiestDays, cellLabel, fingerprintLines, leadingBrands, marketMapCaption, matchPages,
  sendWindowText, sendWindows, shareAxisTop, toneLean, toneSegments, weekdayLean,
} from "./vizInsights.js";

const BANNED = /\b(phones?|devices?|emulators?|pi|panel|monitored|collectors?|observed|collection|dublin|not shown|too few|one app|withheld)\b/i;

test("tone colours follow the family, in one fixed order", () => {
  assert.deepEqual(TONE_ORDER, ["excitement", "urgency", "curiosity", "calm", "concern"]);
  assert.equal(new Set(Object.values(TONE_COLOR)).size, 5);
});

test("tone segments: full mix as is, a free preview folds the rest into other", () => {
  const full = toneSegments({ calm: 0.17, concern: 0, curiosity: 0.07, excitement: 0.55, urgency: 0.21 });
  assert.deepEqual(full.map((s) => s.key), ["excitement", "urgency", "curiosity", "calm"]);
  const free = toneSegments({ calm: 0.15, excitement: 0.55, urgency: 0.2 });
  assert.deepEqual(free.map((s) => s.key), ["excitement", "urgency", "calm", "other"]);
  assert.ok(Math.abs(free[3].share - 0.1) < 1e-9);
});

test("tone lean needs 5 points over the market", () => {
  assert.equal(toneLean({ excitement: 0.55, urgency: 0.21 }, { excitement: 0.41, urgency: 0.32 }).key, "excitement");
  assert.equal(toneLean({ excitement: 0.43 }, { excitement: 0.41 }), null);
});

test("weekday lean: flat weeks say nothing", () => {
  assert.equal(weekdayLean([0.14, 0.15, 0.16, 0.14, 0.15, 0.12, 0.13]), null);
  assert.equal(weekdayLean([0.19, 0.15, 0.15, 0.09, 0.12, 0.14, 0.18]).day, "Mon");
});

test("fingerprint lines compare with the market in plain words, no banned words", () => {
  const lines = fingerprintLines({
    name: "SHEIN",
    figures: { offer: 0.1, peak_hour: 13, tone: { excitement: 0.55, urgency: 0.21 }, weekday: [0.14, 0.15, 0.16, 0.14, 0.15, 0.12, 0.13] },
    market: { key: "retail", label: "Shopping & beauty", figures: { offer: 0.22, tone: { excitement: 0.41, urgency: 0.32 } } },
  });
  assert.equal(lines[0], "SHEIN leans on excitement: 55% of its pushes, against 41% for the average shopping & beauty brand.");
  assert.match(lines[1], /far less often than the average shopping & beauty brand \(10% vs 22%\)/);
  assert.equal(lines[2], "Its busiest hour is 13:00.");
  for (const l of lines) assert.doesNotMatch(l, BANNED);
});

test("send windows: busiest hour and the least crowded daytime hour", () => {
  const row = Array(24).fill(1);
  row[19] = 4;
  row[10] = 0;
  const w = sendWindows(Array(7).fill(row));
  assert.equal(w.busy, 19);
  assert.equal(w.quiet, 10);
  assert.equal(sendWindowText(w, "Shopping & beauty"), "Shopping & beauty pushes cluster around 19:00; 10:00 is one of the least crowded daytime hours.");
  assert.equal(sendWindowText(w, "All markets").slice(0, 22), "Pushes cluster around ");
  assert.equal(sendWindows(Array(7).fill(Array(24).fill(0))), null);
  assert.equal(sendWindows(null), null);
  assert.equal(cellLabel(0, 9, 4), "Mon 09:00: Busiest");
});

test("market map caption names the extremes, never a count", () => {
  const c = marketMapCaption([
    { label: "Shopping & beauty", offer: 0.34, emoji: 0.62 },
    { label: "News & weather", offer: 0.03, emoji: 0.002 },
    { label: "Entertainment & video", offer: 0.08, emoji: 0.76 },
  ]);
  assert.equal(c, "Shopping & beauty names a price, % off or code most often (34% of pushes). Entertainment & video uses emoji most (76%); News & weather hardly at all.");
  assert.equal(marketMapCaption([{ label: "x", offer: 0.1, emoji: 0.1 }]), "");
  assert.equal(shareAxisTop([0.34, 0.1]), 0.4);
  assert.equal(shareAxisTop([0.01]), 0.1);
});

test("leading brands come from the shown ranking rows, no repeats", () => {
  const r = { tables: { offer: { rows: [{ key: "a" }, { key: "b" }] }, emoji: { rows: [{ key: "a" }, { key: "c" }] } } };
  assert.deepEqual(leadingBrands(r), ["a", "c"]);
  assert.deepEqual(leadingBrands({}), []);
});

test("busiest days keep ties", () => {
  const d = busiestDays([{ date: "a", index: 197 }, { date: "b", index: 197 }, { date: "c", index: 90 }]);
  assert.deepEqual(d.map((x) => x.date), ["a", "b"]);
  assert.deepEqual(busiestDays([{ date: "a", index: 0 }]), []);
});

test("page search matches label words first", () => {
  const pages = [
    { label: "When they push", hint: "Busiest hours and days", group: "Explore" },
    { label: "Rankings", hint: "Top brands in each market", group: "Explore" },
    { label: "Tone", hint: "How pushes sound", group: "Explore" },
  ];
  assert.deepEqual(matchPages(pages, "rank").map((p) => p.label), ["Rankings"]);
  assert.deepEqual(matchPages(pages, "busiest").map((p) => p.label), ["When they push"]);
  assert.equal(matchPages(pages, "").length, 3);
  assert.deepEqual(matchPages(pages, "she"), []); // word starts only: "pushes" does not match "she"
});

test("heat map hidden table: shares to one decimal, else the heat word", async () => {
  const { heatTableRows } = await import("./vizInsights.js");
  const rows = heatTableRows([[0, 4], [2, 1]], [[0.0012, 0.0121], [null, 0.005]]);
  assert.deepEqual(rows, [
    { label: "Mon", cells: ["0.1%", "1.2%"] },
    { label: "Tue", cells: ["Busy", "0.5%"] },
  ]);
  assert.deepEqual(heatTableRows([[3]], null, ["Sunday"]), [{ label: "Sunday", cells: ["Very busy"] }]);
  assert.deepEqual(heatTableRows(undefined), []);
});

test("send window line follows the aggregate's own busiest hour", async () => {
  const { sendWindows, sendWindowText } = await import("./vizInsights.js");
  const row = Array.from({ length: 24 }, (_, h) => (h === 19 ? 4 : h === 10 ? 0 : 2));
  const w = sendWindows(Array(7).fill(row));
  assert.equal(sendWindowText(w, "All markets", { hour: null, holds: false }), "Pushes have no single busiest hour; 10:00 is one of the least crowded daytime hours.");
  assert.equal(sendWindowText(w, "All markets", { hour: 20, holds: true }).slice(0, 28), "Pushes cluster around 20:00;");
  assert.equal(sendWindowText(w, "All markets", null).slice(0, 28), "Pushes cluster around 19:00;");
});
