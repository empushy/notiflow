// Redesign helpers and guards (REQUEST-2026-12-30-redesign-minimal-cards).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import * as L from "./lib.js";
import * as flags from "../flags.js";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const read = (p) => fs.readFileSync(path.join(DIR, p), "utf8");
const sources = () => {
  const out = [];
  const walk = (d) => {
    for (const n of fs.readdirSync(d)) {
      const p = path.join(d, n);
      if (fs.statSync(p).isDirectory()) walk(p);
      else if (/\.(jsx?|mjs)$/.test(n) && !n.endsWith(".test.mjs")) out.push([p, fs.readFileSync(p, "utf8")]);
    }
  };
  walk(DIR);
  return out;
};

test("REDESIGN is default on since 2026-12-31 (Kieran: Push redesign)", () => {
  assert.equal(flags.REDESIGN, true);
  assert.ok(flags.DEFAULT_ON.includes("REDESIGN"));
});

test("status words: steady within ±10, busier to +25, louder above, quieter below −10, new first", () => {
  assert.equal(L.statusWord(4), "Steady");
  assert.equal(L.statusWord(-10), "Steady");
  assert.equal(L.statusWord(18), "Busier");
  assert.equal(L.statusWord(42), "Louder");
  assert.equal(L.statusWord(-35), "Quieter");
  assert.equal(L.statusWord(50, { isNew: true }), "New");
  assert.equal(L.statusWord(null), "");
});

test("shares, changes and hours read as plain words", () => {
  assert.equal(L.pct(0.3422), "34%");
  assert.equal(L.pct(null), "\u2013");
  assert.equal(L.signed(12), "+12%");
  assert.equal(L.signed(-8), "\u22128%");
  assert.equal(L.vsUsual(118), 18);
  assert.equal(L.ptsDelta(0.34, 0.15), "+19 pts vs last year");
  assert.equal(L.hourBand(19), "19:00\u201320:00");
  assert.equal(L.hourBand(23), "23:00\u201300:00");
  assert.equal(L.dayName(0, true), "Monday");
});

test("heat levels are relative to the busiest cell, 0..5", () => {
  const lv = L.heatLevels([[0, 0.01, 0.02], [0.04, 0, null]]);
  assert.deepEqual(lv, [[0, 2, 3], [5, 0, 0]]);
  assert.deepEqual(L.heatLevels(null), []);
});

test("sparkline skips gaps and marks the last point", () => {
  const p = L.sparkPath([1, null, 3, 2], 30, 10);
  assert.ok(p.line.startsWith("M0 "));
  assert.equal((p.line.match(/M/g) || []).length, 2);
  assert.deepEqual(p.last, [30, 5]);
  assert.equal(L.sparkPath([1]).line, "");
});

test("tagger labels become Offer / Trigger rows", () => {
  assert.deepEqual(L.tagRows({ headline_pct: 40, urgency: true, seasonal: [] }), { offer: "40% off", trigger: "Urgency" });
  assert.deepEqual(L.tagRows({ up_to: true, headline_pct: 70 }), { offer: "Up to 70% off", trigger: "None" });
  assert.equal(L.tagRows(null), null);
});

test("offer row: no offer is None, never 'Offer' twice; offer words when no % named", () => {
  // the model returns offer_type "none" (a truthy string) for pushes without an offer
  assert.equal(L.tagRows({ discount: false, offer_type: "none", seasonal: [] }).offer, "None");
  assert.equal(L.tagRows({ discount: true, offer_type: "flat", offer_text: "\u20ac10 off" }).offer, "\u20ac10 off");
  assert.equal(L.tagRows({ discount: true, offer_type: "bogo", offer_text: "" }).offer, "Buy one, get one");
  assert.equal(L.tagRows({ discount: true, offer_type: "flat" }).offer, "Money off");
  assert.equal(L.tagRows({ discount: true, offer_type: "percentage", offer_text: "half price" }).offer, "Half price");
  assert.equal(L.tagRows({ discount: true }).offer, "Discount");
  const long = L.tagRows({ discount: true, offer_text: "a".repeat(60) }).offer;
  assert.ok(long.length <= 40 && long.endsWith("\u2026"));
  for (const lab of [{ discount: false, offer_type: "none" }, { discount: true, offer_type: "flat" }, { discount: true, offer_text: "Sale" }]) {
    assert.notEqual(L.tagRows(lab).offer, "Offer");
  }
});

test("signed-out industry brands: grid or sign-in box, never both", () => {
  assert.equal(L.publicBrandsView({ loading: true, count: 0 }), "loading");
  assert.equal(L.publicBrandsView({ loading: false, count: 8 }), "grid");
  assert.equal(L.publicBrandsView({ loading: false, count: 0 }), "locked");
});

test("weekly means from a daily index", () => {
  const days = [
    { date: "2026-12-07", index: 100 }, { date: "2026-12-08", index: 300 },
    { date: "2026-12-14", index: 0 }, { date: "2026-12-15", index: 50 },
  ];
  assert.deepEqual(L.weeklyFromDays(days), [{ week: "2026-12-07", index: 200 }, { week: "2026-12-14", index: 25 }]);
});

test("main tone and growth text", () => {
  assert.equal(L.mainTone({ a: 0.2, b: 0.5 }, [{ key: "b", label: "Urgency" }]), "Urgency");
  assert.equal(L.growthText({ growth_index: 185 }), "+85%");
  assert.equal(L.growthText({ growth_index: 320 }), "3.2\u00d7");
  assert.equal(L.growthText({ status: "new" }), "New");
});

test("redesign pages never ship counts, click data, capture words or sample numbers", () => {
  const banned = [/\bCTR\b/, /click[- ]?through/i, /open rate/i, /\bopens\b/i, /emulator/i, /\bscrap/i, /Dublin/, /\bpanel\b/i, /\bN apps\b/i, /\d+ brands we track/i, /Oswald/, /#4B3FE4/i, /indigo-/];
  for (const [file, src] of sources()) {
    const code = src.replace(/^\s*\/\/.*$/gm, "");
    for (const re of banned) assert.ok(!re.test(code), `${path.basename(file)} matches ${re}`);
  }
});

test("every redesign route is behind REDESIGN", () => {
  const routes = fs.readFileSync(path.join(DIR, "..", "routes.jsx"), "utf8");
  assert.match(routes, /const REDESIGN_ROUTES = REDESIGN\s*\?/);
  for (const m of routes.matchAll(/import\("\.\/redesign\/[^"]+"\)/g)) {
    const at = routes.indexOf(m[0]);
    assert.ok(at > routes.indexOf("const REDESIGN_ROUTES") && at < routes.indexOf("export const ROUTES"), m[0]);
  }
  assert.ok(read("lib.js").length > 0);
});

test("brand page: offers calendar cells, month ticks, curves and dates", () => {
  assert.equal(L.offerCell({ state: "gap" }), "gap");
  assert.equal(L.offerCell({ state: "quiet", share: null }), "quiet");
  assert.equal(L.offerCell({ state: "ok", share: 0 }), 0);
  assert.equal(L.offerCell({ state: "ok", share: 0.35 }), 2);
  assert.equal(L.offerCell({ state: "ok", share: 1 }), 5);
  const wk = ["2025-12-29", "2026-01-05", "2026-01-12", "2026-01-19", "2026-01-26", "2026-02-02"].map((week) => ({ week }));
  assert.deepEqual(L.monthTicks(wk).map((t) => t.label), ["Dec", "Feb"]);
  assert.equal(L.curvePoints([0, 1], 1, 10, 10, 0), "0.0,10.0 10.0,0.0");
  assert.equal(L.curvePoints([], 1), "");
  assert.equal(L.longDate("2025-12-21T19:00:09+00:00"), "21 Dec 2025");
  assert.equal(L.statText({ unit: "chars", value: 79.6 }), "80 chars");
  assert.equal(L.statText({ unit: "share", value: 0.34 }), "34%");
});

test("brand page reads the brand-profile API; per-push tone only through the validated tone-3 helper", () => {
  const bp = read("pages/BrandProfile.jsx");
  assert.ok(bp.includes("/web/brand-profile?brand="));
  assert.ok(bp.includes("/web/brand-profile/pushes?brand="));
  assert.ok(bp.includes("/web/brand-profile/pair?brand="));
  assert.ok(!/fetchBrandPushes|notifications\/starred/.test(bp), "recent pushes come for any brand, not only starred");
  const viz = read("brandViz.jsx");
  assert.ok(!/\bTone\b<\/dt>/.test(viz + read("ui.jsx")), "no LLM tone row on push cards");
  const ui = read("ui.jsx");
  assert.match(ui, /const tone = pushTone\(n\);/);          // tone-3 line: validated tones only, TONE3 flag
  assert.match(ui, /<ToneLine n=\{n\} \/>/);
  assert.match(ui, /data-tone=\{tone\.key\}>[\s\S]*?<Label kind="Inferred" \/>/);
  assert.ok(viz.includes('kind="Inferred"'));
});

test("industry data helpers: week series, year-ago words, lifts, dual paths", () => {
  const weeks = [{ week: "a", offer: 0.2, last_year: { offer: 0.1 } }, { week: "b", withheld: "gap_in_data", last_year: { withheld: "x" } }];
  assert.deepEqual(L.weekSeries(weeks, "offer"), [0.2, null]);
  assert.deepEqual(L.weekSeries(weeks, "offer", true), [0.1, null]);
  assert.equal(L.yearAgoText(0.34, { sure: "high", offer: 0.15 }, "offer"), "+19 pts vs last year");
  assert.equal(L.yearAgoText(0.34, { sure: "medium", offer: 0.3 }, "offer"), "+4 pts vs last year (how sure: medium)");
  assert.match(L.yearAgoText(0.34, { sure: "low" }, "offer"), /how sure we are: low/);
  assert.equal(L.liftText(1.74), "1.7\u00d7");
  assert.equal(L.liftText(0.84), "\u221216%");
  assert.equal(L.liftText(1.01), "As usual");
  assert.equal(L.daysUntil("2027-01-10", Date.parse("2027-01-01T12:00:00Z")), 9);
  const p = L.dualPaths([0.1, null, 0.3], [0.2, 0.2, 0.2], 100, 50);
  assert.equal((p.a.match(/M/g) || []).length, 2);
  assert.ok(p.b.startsWith("M0.0 "));
  assert.equal(L.dualPaths([null], []), null);
  assert.equal(L.momentRow({ industries: [{ key: "news" }, { key: "retail" }] }, "retail").key, "retail");
});

test("the Moments page is a redesign route and the sidebar opens it", () => {
  const routes = fs.readFileSync(path.join(DIR, "..", "routes.jsx"), "utf8");
  assert.match(routes, /path: "\/moments"/);
  assert.match(read("Shell.jsx"), /to: "\/moments", label: STRONGYES_WEB \? "Key dates" : "Moments"/);
});

test("KPI tiles use the industry build only when it shares the explore window (live bug 31 Dec a)", () => {
  const K = { window: { to: "2026-12-29", offer: 0.3422, emoji: 0.6719 }, year_ago: { offer: 0.148, sure: "high" } };
  const market = { offer: 0.3753, emoji: 0.6562 };
  assert.equal(L.sameWindowKpis(K, market, "2026-12-30"), null);                 // the 34% / +19 pts snapshot
  const live = { window: { to: "2026-12-30", offer: 0.3753, emoji: 0.6562 }, year_ago: { offer: 0.1445, sure: "high" } };
  assert.equal(L.sameWindowKpis(live, market, "2026-12-30"), live);              // 38% vs 14%, as the finding says
  assert.equal(L.sameWindowKpis({ window: { to: "2026-12-30", offer: 0.34 } }, market, "2026-12-30"), null);
  assert.equal(L.sameWindowKpis(live, null, ""), live);                          // nothing to disagree with
  assert.equal(L.sameWindowKpis(null, market, "2026-12-30"), null);
});

test("industry page state: ok, still building, not found (live bug 31 Dec b)", () => {
  const list = [{ key: "retail" }];
  const all = [{ key: "retail" }, { key: "travel" }];
  assert.equal(L.industryState("retail", list, all, false), "ok");
  assert.equal(L.industryState("travel", list, all, false), "building");
  assert.equal(L.industryState("zzz", list, all, false), "unknown");
  assert.equal(L.industryState("travel", [], [], true), "loading");
  const src = read("pages/Industries.jsx");
  assert.match(src, /state === "building" \|\| state === "unknown"/);
  assert.match(src, /sameWindowKpis\(ind\.data\?\.kpis, m, dataTo\)/);
  assert.match(read("pages/Dashboard.jsx"), /sameWindowKpis\(ind\.data\?\.kpis, market, dataTo\)/);
});
