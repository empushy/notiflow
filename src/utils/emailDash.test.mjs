// node --test src/utils/emailDash.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  BANNED_WORDS,
  EMAIL_VIEWS,
  fetchEmailView,
  heatBin,
  isOpenView,
  marketName,
  message,
  readEmailFilters,
  share,
  viewBySlug,
  writeEmailFilters,
} from "./emailDash.js";
import { FLAGS } from "../flags.js";
import { exploreTabs, navGroups } from "../nav.js";

// Code and copy only: comments and the banned-word list itself are stripped before the scans.
const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/export const BANNED_WORDS[\s\S]*$/, "");
const PAGE = code(readFileSync(new URL("../pages/explore/ExploreEmail.jsx", import.meta.url), "utf8"));
const UTIL = code(readFileSync(new URL("./emailDash.js", import.meta.url), "utf8"));

test("the Email tab and route follow VITE_FEATURE_EMAIL_INSIGHTS (on by default since 2026-12-16)", () => {
  assert.equal(FLAGS.EMAIL_INSIGHTS, true);
  const has = (f) => exploreTabs(f).some((t) => t.to === "/explore/email");
  assert.equal(has({}), false);
  assert.equal(has({ EMAIL_SENDERS: true }), false);
  assert.equal(has({ EMAIL_INSIGHTS: true }), true);
  const row = navGroups({ EMAIL_INSIGHTS: true })[1].items.find((i) => i.to === "/explore/email");
  assert.ok(row && row.hint.length <= 32);
  const routes = readFileSync(new URL("../routes.jsx", import.meta.url), "utf8");
  assert.match(routes, /path: "\/explore\/email", flag: EMAIL_INSIGHTS/);
  assert.match(routes, /path: "\/explore\/email\/:view", flag: EMAIL_INSIGHTS/);
  const vite = readFileSync(new URL("../../vite.config.js", import.meta.url), "utf8");
  assert.match(vite, /'VITE_FEATURE_EMAIL_INSIGHTS'/);
});

test("filters round-trip through the URL and fall back to all markets, 8 weeks", () => {
  const m = ["all", "FR", "ES"];
  const d = { sector: "all", language: "all", brand: "", segment: "consumer_commercial" };
  assert.deepEqual(readEmailFilters("?market=fr&window=4w", m), { ...d, market: "FR", window: "4w" });
  assert.deepEqual(readEmailFilters("?market=DE&window=1y", m), { ...d, market: "all", window: "8w" });
  assert.deepEqual(readEmailFilters("?market=ALL", m), { ...d, market: "all", window: "8w" });
  assert.deepEqual(readEmailFilters("?sector=travel&language=FR&brand=Example-Brand&window=2w", m),
    { ...d, sector: "travel", market: "all", language: "fr", window: "2w", brand: "example-brand" });
  assert.ok(!isOpenView({ market: "all", window: "8w", sector: "travel" }));
  assert.equal(writeEmailFilters({ market: "all", window: "8w" }), "");
  assert.equal(writeEmailFilters({ market: "ES", window: "12w" }), "?market=ES&window=12w");
  assert.ok(isOpenView({ market: "all", window: "8w" }) && !isOpenView({ market: "FR", window: "8w" }));
  assert.equal(marketName("all"), "All markets");
  assert.equal(marketName("FR"), "France");
});

test("one message per view; none until the view is ready", () => {
  assert.equal(message("labels", { ready: true, sections: [{ key: "types", labels: [{ values: [{ label: "Promotion", share: 0.4 }, { label: "Newsletter", share: 0.3 }] }] }] }),
    "Promotion is the most common kind of email a typical brand sends.");
  assert.equal(message("labels", { ready: true, sections: [] }), null);
  // one kind shown (the rest held back while they are checked): never "the most common"
  assert.equal(message("labels", { ready: true, sections: [{ key: "types", labels: [{ values: [{ label: "Sign-up confirmation", share: 0.004 }] }] }] }), null);
  assert.equal(message("labels", { ready: true, sections: [{ key: "types", labels: [{ values: [{ label: "Promotion", share: 0.4 }, { label: "Win-back", share: 0 }] }] }] }), null);
  assert.equal(message("when", { ready: false }), null);
  assert.equal(message("when", { ready: true, peak: { weekday: "Tue", hour: 9 } }), "Brand newsletters land most often on Tuesday, around 09:00.");
  assert.equal(message("when", { ready: true, teaser: true, peak: { weekday: "Thu", daypart: "Morning (6-12)" } }),
    "Brand newsletters land most on Thursday and in the morning.");
  assert.equal(message("when", { ready: true, teaser: true, cadence: { typical: "1-2 a week" } }), "A typical brand sends 1-2 a week.");
  assert.equal(message("offers", { ready: true, percent_share: 0.31, depth: [{ label: "Under 20%", share: 0.2 }, { label: "30-49%", share: 0.5 }] }),
    "31% of a typical brand's emails state a % off, most often 30-49%.");
  assert.equal(message("subjects", { ready: true, typical_length: "31 to 50", features: [{ key: "emoji", share: 0.24 }] }),
    "Most subject lines run 31 to 50 characters; 24% carry an emoji.");
  assert.equal(message("subjects", { ready: true, typical_length: "Up to 30 characters", features: [{ key: "emoji", share: 0.1 }] }),
    "Most subject lines run up to 30 characters; 10% carry an emoji.");
  assert.equal(message("welcome", { ready: true, typical_delay: "Under 5 minutes" }), "The first email usually arrives within 5 minutes.");
  assert.equal(message("tools", { ready: true, families: [{ label: "Enterprise cloud", share: 0.3 }] }),
    "Enterprise cloud tools are the most common we see on brand websites.");
  assert.equal(share(0.456), "46%");
});

test("heat bins are relative to the busiest cell", () => {
  assert.deepEqual([0, 0.01, 0.04, 0.06, 0.1].map((v) => heatBin(v, 0.1)), [0, 1, 2, 3, 4]);
  assert.equal(heatBin(0.1, 0), 0);
});

test("views: one page each, brand view is Watchlist", () => {
  assert.deepEqual(EMAIL_VIEWS.map((v) => v.slug), ["when", "offers", "subjects", "welcome", "tools", "brands", "labels"]);
  assert.equal(viewBySlug("brands").need, "paid");
  assert.equal(viewBySlug("labels").need, "labels");                   // shown only when the API grants access
  assert.equal(viewBySlug("when").need, "public");
  assert.equal(viewBySlug("nope"), null);
});

test("fetchEmailView sends the token only when there is one and maps errors", async () => {
  const seen = [];
  const ok = async (url, init) => {
    seen.push([url, init]);
    return { ok: true, status: 200, json: async () => ({ ready: true }) };
  };
  await fetchEmailView("https://api", "mix", { market: "FR", window: "4w" }, { token: "t", fetchImpl: ok });
  assert.equal(seen[0][0], "https://api/web/email/mix?market=FR&window=4w");
  assert.equal(seen[0][1].headers.Authorization, "Bearer t");
  await fetchEmailView("https://api", "overview", {}, { fetchImpl: ok });
  assert.equal(seen[1][1], undefined);
  for (const [status, code] of [[401, "sign_up"], [403, "upgrade"], [404, "off"], [503, "retry"]]) {
    const bad = async () => ({ ok: false, status, json: async () => ({}) });
    await assert.rejects(fetchEmailView("https://api", "mix", {}, { fetchImpl: bad }), (e) => e.code === code && e.status === status);
  }
});

test("decision 50 and 53: no e-mail text, no quotes, no open or click figures on the page", () => {
  for (const src of [PAGE, UTIL]) {
    assert.doesNotMatch(src, /\.subject\b|\.examples|\.note\b|text_head|body_ref|dangerouslySetInnerHTML|<img|\{NAME\}/);
    assert.doesNotMatch(src, /\bopens?\b.*share|click_|open_rate|engagement/i);
  }
});

test("decision 47: no counts, brand lists or ranks; empty states say nothing about volume", () => {
  for (const src of [PAGE, UTIL]) {
    assert.doesNotMatch(src, /\.n\b|n_brands|\bcount\b|\.length\} brands|too few|not enough|panel size|\brank(ed|s)?\b/i);
  }
  // the only brand names on the page are the caller's own (the brand view's rows), never a market list
  assert.match(PAGE, /d\.brands\.map/);
  assert.doesNotMatch(PAGE, /senders\.map|brands_list/);
});

test("no capture words in the page copy (spec section 0)", () => {
  for (const src of [PAGE, UTIL]) {
    for (const re of BANNED_WORDS) assert.doesNotMatch(src, re, String(re));
  }
});

test("signed-out email chart: day parts as whole % adding to 100, with the window; null when incomplete", async () => {
  const { publicDayparts } = await import("./emailDash.js");
  const d = {
    from: "2026-11-03", to: "2026-12-28",
    dayparts: [{ label: "Night (0-6)", share: 0.045 }, { label: "Morning (6-12)", share: 0.415 }, { label: "Afternoon (12-18)", share: 0.335 }, { label: "Evening (18-24)", share: 0.205 }],
  };
  const c = publicDayparts(d);
  assert.equal(c.window, "8 weeks to 28 Dec");
  assert.deepEqual(c.rows.map((r) => r.label), ["Night (0-6)", "Morning (6-12)", "Afternoon (12-18)", "Evening (18-24)"]);
  assert.equal(c.rows.reduce((s, r) => s + parseInt(r.text, 10), 0), 100);
  assert.equal(publicDayparts({ ...d, dayparts: undefined }), null);
  assert.equal(publicDayparts({ ...d, dayparts: [{ label: "Night (0-6)", share: 0.4 }, { label: "Morning (6-12)", share: null }] }), null);
  assert.equal(publicDayparts({ ...d, dayparts: [{ label: "x", count: 12 }] }), null);
  assert.equal(publicDayparts(null), null);
});
