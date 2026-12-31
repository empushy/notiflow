// node --test src/utils/trending.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import * as T from "./trending.js";
import * as flags from "../flags.js";
import { GUIDE_ITEMS, TREND_GUIDE_ITEMS, liveGuideItems } from "../content/guide.js";
import { EXPLORE_TABS, exploreTabs, navGroups } from "../nav.js";

test("flags TRENDING and MENTIONS are on by default (Kieran 2026-12-30 00:45; 0 = off)", () => {
  assert.equal(flags.TRENDING, true);
  assert.equal(flags.MENTIONS, true);
  assert.ok(flags.DEFAULT_ON.includes("TRENDING") && flags.DEFAULT_ON.includes("MENTIONS"));
  const src = readFileSync(new URL("../flags.js", import.meta.url), "utf8");
  assert.match(src, /export const TRENDING = onByDefault\(\(\) => import\.meta\.env\.VITE_FEATURE_TRENDING\);/);
  assert.match(src, /export const MENTIONS = onByDefault\(\(\) => import\.meta\.env\.VITE_FEATURE_MENTIONS\);/);
});

test("the tabs show only with their flags", () => {
  const off = exploreTabs({}).map((t) => t.to);
  assert.ok(!off.includes("/explore/trending") && !off.includes("/explore/mentions"));
  const on = exploreTabs({ TRENDING: true, MENTIONS: true }).map((t) => t.to);
  assert.ok(on.includes("/explore/trending") && on.includes("/explore/mentions"));
  const items = navGroups({ TRENDING: true }).find((g) => g.label === "Explore").items;
  assert.equal(items.find((i) => i.to === "/explore/trending").icon, "trending");
  assert.ok(EXPLORE_TABS.every((t) => t.hint));
});

test("routes are flag-gated", () => {
  const src = readFileSync(new URL("../routes.jsx", import.meta.url), "utf8");
  for (const p of ["/explore/trending", "/explore/trending/:id"]) assert.match(src, new RegExp(`path: "${p}", flag: TRENDING`));
  for (const p of ["/explore/mentions", "/explore/mentions/:id"]) assert.match(src, new RegExp(`path: "${p}", flag: MENTIONS`));
});

test("filters round-trip through the URL; defaults left out", () => {
  const f = T.readTrendFilters("?window=day&market=gb&channel=email&sector=retail&junk=1");
  assert.deepEqual(f, { window: "day", market: "GB", channel: "email", sector: "retail", type: "all" });
  assert.equal(T.writeTrendFilters(f), "?window=day&market=GB&channel=email&sector=retail");
  assert.equal(T.writeTrendFilters(T.readTrendFilters("")), "");
  assert.equal(T.isDefaultView(T.readTrendFilters("")), true);
  assert.equal(T.isDefaultView(T.readTrendFilters("?type=person")), false);
  assert.deepEqual(T.listParams(f), { window: "day", market: "GB", channel: "email", sector: "retail" });
});

test("shares, growth and lift read as words, never counts", () => {
  assert.equal(T.pctText(1.84), "1.8%");
  assert.equal(T.pctText(0.04), "<0.1%");
  assert.equal(T.pctText(12.4), "12%");
  assert.equal(T.growthText(640), "6.4x its usual share");
  assert.equal(T.growthText(140), "Up 40%");
  assert.equal(T.growthText(null), "New");
  assert.equal(T.liftText(670), "6.7x its market");
  assert.equal(T.dayText("2026-12-19"), "19 Dec");
  assert.equal(T.periodText({ start: "2026-12-21", end: "2026-12-27" }), "21 Dec to 27 Dec 2026");
  assert.deepEqual(T.sparkRows([10, null, 100]), [{ index: 10 }, { index: null }, { index: 100 }]);
  assert.deepEqual(T.namesOf(["GB", "XX"], [{ key: "GB", label: "United Kingdom" }]), ["United Kingdom", "XX"]);
  assert.equal(T.listJoin(["a", "b", "c"]), "a, b and c");
  assert.equal(T.entityHref("nf:eras-tour"), "/explore/mentions/nf%3Aeras-tour");
});

test("watchTrend: 404 / 403 draw nothing, other failures throw", async () => {
  const fake = (status, body = {}) => async () => ({ status, ok: status === 200, json: async () => body });
  assert.equal(await T.watchTrend("", "trending", "shop-a", { fetchImpl: fake(404) }), null);
  assert.equal(await T.watchTrend("", "trending", "shop-a", { fetchImpl: fake(403) }), null);
  assert.deepEqual(await T.watchTrend("", "mentions", "shop-a", { fetchImpl: fake(200, { entities: [] }) }), { entities: [] });
  await assert.rejects(T.watchTrend("", "trending", "shop-a", { fetchImpl: fake(503) }));
});

test("outward copy: what, how and value; no counts, panel, capture or Dublin", () => {
  const copy = [...Object.values(T.INTRO), ...TREND_GUIDE_ITEMS.flatMap((g) => [g.what, g.how, g.value, g.example, g.plan]),
    ...Object.values(T.STATUS_HINT)];
  const bad = /\b\d+\s*(?:brands|apps|senders|messages|pushes|notifications)\b|panel|device|phone|emulator|collect|observ|dublin|click|open rate|tap rate/i;
  for (const s of copy) assert.doesNotMatch(s, bad, s);
  for (const g of TREND_GUIDE_ITEMS) for (const k of ["id", "title", "to", "plan", "what", "how", "value", "example"]) assert.ok(g[k], `${g.id}.${k}`);
  assert.ok(T.INTRO.trending.length < 260 && T.INTRO.mentions.length < 260);
  assert.equal(TREND_GUIDE_ITEMS.length, 4);   // + trending-weeks (docs request 30 Dec)
  assert.ok(TREND_GUIDE_ITEMS.every((x) => GUIDE_ITEMS.includes(x)), "listed with the flags on (on by default)");
  assert.ok(!("GUIDE" in T), "no GUIDE export (the name is the flag)");
});

test("novelty first: New is the default view, then Breaking out, then the rising / seasonal list", () => {
  assert.deepEqual(T.VIEWS.map((v) => v.key), ["new", "breaking", "trending"]);
  assert.equal(T.readView("").key, "new");
  assert.equal(T.readView("?view=breaking").status, "breaking_out");
  assert.equal(T.readView("?view=junk").key, "new");
  assert.equal(T.viewHref("/explore/trending", "new", T.readTrendFilters("?market=GB")), "/explore/trending?market=GB");
  assert.equal(T.viewHref("/explore/trending", "breaking", T.readTrendFilters("")), "/explore/trending?view=breaking");
  assert.equal(T.isDefaultView(T.readTrendFilters("?view=breaking")), true);      // a view is not a filter
  assert.equal(T.weeksAgoText(3), "3 weeks ago");
  assert.equal(T.weeksAgoText(0), "this week");
  assert.ok(T.STATUS_TONE.breaking_out && T.STATUS_HINT.breaking_out);
  assert.match(T.INTRO.trending, /never used before/i);
  const g = TREND_GUIDE_ITEMS.find((x) => x.id === "explore-trending");
  assert.match(g.what, /^Concepts brands have never used/);
});

test("switched on by default, shown only once the API serves a build", async () => {
  // No novelty build: only the rising / seasonal list, no view tabs; the default request comes back as tab trending.
  assert.deepEqual(T.liveViews(["trending"]).map((v) => v.key), ["trending"]);
  assert.deepEqual(T.liveViews(undefined).map((v) => v.key), ["trending"]);
  assert.deepEqual(T.liveViews(["new", "trending"]).map((v) => v.key), ["new", "breaking", "trending"]);
  assert.equal(T.shownView(T.readView(""), { tab: "trending", tabs: ["trending"] }).key, "trending");
  assert.equal(T.shownView(T.readView("?view=breaking"), { tab: "trending", tabs: ["trending"] }).key, "trending");
  assert.equal(T.shownView(T.readView("?view=breaking"), { tab: "new", tabs: ["new", "trending"] }).key, "breaking");
  // 503 (no build) and 404 (off at the API) send the list to /explore.
  assert.equal(T.featureGone({ status: 503 }), true);
  assert.equal(T.featureGone(new Error("explore /web/explore/trending 404")), true);
  assert.equal(T.featureGone({ status: 401 }), false);
  // The probe: true only on a 200 with a body; errors, 503 and no API URL are false; one request per kind.
  T.resetTrendLive();
  let calls = 0;
  const ok = async () => { calls += 1; return { ok: true, json: async () => ({ items: [] }) }; };
  assert.equal(await T.probeTrendLive("https://api.x", "trending", ok), true);
  assert.equal(await T.probeTrendLive("https://api.x", "trending", ok), true);
  assert.equal(calls, 1);
  assert.equal(await T.probeTrendLive("https://api.x", "mentions", async () => ({ ok: false, status: 503 })), false);
  T.resetTrendLive();
  assert.equal(await T.probeTrendLive("https://api.x", "trending", async () => { throw new Error("offline"); }), false);
  assert.equal(await T.probeTrendLive("", "trending", ok), false);
  // The guide drops the entries until the build is served.
  const items = [{ id: "explore-overview" }, { id: "explore-trending" }, { id: "explore-mentions" }, { id: "watchlist-terms" }];
  assert.deepEqual(liveGuideItems(items, { trending: false, mentions: false }).map((x) => x.id), ["explore-overview"]);
  assert.deepEqual(liveGuideItems(items, { trending: true, mentions: false }).map((x) => x.id), ["explore-overview", "explore-trending", "watchlist-terms"]);
});

test("Mentions names only the types it serves", () => {
  const data = { type_labels: { person: "People", product: "Products", place: "Places", brand: "Brands" },
    types: [{ key: "brand", top: [{}] }, { key: "person", top: [{}] }, { key: "place", rising: [{}] }, { key: "product", top: [] }] };
  assert.deepEqual(T.mentionTypes(data), ["person", "place", "brand"]);
  assert.match(T.mentionsIntro(T.mentionTypes(data)), /^The people, places and brands brands name/);
  assert.equal(T.mentionsLine(T.mentionTypes(data)), "People, places and brands in brand messages.");
  assert.deepEqual(T.mentionTypes({ type_labels: { person: "People", place: "Places" }, types: [] }), ["person", "place"]);
  for (const s of [T.INTRO.mentions, T.mentionsIntro([]), T.mentionsLine([])]) assert.doesNotMatch(s, /event|product/i);
  // run 6 item 21: Events were released on 30 Dec (mn-span-2 passed), so the guide names them; products are still held
  assert.doesNotMatch(TREND_GUIDE_ITEMS.find((g) => g.id === "explore-mentions").what, /product/i);
});

test("pickers: full country names; sectors from the canonical market list", async () => {
  const filters = { markets: [{ key: "GB", label: "United Kingdom" }, { key: "GR", label: "GR" }, { key: "KR" }],
    sectors: [{ key: "retail", label: "Retail" }, { key: "health", label: "Health" }, { key: "fitness", label: "Fitness" },
      { key: "sports", label: "Sports" }, { key: "other", label: "Other" }] };
  const canon = [{ key: "retail", label: "Shopping & beauty", aliases: ["shopping"] },
    { key: "lifestyle", label: "Lifestyle & health", aliases: ["fitness", "health", "wellness"] },
    { key: "sport", label: "Sport", aliases: ["sports"] }, { key: "news", label: "News & weather", aliases: [] }];
  const out = T.canonFilters(filters, canon);
  assert.deepEqual(out.markets.map((m) => m.label), ["United Kingdom", "Greece", "South Korea"]);
  // one option per canonical market the build has, in the canonical order, sending the build's key
  assert.deepEqual(out.sectors, [{ key: "retail", label: "Shopping & beauty" }, { key: "fitness", label: "Lifestyle & health" },
    { key: "sports", label: "Sport" }]);
  const names = Object.fromEntries(out.sector_names.map((s) => [s.key, s.label]));
  assert.equal(names.health, "Lifestyle & health");
  assert.equal(names.other, "Other");
  // list not loaded: the build's sectors under the shared names
  assert.deepEqual(T.canonFilters(filters, null).sectors.map((s) => s.label), ["Shopping & beauty", "Lifestyle & health", "Lifestyle & health", "Sport", "Other"]); // run 4 one market list: sports reads Sport
  assert.deepEqual(T.namesOf(["IE", "retail"], []), ["Ireland", "retail"]);
  T.resetCanonMarkets();
  let calls = 0;
  const ok = async () => { calls += 1; return { ok: true, json: async () => ({ markets: canon }) }; };
  assert.equal((await T.loadCanonMarkets("https://api.x", ok)).length, 4);
  await T.loadCanonMarkets("https://api.x", ok);
  assert.equal(calls, 1);
  T.resetCanonMarkets();
  assert.equal(await T.loadCanonMarkets("https://api.x", async () => ({ ok: false })), null);
});
