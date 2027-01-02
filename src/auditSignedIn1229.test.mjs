// Audit 2026-12-29, signed-in rows 4, 5, 6, 8, 11, 12 (web). `node --test src/auditSignedIn1229.test.mjs`
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { PLAN_LIMITS, numberWord } from "./constants.js";
import { compareKeys } from "./utils/explore.js";
import { fetchStarredInfo, starCountText } from "./utils/starred.js";
import { SPARSE, activeDayBand, isSparseWindow, pushFloor } from "./utils/pace.js";
import { maxBrands } from "./utils/tracker.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const code = (p) => read(p).replace(/^\s*\/\/.*$/gm, "");

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(jsx|js)$/.test(name)) out.push(p);
  }
  return out;
}
const SRC = new URL(".", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");

// ------------------------------------------------------------------ row 4: no withheld or threshold notes
test("row 4: Compare and rankings carry no threshold and no withheld note", () => {
  const src = code("./components/explore/BrandSections.jsx");
  assert.doesNotMatch(src, /need 20|20 or more|not enough|too few|fair figure/i);
  assert.match(src, /Pick a brand with more activity in this window\./);
  assert.doesNotMatch(code("./pages/Watchlist.jsx"), /Not enough pushes/i);
});

// ------------------------------------------------------------------ row 5: sparse brand windows
const days = (indices) => indices.map((index, i) => ({ date: `2026-12-${String(i + 1).padStart(2, "0")}`, index }));

test("row 5: pushFloor reads the push floor from the index steps", () => {
  // 4 pushes in 30 days: one push = 750 (live shape of a quiet brand on 29 Dec)
  const quiet = days([...Array(21).fill(0), 750, 0, 0, 1500, 0, 750, 0, 0, 0]);
  assert.equal(pushFloor(quiet), 4);
  // 10 pushes on 10 days
  assert.equal(pushFloor(days([300, 0, 0, 300, 0, 0, 300, 0, 0, 300, 0, 0, 300, 0, 0, 300, 0, 0, 300, 0, 0, 300, 0, 0, 300, 0, 0, 300, 0, 0])), 10);
  assert.equal(pushFloor([]), 0);
  assert.equal(pushFloor(null), 0);
});

test("row 5: quiet windows are sparse, busy ones are not", () => {
  const quiet = { has_data: true, active_day_share: 0.1, days: days([...Array(27).fill(0), 750, 1500, 750]) };
  assert.equal(isSparseWindow(quiet), true);
  // active on a third of days but only 10 pushes: still sparse (the floor is under SPARSE.minPushes)
  const tenPushes = { has_data: true, active_day_share: 0.33, days: days(Array.from({ length: 30 }, (_, i) => (i % 3 ? 0 : 300))) };
  assert.equal(isSparseWindow(tenPushes), true);
  // a busy brand: 1 or 2 pushes most days, about 43 pushes in 30 days
  const busy = { has_data: true, active_day_share: 0.77, days: days(Array.from({ length: 30 }, (_, i) => (i < 7 ? 0 : i % 5 ? 140 : 70))) };
  assert.ok(pushFloor(busy.days) >= SPARSE.minPushes);
  assert.equal(isSparseWindow(busy), false);
  // many pushes on very few days: sparse on the active-day share
  assert.equal(isSparseWindow({ has_data: true, active_day_share: 0.1, days: days([...Array(27).fill(0), 1000, 1000, 1000]) }), true);
  assert.equal(isSparseWindow({ has_data: false, days: [] }), false);
  assert.equal(isSparseWindow(null), false);
});

test("row 5: active-day bands, never a percentage", () => {
  assert.equal(activeDayBand(0.13), "Under a quarter of days");
  assert.equal(activeDayBand(0.33), "A quarter to half of days");
  assert.equal(activeDayBand(0.6), "Half to three quarters of days");
  assert.equal(activeDayBand(0.9), "Most days");
  assert.equal(activeDayBand(0), "–");
  assert.equal(activeDayBand(null), "–");
  for (const s of [0.05, 0.3, 0.55, 0.95]) assert.doesNotMatch(activeDayBand(s), /\d/);
});

test("row 5: brand page and Watchlist tracker drop the chart and × figures on a sparse window", () => {
  const rhythm = code("./components/watch/BrandRhythm.jsx");
  assert.match(rhythm, /const sparse = !!d && isSparseWindow\(d\)/);
  assert.match(rhythm, /\) : sparse \? \(/);
  assert.match(rhythm, /activeDayBand\(d\.active_day_share\)/);
  const tracker = code("./pages/push/Tracker.jsx");
  assert.match(tracker, /isSparseWindow\(/);
  assert.match(tracker, /\{!sparse && \(/);
});

// ------------------------------------------------------------------ row 6: one set of plan limits
test("row 6: plan limits match the API (stars 3, compare 2/6, Watchlist 5)", () => {
  assert.deepEqual({ ...PLAN_LIMITS }, { freeStars: 3, freeCompare: 2, watchlistBrands: 5, watchlistCompare: 6 });
  assert.equal(numberWord(5), "five");
  assert.equal(numberWord(6), "six");
  assert.equal(numberWord(12), "12");
  assert.equal(maxBrands(null), PLAN_LIMITS.watchlistBrands);
  assert.equal(maxBrands({ tracker: { max_brands: 4 } }), 4); // the API's own cap still wins
});

test("row 6: no surface says a different brand limit", () => {
  for (const f of walk(SRC)) {
    if (/\.test\./.test(f)) continue;
    const t = readFileSync(f, "utf8").replace(/^\s*\/\/.*$/gm, "");
    assert.doesNotMatch(t, /up to (4|four) (brands|competitor|rivals)/i, f);
    assert.doesNotMatch(t, /more than four brands/i, f);
    assert.doesNotMatch(t, /compares? up to (5|five)\b/i, f);
  }
  const plans = read("./utils/pricingPlans.js");
  assert.match(plans, new RegExp(`Star up to ${PLAN_LIMITS.freeStars} brands`));
  assert.match(plans, new RegExp(`compare up to ${PLAN_LIMITS.watchlistCompare} brands`));
  assert.match(code("./components/explore/BrandSections.jsx"), /numberWord\(PLAN_LIMITS\.watchlistCompare\)/);
});

test("row 6: free accounts see their star count before the cap", () => {
  assert.equal(starCountText([], 3), "0 of 3 free stars");
  assert.equal(starCountText(["Zara", "H&M"], 3), "2 of 3 free stars");
  assert.equal(starCountText(["a", "b", "c", "d"], 3), "3 of 3 free stars");
  assert.equal(starCountText(["a"], null), null); // Watchlist: no limit, no count
  // run 9: the tier picks "free stars" or "Watchlist brands"
  assert.match(code("./components/watch/StarButton.jsx"), /starCountText\(s\.brands, s\.limit(, s\.tier)?\)/);
  assert.match(code("./components/watch/StarredRows.jsx"), /starCountText\(s\.brands, s\.limit(, s\.tier)?\)/);
  assert.match(code("./partials/settings/AccountPanel.jsx"), /starCountText\(list, s\.limit(, s\.tier)?\)/);
});

// ------------------------------------------------------------------ row 8: /tracker is Watchlist
test("row 8: /tracker says Watchlist, sends upgrades to /pricing, never quotes the user's email", () => {
  const t = code("./pages/push/Tracker.jsx");
  assert.doesNotMatch(t, /me\.email/);
  assert.doesNotMatch(t, /comes with the paid plan|Start your tracker|Brand tracker|Competitor tracker|Your tracker/);
  assert.match(t, /title="This page comes with Watchlist"/);
  assert.match(t, /<Link to=\{TRACKER_BUY_URL\} className=\{btn\.primary\}>\s*Get Watchlist/);
});

// ------------------------------------------------------------------ row 11: free Compare cut to 2
test("row 11: Compare cuts the URL brands to the plan's cap before fetching", () => {
  const L = { free: 2, paid: 6 };
  assert.deepEqual(compareKeys(["a", "b", "c", "d"], false, L), { keys: ["a", "b"], cut: true });
  assert.deepEqual(compareKeys(["a", "b"], false, L), { keys: ["a", "b"], cut: false });
  assert.deepEqual(compareKeys(["a", "a", "b"], false, L), { keys: ["a", "b"], cut: false });
  assert.deepEqual(compareKeys(["a", "b", "c", "d"], true, L), { keys: ["a", "b", "c", "d"], cut: false });
  assert.deepEqual(compareKeys(["a", "b", "c", "d", "e", "f", "g"], true, L), { keys: ["a", "b", "c", "d", "e", "f"], cut: true });
  assert.deepEqual(compareKeys([], false, L), { keys: [], cut: false });
  const src = code("./components/explore/BrandSections.jsx");
  assert.match(src, /compareKeys\(asked, paid,/);
  assert.match(src, /upgrade \|\| cut \?/);
});

// ------------------------------------------------------------------ row 12: starred brands retry + error state
const res = (status, body = {}) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

test("row 12: a first 403 on /web/brands/starred is retried once", async () => {
  const calls = [];
  const answers = [res(403, { error: "forbidden" }), res(200, { brands: ["Zara"], limit: 3, tier: "free" })];
  const fetchImpl = async (url, opts) => {
    calls.push([url, opts.headers.Authorization]);
    return answers.shift();
  };
  const slept = [];
  const info = await fetchStarredInfo(async () => "tok", fetchImpl, { sleep: async (ms) => slept.push(ms) });
  assert.deepEqual(info, { brands: ["Zara"], limit: 3, tier: "free" });
  assert.equal(calls.length, 2);
  assert.ok(calls.every(([u, a]) => /\/web\/brands\/starred$/.test(u) && a === "Bearer tok"));
  assert.equal(slept.length, 1);
  assert.ok(slept[0] > 0 && slept[0] <= 2000);
});

test("row 12: two failures throw (the page then shows Couldn't load your stars, Retry)", async () => {
  let n = 0;
  const fetchImpl = async () => {
    n++;
    return res(403);
  };
  await assert.rejects(fetchStarredInfo(async () => "tok", fetchImpl, { sleep: async () => {} }), /HTTP 403/);
  assert.equal(n, 2);
  // a thrown network error is retried too
  let m = 0;
  const flaky = async () => {
    if (m++ === 0) throw new Error("network");
    return res(200, { brands: [], limit: null, tier: "paid" });
  };
  assert.deepEqual(await fetchStarredInfo(async () => "tok", flaky, { sleep: async () => {} }), { brands: [], limit: null, tier: "paid" });
});

test("row 12: every starred-brands surface shows the retry state, never the empty state, on a failed load", () => {
  const sb = code("./components/watch/StarButton.jsx");
  assert.match(sb, /export function StarsLoadError/);
  assert.match(sb, /Couldn&apos;t load your stars\./);
  assert.match(sb, /s\.error === "load" && !compact\) return <StarsLoadError onRetry=\{s\.reload\}/);
  const rows = code("./components/watch/StarredRows.jsx");
  assert.match(rows, /if \(loadFailed && !pages\.length\) return <StarsLoadError onRetry=\{s\.reload\} \/>/);
  const acct = code("./partials/settings/AccountPanel.jsx");
  const iErr = acct.indexOf('if (s.error === "load") return <StarsLoadError');
  const iEmpty = acct.indexOf("No starred brands yet");
  assert.ok(iErr > 0 && iErr < iEmpty, "the error check runs before the empty state");
  const hook = code("./components/watch/useStarred.js");
  assert.match(hook, /reload: load/);
  assert.match(hook, /if \(store\.state\.error === "load"\) return "error";/); // never save over unread stars
});
