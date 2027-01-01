// Check page markets (2026-12-10): baselines, the choice rules, the market switch and the thin-market fallback.
// No network: fetch is faked. The guess itself (model + word cues) is tested in the api repo (tests/test_check_market.py).
import test from "node:test";
import assert from "node:assert/strict";
import { ALL, cdfFromPercentiles, cleanBaselines, fetchBaselines, guessMarket, marketBench, pickMarket } from "./checkMarket.js";
import { bench } from "./toolsCore.js";
import { grade } from "./gradeCore.js";
import { fetchSimilar } from "./similarPushes.js";

const pcts = (lo, hi) => Array.from({ length: 101 }, (_, q) => Math.round(lo + ((hi - lo) * q) / 100));
const base = (o = {}) => ({
  chars: { percentiles: pcts(20, 200), typical: 95 },
  share: { emoji: 0.36, offer: 0.05, pct: 0.02, up_to: 0.01, code: 0.003, question: 0.09, personalised: 0.04 },
  emoji: { "✨": 0.02, "🔥": 0.015 },
  hours: Array.from({ length: 24 }, (_, h) => (h === 11 ? 0.12 : 0.88 / 23)),
  busiest_hour: 11,
  busiest_holds: true,
  hours_window: "8w",
  ...o,
});
const API = {
  data_to: "2026-12-09",
  period: { from: "2025-12-11", to: "2026-12-09" },
  markets: [
    { key: "retail", label: "Shopping & beauty", thin: false },
    { key: "news", label: "News & weather", thin: false },
    { key: "games", label: "Games", thin: false },
    { key: "finance", label: "Finance & business", thin: true },
  ],
  all: base(),
  by_market: {
    retail: base({ chars: { percentiles: pcts(30, 160), typical: 91 }, share: { emoji: 0.53, offer: 0.16, pct: 0.06, up_to: 0.04, code: 0.006, question: 0.07, personalised: 0.08 }, busiest_hour: 19, busiest_holds: false }),
    news: base({ chars: { percentiles: pcts(50, 135), typical: 107 }, share: { emoji: 0.001, offer: 0.03, pct: 0, up_to: 0, code: 0, question: 0.06, personalised: 0 }, emoji: {} }),
    games: base({ chars: { percentiles: pcts(25, 110), typical: 62 }, share: { emoji: 0.59, offer: 0.003, pct: 0.002, up_to: 0.001, code: 0, question: 0.13, personalised: 0.07 } }),
  },
};
const S = cleanBaselines(API);
const RE = bench.normalise({}).re;

test("cleanBaselines keeps markets, marks thin ones and drops malformed baselines", () => {
  assert.deepEqual(S.markets.map((m) => [m.key, m.thin]), [["retail", false], ["news", false], ["games", false], ["finance", true]]);
  assert.equal(S.by.finance, undefined);
  assert.equal(S.by.news.share.emoji, 0.001);
  const bad = cleanBaselines({ ...API, by_market: { ...API.by_market, games: { chars: { percentiles: [1, 2, 3] } } } });
  assert.equal(bad.markets.find((m) => m.key === "games").thin, true);
  assert.equal(cleanBaselines({ markets: [] }), null);
  assert.equal(cleanBaselines(null), null);
});

test("cdfFromPercentiles is monotone and reads the table", () => {
  const P = pcts(20, 220);
  const c = cdfFromPercentiles(P);
  assert.equal(c[0], 0);
  assert.equal(c[19], 0);
  assert.equal(c[220], 1);
  assert.ok(Math.abs(c[120] - 0.5) < 0.01);
  for (let i = 1; i < c.length; i++) assert.ok(c[i] >= c[i - 1]);
});

test("pickMarket: a linked or stored choice beats the guess; a low-confidence guess means All markets", () => {
  const markets = S.markets;
  const sure = { market: "news", confidence: "high", suggestions: ["news"] };
  const unsure = { market: null, confidence: "low", suggestions: ["retail", "games"] };
  assert.deepEqual(pickMarket({ urlKey: "games", storedKey: "retail", guess: sure, markets }), { key: "games", why: "choice" });
  assert.deepEqual(pickMarket({ urlKey: null, storedKey: "retail", guess: sure, markets }), { key: "retail", why: "choice" });
  assert.deepEqual(pickMarket({ urlKey: null, storedKey: null, guess: sure, markets }), { key: "news", why: "guess" });
  assert.deepEqual(pickMarket({ urlKey: null, storedKey: null, guess: unsure, markets }), { key: ALL, why: "unsure" });
  assert.deepEqual(pickMarket({ urlKey: null, storedKey: null, guess: null, markets }), { key: ALL, why: "unsure" });
  // unknown keys in the URL or storage are ignored; "all" is a valid choice
  assert.deepEqual(pickMarket({ urlKey: "nope", storedKey: "all", guess: sure, markets }), { key: ALL, why: "choice" });
});

test("switching market recomputes every comparison with that market's baseline and wording", () => {
  const t = "Black Friday is here", b = "20% off all coats, today only 🔥";
  const g = (key) => grade(marketBench(S, key, RE, "Dec 2025 to Dec 2026").B, t, b, "19:00");
  const retail = g("retail"), news = g("news"), games = g("games");
  const row = (r, k) => r.rows.find((x) => x.key === k);
  assert.match(row(retail, "len").head, /of pushes from apps in Shopping & beauty\.$/);
  assert.match(row(news, "len").head, /of pushes from apps in News & weather\.$/);
  assert.match(row(retail, "emoji").head, /^Uses an emoji, like 53% of pushes from apps in Shopping & beauty\.$/);
  assert.match(row(news, "emoji").head, /^Uses an emoji, like under 1% of pushes from apps in News & weather\.$/);
  assert.match(row(games, "emoji").head, /like 59% of pushes from apps in Games/);
  assert.match(row(retail, "offerany").head, /^Names a price, % off or code \(20% off\), like 16% of/);
  assert.match(row(news, "offerany").head, /like 3% of pushes from apps in News & weather/);
  assert.match(row(retail, "question").head, /^No question\. 7% of pushes from apps in Shopping & beauty do\.$/);
  assert.match(row(games, "question").head, /^No question\. 13% of/);
  // send hour: retail's busiest hour does not hold, news's does
  assert.match(row(retail, "hour").sub, /no single hour stands out/);
  assert.equal(row(news, "hour").sub, "The busiest hour is 11:00.");
  // typical length follows the market
  assert.match(row(news, "len").sub, /A typical push from apps in News & weather is about 93\.$/);
  assert.match(row(games, "len").sub, /about 68\.$/);
  // no retail wording anywhere in a market comparison
  for (const r of [retail, news, games]) {
    const text = JSON.stringify(r.rows) + r.tip;
    assert.doesNotMatch(text, /retail/i);
  }
});

test("a thin market compares with all markets and says so; All markets reads 'every market'", () => {
  const m = marketBench(S, "finance", RE, "");
  assert.equal(m.thin, true);
  assert.equal(m.used, ALL);
  assert.equal(m.B.share.emoji, 0.36);
  assert.equal(m.B.what, "pushes from apps in every market");
  const a = marketBench(S, ALL, RE, "");
  assert.equal(a.thin, false);
  const r = grade(a.B, "Hello", "Your weekly update is here", "");
  assert.match(r.rows.find((x) => x.key === "emoji").head, /pushes from apps in every market/);
});

test("the personalised row has no market share (another definition) but stays with the data contract off", () => {
  const r = grade(marketBench(S, "retail", RE, "").B, "Welcome back", "Your basket is waiting", "", undefined, { contract: false });
  const p = r.rows.find((x) => x.key === "pers");
  assert.ok(p && !("fill" in p));
  // outward data contract (default on): personalised failed validation, so no row
  const on = grade(marketBench(S, "retail", RE, "").B, "Welcome back", "Your basket is waiting", "");
  assert.equal(on.rows.find((x) => x.key === "pers"), undefined);
});

test("the Grade page's retail file keeps its wording", () => {
  const B = bench.normalise({ metrics: { emoji: { share_any: 0.7 }, discount_named: { share: 0.3 } } });
  const r = grade(B, "Sale", "20% off 🔥", "");
  assert.match(r.rows.find((x) => x.key === "emoji").head, /retail pushes/);
  assert.ok(r.rows.find((x) => x.key === "pct"));
  assert.equal(r.rows.find((x) => x.key === "offerany"), undefined);
});

test("fetchBaselines and guessMarket: clean answers parse; errors, 404 and timeouts give null", async () => {
  let sent;
  const ok = (d) => async (url, init) => {
    sent = { url, init };
    return { ok: true, json: async () => d };
  };
  const s = await fetchBaselines({ base: "https://api", fetchImpl: ok(API) });
  assert.equal(sent.url, "https://api/web/tools/check/baselines");
  assert.equal(s.markets.length, 4);
  const g = await guessMarket("T", "x".repeat(500), { base: "https://api", fetchImpl: ok({ market: "news", confidence: "high", suggestions: [{ key: "news", label: "News & weather" }] }) });
  assert.equal(sent.url, "https://api/web/tools/check/market");
  assert.equal(sent.init.headers["Content-Type"], "text/plain");
  assert.equal(JSON.parse(sent.init.body).body.length, 300);
  assert.deepEqual(g, { market: "news", confidence: "high", suggestions: ["news"] });
  const low = await guessMarket("T", "B", { base: "https://api", fetchImpl: ok({ market: null, confidence: "low", suggestions: [{ key: "retail" }] }) });
  assert.deepEqual(low, { market: null, confidence: "low", suggestions: ["retail"] });
  assert.equal(await guessMarket("T", "B", { base: "https://api", fetchImpl: async () => ({ ok: false, status: 404 }) }), null);
  assert.equal(await fetchBaselines({ base: "https://api", fetchImpl: async () => { throw new Error("net"); } }), null);
  const slow = () => new Promise(() => {});
  assert.equal(await guessMarket("T", "B", { base: "https://api", fetchImpl: slow, timeoutMs: 20 }), null);
});

test("fetchSimilar sends the market and reports when the API could not apply it", async () => {
  let body;
  const f = (d) => async (url, init) => {
    body = JSON.parse(init.body);
    return { ok: true, json: async () => d };
  };
  const ROW = { brand: "B", title: "t", text: "x", month: 1, year: 2024 };
  const r = await fetchSimilar("T", "B", { base: "https://api", fetchImpl: f({ results: [ROW], market_applied: true }), market: "games" });
  assert.equal(body.market, "games");
  assert.equal(r.marketApplied, true);
  const r2 = await fetchSimilar("T", "B", { base: "https://api", fetchImpl: f({ results: [ROW], market_applied: false }), market: "news" });
  assert.equal(r2.marketApplied, false);
  const empty = await fetchSimilar("T", "B", { base: "https://api", fetchImpl: f({ results: [], market_applied: true }), market: "games" });
  assert.deepEqual(empty.rows, []);
  const none = await fetchSimilar("T", "B", { base: "https://api", fetchImpl: f({ results: [] }) });
  assert.equal(none, null);
  await fetchSimilar("T", "B", { base: "https://api", fetchImpl: f({ results: [ROW] }) });
  assert.equal(body.market, undefined);
});
