// Signed-in / sign-up audit 2026-12-29 (AUDIT-SIGNED-IN rows 7, 17, 19, 20, 25): node --test src/auditSignedIn1229.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { DEFAULT_NEXT, gateCopy, signUpReturnTo } from "./utils/next.js";
import { LINE, LOCKED_LINE, TITLE } from "./utils/signUpCopy.js";
import { RANK_CAP } from "./utils/explore.js";
import { CSV_TIERS, PLAN_ROWS } from "./utils/pricingPlans.js";
import { sendLine, weekSummary } from "./utils/marketWeek.js";
import { hasComingItems, timeline } from "./utils/comingUp.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const code = (s) => s.replace(/^\s*\/\/.*$/gm, "");

// Row 17: Sign up free in the signed-out header, the sidebar and the landing hero.
test("Sign up free returns to the page the visitor was on (landing goes to the default)", () => {
  assert.equal(signUpReturnTo("/explore/rankings?market=retail"), "/explore/rankings?market=retail");
  assert.equal(signUpReturnTo("/"), DEFAULT_NEXT);
  assert.equal(signUpReturnTo("/?utm=x"), DEFAULT_NEXT);
  assert.equal(signUpReturnTo(""), DEFAULT_NEXT);
  assert.equal(signUpReturnTo("//evil.example"), DEFAULT_NEXT);
  assert.equal(signUpReturnTo("/auth?next=/watch"), DEFAULT_NEXT);
});

test("header, sidebar and landing offer Sign up free via Auth0's sign-up screen", () => {
  assert.match(read("./components/layout/SignUpFree.jsx"), /screen_hint: "signup"/);
  const header = code(read("./partials/Header.jsx"));
  assert.match(header, /<SignUpFree /);
  assert.ok(header.indexOf(">\n                    Sign in") < header.indexOf("<SignUpFree "), "Sign up free sits after Sign in");
  assert.match(code(read("./partials/Sidebar.jsx")), /<SignUpFree /);
  const hero = code(read("./pages/Dashboard.jsx"));
  assert.match(hero, /Start your watchlist: €99 a month/);
  assert.match(hero, /<SignUpFree [^>]*>Or sign up free/);
  assert.match(hero, /<SampleLink \/>/, "the sample brand line stays");
  assert.match(hero, /HOME_SCALE_LINE/, "the size line stays");
});

// Row 25.
test("/account redirects to /settings/account", () => {
  assert.match(read("./routes.jsx"), /\{ from: "\/account", to: "\/settings\/account" \}/);
});

// Row 19: gate copy says what free actually gets.
test("sign-up sheets say what free gets, per section", () => {
  assert.equal(RANK_CAP.free, 3);
  assert.equal(LINE.rankings, "Top 3 in every ranking. Free with an account.");
  assert.equal(LINE.compare, "Compare 2 brands side by side. Free with an account.");
  assert.equal(LINE.tone, "The main tones in every market. Free with an account.");
  assert.equal(LINE.search, "Search 90 days of pushes, word for word. Free with an account.");
  assert.notEqual(LINE.search, LINE.rankings);
  assert.doesNotMatch(LINE.email, /every email view/i);
  for (const t of [...Object.values(TITLE), ...Object.values(LINE), LOCKED_LINE]) {
    assert.doesNotMatch(t, /^Rankings are free|every (ranking|tone) is free|full rankings/i, t);
  }
  assert.match(read("./components/explore/SignUpGate.jsx"), /from "\.\.\/\.\.\/utils\/signUpCopy\.js"/);
});

test("/auth default body names the free limits", () => {
  const { body } = gateCopy(null);
  assert.doesNotMatch(body, /^Rankings, tone/);
  assert.match(body, /top 3 in every ranking/);
  assert.match(body, /compare 2 brands/);
});

// Row 20: CSV copy matches what free downloads.
test("CSV copy: free gets a top-3 CSV, Watchlist the full CSV", () => {
  assert.equal(CSV_TIERS, "Free: top-3 CSV. Watchlist: full CSV.");
  const explore = PLAN_ROWS.find((r) => r[0] === "Explore markets");
  assert.match(explore[1], /top-3 CSV/);
  assert.match(explore[2], /full CSV/);
  const sections = code(read("./components/explore/BrandSections.jsx"));
  assert.match(sections, /CSV_TIERS/);
  assert.doesNotMatch(sections, /and a CSV export\./);
});

// Row 7: one field for the busiest hour on the Watch card; Coming up hides when empty.
const when = (live) => ({ live });
const bins = Array.from({ length: 7 }, () => Array.from({ length: 24 }, (_, h) => (h === 9 ? 4 : h === 13 ? 0 : 1)));
const overview = { markets: [{ key: "retail", label: "Shopping & beauty", weekly_index: [] }], tiles: {} };

test("When should I send? names the same hour as the Busiest hour tile", () => {
  // the bins alone would say 09:00; the aggregate's own peak (the tile) says 19:00
  const w = when({ bins, peak_hour: 19, peak_hour_holds: true });
  const s = weekSummary({ meta: {}, overview, when: w, market: "retail" });
  assert.equal(s.peak.hour, 19);
  const line = sendLine(s, w, "Shopping & beauty");
  assert.match(line, /cluster around 19:00/);
  assert.doesNotMatch(line, /09:00/);
});

test("no clear hour: both say so; withheld: no hour at all", () => {
  const w = when({ bins, peak_hour: 19, peak_hour_holds: false, busiest: { hour: 19, weekday: 1 } });
  const s = weekSummary({ meta: {}, overview, when: w, market: "retail" });
  assert.equal(s.peak.clear, false);
  assert.match(sendLine(s, w, "Shopping & beauty"), /no single busiest hour/);
  const wh = when({ bins, peak_hour: 19, peak_hour_holds: true, withheld: true });
  assert.equal(sendLine(weekSummary({ meta: {}, overview, when: wh, market: "retail" }), wh, "x"), "");
});

test("Intents takes the send line from MarketWeek's summary", () => {
  const intents = code(read("./components/watch/Intents.jsx"));
  assert.match(intents, /sendLineOf\(summary, when, label\)/);
  assert.doesNotMatch(intents, /peak_hour/);
  assert.match(code(read("./components/watch/MarketWeek.jsx")), /<Intents [^>]*summary=\{s\}/);
});

test("Coming up hides when no week has an item, and follows the Watch market picker", () => {
  const empty = timeline([], "2026-12-29");
  assert.equal(empty.length, 4);
  assert.equal(hasComingItems(empty), false);
  assert.equal(hasComingItems(null), false);
  assert.equal(hasComingItems([{ items: [] }, { items: [{ moment: "january_sales" }] }]), true);
  const cu = code(read("./components/watch/ComingUp.jsx"));
  assert.match(cu, /if \(!hasComingItems\(cols\)\) return null;/);
  assert.doesNotMatch(cu, /Nothing from last year|NO_SECTOR_ITEMS|NO_BRAND_ITEMS/);
  assert.match(code(read("./pages/watch/Watch.jsx")), /<ComingUp sector=\{mkt\.key\} \/>/);
});
