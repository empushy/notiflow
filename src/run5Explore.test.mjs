// Persona run 5 web, Explore side (REQUEST-2026-12-30-persona-run5-fixes items 4, 6, 7, 10, 16; flag RUN5_WEB).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { canonicalOptions, missingMarketTiles, withCanonSoon, pickerMarkets } from "./utils/marketList.js";
import {
  canonFilters, servedRangeText, noveltyNote, mentionSections, mentionSectorTabs, filterTypesBySector, defaultMentionSector, novelFallback,
} from "./utils/trending.js";
import { niceIndexAxis } from "./utils/explore.js";

const src = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

// The live /web/explore/markets answer, 30 Dec 2026 (trimmed).
const CANON = [
  { key: "retail", label: "Shopping & beauty", aliases: ["shopping"], push: { live: true, status: "live" }, email: { live: true, keys: ["retail"] }, live: true },
  { key: "news", label: "News & weather", aliases: [], push: { live: true, status: "live" }, email: { live: true, keys: ["news"] }, live: true },
  { key: "lifestyle", label: "Lifestyle & health", aliases: ["fitness", "health"], push: { live: true, status: "live" }, email: { live: true, keys: ["health", "lifestyle"] }, live: true },
  { key: "travel", label: "Travel & experiences", aliases: ["events", "experiences"], push: { live: false, status: "tracked", status_line: "Brands tracked on push; market figures start once enough brands have history" }, email: { live: true, keys: ["travel"] }, live: true },
  { key: "finance", label: "Finance", aliases: [], push: { live: false, status: "tracked", status_line: "Brands tracked on push; market figures start once enough brands have history" }, email: { live: true, keys: ["finance"] }, live: true },
  { key: "sports", label: "Sport", aliases: ["sport"], push: { live: false, status: "tracked", status_line: "Brands tracked on push; market figures start once enough brands have history" }, email: { live: true, keys: ["sports"] }, live: true },
  { key: "web", label: "Web push", aliases: [], push: { live: true }, email: { live: false }, live: true },
];

test("item 4: canonical options keep every market, soon where the channel has no figures, web dropped", () => {
  const push = canonicalOptions(CANON, { channel: "push" });
  assert.deepEqual(push.map((o) => o.key), ["retail", "news", "lifestyle", "travel", "finance", "sports"]);
  assert.deepEqual(push.filter((o) => o.soon).map((o) => o.label), ["Travel & experiences", "Finance", "Sport"]);
  assert.match(push.find((o) => o.key === "travel").status_line, /Brands tracked on push/);
  assert.equal(canonicalOptions(CANON, { channel: "email" }).filter((o) => o.soon).length, 0);
  assert.deepEqual(canonicalOptions(null), []);
});

test("item 4: overview gets a coming-soon tile per market without push figures, email link where live", () => {
  const tiles = missingMarketTiles([{ key: "retail" }, { key: "news" }, { key: "lifestyle" }, { key: "web" }], CANON);
  assert.deepEqual(tiles.map((t) => t.label), ["Travel & experiences", "Finance", "Sport"]);
  assert.ok(tiles.every((t) => t.email_live));
  assert.ok(tiles.every((t) => !Object.values(t).some((v) => typeof v === "number")), "no figures on coming-soon tiles");
  assert.deepEqual(missingMarketTiles([], null), []);
});

test("item 4: pickers append the canonical soon markets, web stays last; no canon = unchanged", () => {
  const base = pickerMarkets(["retail", "news", "lifestyle", "games", "web"]);
  const out = withCanonSoon(base, CANON);
  assert.deepEqual(out.filter((o) => o.soon).map((o) => o.key), ["travel", "finance", "sports"]);
  assert.equal(out[out.length - 1].key, "web");
  assert.deepEqual(withCanonSoon(base, null), base);
});

test("item 4: Trending and Mentions list the same canonical sectors, the build's missing ones as coming soon", () => {
  const trending = canonFilters({ sectors: [{ key: "news" }, { key: "retail" }, { key: "travel", label: "Travel, food & auto" }, { key: "other" }] }, CANON, { soon: true });
  const mentions = canonFilters({ sectors: [{ key: "news" }, { key: "retail" }, { key: "health" }, { key: "finance" }, { key: "sport" }] }, CANON, { soon: true });
  const keys = (f) => f.sectors.map((s) => s.label);
  assert.deepEqual(keys(trending), keys(mentions));
  assert.deepEqual(keys(trending), ["Shopping & beauty", "News & weather", "Lifestyle & health", "Travel & experiences", "Finance", "Sport"]);
  assert.ok(trending.sectors.find((s) => s.label === "Finance").soon);
  assert.ok(!mentions.sectors.find((s) => s.label === "Finance").soon);
  // without the flag the old behaviour: only what the build has
  assert.equal(canonFilters({ sectors: [{ key: "news" }] }, CANON).sectors.length, 1);
});

test("item 6: the range is the picked look-back, not the novelty span", () => {
  const data = {
    period: { start: "2026-11-02", end: "2026-12-27" }, novelty_window_weeks: 8,
    filters: { window: "week", windows: [{ key: "week", start: "2026-12-21", end: "2026-12-27" }, { key: "day", start: "2026-12-16", end: "2026-12-29" }] },
  };
  assert.equal(servedRangeText(data, "week"), "Last week: 21 Dec to 27 Dec 2026");
  assert.equal(servedRangeText({ ...data, filters: { ...data.filters, window: "day" } }, "day"), "Last 14 days: 16 Dec to 29 Dec 2026");
  assert.equal(servedRangeText({ period: { start: "2026-12-21", end: "2026-12-27" } }), "Last week: 21 Dec to 27 Dec 2026");
  assert.match(noveltyNote(data), /8 weeks before/);
  assert.equal(noveltyNote({}), "");
});

test("item 7: one section per name, fading out of Most named, every row tagged", () => {
  const g = {
    top: [{ entity_id: "Q1", label: "Donald Trump", status: "fading" }, { entity_id: "Q2", label: "Catherine Connolly", status: "rising" }, { entity_id: "Q3", label: "Europe" }],
    rising: [{ entity_id: "Q2", label: "Catherine Connolly", status: "rising" }, { entity_id: "Q4", label: "Lebanon", status: "rising" }],
  };
  const s = mentionSections(g);
  assert.deepEqual(s.top.map((e) => e.label), ["Catherine Connolly", "Europe"]);
  assert.deepEqual(s.rising.map((e) => e.label), ["Lebanon"]);
  assert.deepEqual(s.past.map((e) => e.label), ["Donald Trump"]);
  assert.ok([...s.top, ...s.rising].every((e) => e.status), "every row has a tag");
  assert.equal(s.top.find((e) => e.label === "Europe").status_label, "Steady");
  const ids = [...s.top, ...s.rising].map((e) => e.entity_id);
  assert.equal(new Set(ids).size, ids.length);
});

test("item 7: sector tabs from the rows, default = the visitor's saved market", () => {
  const types = [
    { key: "person", top: [{ entity_id: "Q1", sectors: ["news"] }], rising: [] },
    { key: "brand", top: [{ entity_id: "Q9", sectors: ["retail", "other"] }], rising: [{ entity_id: "Q8", sectors: ["health"] }] },
  ];
  const tabs = mentionSectorTabs(types, CANON);
  assert.deepEqual(tabs.map((t) => t.key), ["retail", "news", "lifestyle"]);
  assert.equal(defaultMentionSector(tabs, ["shopping"], CANON), "retail");
  assert.equal(defaultMentionSector(tabs, ["fitness"], CANON), "lifestyle");
  assert.equal(defaultMentionSector(tabs, ["games"], CANON), "all");
  assert.equal(defaultMentionSector(tabs, [], CANON), "all");
  const retail = filterTypesBySector(types, "retail", CANON);
  assert.deepEqual(retail.map((g) => g.top.length), [0, 1]);
  assert.equal(filterTypesBySector(types, "all", CANON), types);
});

test("item 10: an empty New tab shows Breaking out from the same answer, else the rising terms, else nothing", () => {
  const view = { key: "new", status: "new" };
  const fromSame = novelFallback(view, { items: [{ concept_id: "c1", status: "breaking_out" }] }, null);
  assert.equal(fromSame.kind, "concept");
  assert.match(fromSame.line, /No brand-new concepts this week/);
  const fromRising = novelFallback(view, { items: [] }, { items: [{ term_id: "a", status: "seasonal" }, { term_id: "b", status: "rising" }] });
  assert.equal(fromRising.kind, "term");
  assert.deepEqual(fromRising.rows.map((r) => r.term_id), ["b"]);
  assert.equal(novelFallback(view, { items: [] }, { items: [{ term_id: "a", status: "seasonal" }] }), null);
});

test("item 16: even, round index ticks from 0", () => {
  assert.deepEqual(niceIndexAxis([{ index: 140 }]).ticks, [0, 50, 100, 150]);
  assert.deepEqual(niceIndexAxis([{ index: 260 }, { index: null }]).ticks, [0, 100, 200, 300]);
  for (const max of [60, 105, 149, 151, 199, 330, 700]) {
    const { ticks, domain } = niceIndexAxis([{ index: max }]);
    const steps = new Set(ticks.slice(1).map((t, i) => t - ticks[i]));
    assert.equal(steps.size, 1, `even steps for ${max}`);
    assert.equal(ticks[0], 0);
    assert.ok(domain[1] >= max && domain[1] > 100);
    assert.ok(ticks.length <= 5);
  }
});

test("pages wire the run 5 helpers behind RUN5_WEB", () => {
  const sections = src("./components/explore/Sections.jsx");
  assert.match(sections, /missingMarketTiles\(d\.markets, canon\)/);
  assert.match(sections, /Email figures live/);
  assert.match(sections, /not built per market yet/);
  const page = src("./pages/explore/ExploreTrending.jsx");
  // run 6: the "(coming soon)" / "(not enough yet)" option text moved to utils/trending optionText
  for (const k of ["servedRangeText", "mentionSections", "mentionSectorTabs", "novelFallback", "optionText(", "Past their peak"]) assert.ok(page.includes(k), k);
  assert.match(src("./components/explore/FilterBar.jsx"), /withCanonSoon\(pickerMarkets\(markets\), canon\)/);
  assert.match(src("./components/explore/MarketTeaser.jsx"), /niceIndexAxis\(rows\)/);
});

test("api contract s10: fading[] joins Past their peak once; lookback weeks feed the note", async () => {
  const { mentionSections, noveltyNote } = await import("./utils/trending.js");
  const out = mentionSections({ top: [{ entity_id: "a", status: "fading" }, { entity_id: "b" }], rising: [], fading: [{ entity_id: "a", status: "fading" }, { entity_id: "c", status: "fading" }] });
  assert.deepEqual(out.past.map((e) => e.entity_id), ["a", "c"]);
  assert.deepEqual(out.top.map((e) => e.entity_id), ["b"]);
  assert.match(noveltyNote({ lookback: { weeks: 8 } }), /8 weeks/);
});
