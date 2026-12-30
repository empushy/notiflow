// node --test src/utils/marketList.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { ALL_MARKETS_LABEL, MARKETS, emailSectorOptions, isComingSoon, listedMarketsView, marketEntry, marketName, pickerMarkets, selectableKeys } from "./marketList.js";
import { marketLabel } from "./explore.js";

const META_8W = [
  { key: "books", label: "Books & comics" }, { key: "games", label: "Games" }, { key: "lifestyle", label: "Lifestyle" },
  { key: "news", label: "News & weather" }, { key: "retail", label: "Shopping & beauty" },
  { key: "streaming", label: "Entertainment & video" }, { key: "web", label: "Web push (browser)" },
];

test("one list: names, order, short-drama tag, live where the API lists them", () => {
  assert.deepEqual(MARKETS.map((m) => m.key), ["retail", "streaming", "news", "books", "games", "lifestyle"]);
  assert.equal(marketName("retail"), "Shopping & beauty");
  assert.equal(marketName("RETAIL"), "Shopping & beauty");
  assert.equal(marketName("all"), ALL_MARKETS_LABEL);
  assert.equal(marketName("health"), "Lifestyle & health");
  assert.equal(marketName("fitness"), "Lifestyle & health");
  assert.equal(marketName("lifestyle"), "Lifestyle & health");
  assert.equal(marketName("web"), "Web push");
  assert.equal(marketName("travel", "Travel"), "Travel & experiences");   // run 4: the one list's name
  assert.equal(marketName("experiences"), "Travel & experiences");
  assert.equal(marketName("nope", "Nope"), "Nope");             // unknown keys keep the caller's label
  assert.equal(marketEntry("streaming").tag, "Short drama");
  // persona re-run 2026-12-29: Games and Health & fitness are built for push; nothing is held back by the list itself
  assert.ok(!isComingSoon("games") && !isComingSoon("lifestyle") && !isComingSoon("health"));
  assert.ok(!isComingSoon("retail") && !isComingSoon("nope"));
});

test("picker options follow the API's markets, the ones it lacks disabled and last, web at the end", () => {
  const opts = pickerMarkets(META_8W);
  assert.deepEqual(opts.map((o) => [o.key, o.soon]), [
    ["retail", false], ["streaming", false], ["news", false], ["books", false], ["games", false], ["lifestyle", false], ["web", false],
  ]);
  assert.deepEqual(selectableKeys(opts), ["retail", "streaming", "news", "books", "games", "lifestyle", "web"]);
  assert.equal(opts.find((o) => o.key === "lifestyle").label, "Lifestyle & health");
  assert.equal(opts.find((o) => o.key === "streaming").tag, "Short drama");
  // a market the API lacks in this window is left out; coming soon is still listed (disabled)
  const two = pickerMarkets([{ key: "retail", label: "x" }, { key: "news", label: "y" }]);
  assert.deepEqual(two.map((o) => o.key), ["retail", "news", "games", "lifestyle"]);
  assert.equal(two[0].label, "Shopping & beauty");              // the list's name, not the API's
  // unknown API markets keep their label, before coming soon
  assert.deepEqual(pickerMarkets(["retail", { key: "travel", label: "Travel" }]).map((o) => o.label), ["Shopping & beauty", "Travel", "Games", "Lifestyle & health"]);
  assert.ok(two.find((o) => o.key === "games").soon);
  // flag off: every API market is a live option, nothing added
  assert.deepEqual(pickerMarkets(META_8W, { soon: false }).filter((o) => o.soon), []);
  assert.ok(pickerMarkets(META_8W, { soon: false }).some((o) => o.key === "games"));
  // no list: every live market, then the API-driven ones as coming soon
  assert.deepEqual(pickerMarkets(null).map((o) => [o.key, o.soon]), [["retail", false], ["streaming", false], ["news", false], ["books", false], ["games", true], ["lifestyle", true]]);
  // health and lifestyle are one market
  assert.equal(pickerMarkets(["lifestyle", "health"]).filter((o) => o.label === "Lifestyle & health").length, 1);
  assert.equal(pickerMarkets(["health"]).find((o) => o.label === "Lifestyle & health").soon, false);
});

test("the list carries names and status only: no counts or sizes", () => {
  for (const m of MARKETS) assert.deepEqual(Object.keys(m).filter((k) => !["key", "label", "status", "tag", "aliases"].includes(k)), [], m.key);
  const src = readFileSync(new URL("./marketList.js", import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, "");
  assert.doesNotMatch(src, /\d+\s*(apps|brands|pushes)\b/i);
});

test("pickers use the one list", () => {
  const read = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
  for (const f of ["../components/explore/FilterBar.jsx", "../components/watch/MarketWeek.jsx", "../components/tools/SectorSwitch.jsx"])
    assert.match(read(f), /pickerMarkets\(/, f);
  for (const f of ["../components/watch/ComingUp.jsx", "../pages/check/Check.jsx", "../pages/Methodology.jsx", "../pages/watch/Watch.jsx", "./watchlist.js"])
    assert.match(read(f), /marketName\(/, f);
  assert.match(read("../pages/tools/SendTimes.jsx"), /<SectorSwitch /);
  assert.match(read("../pages/tools/RetailCalendar.jsx"), /<SectorSwitch /);
});

test("Explore answers show the list's names and keep the API's games and health markets", () => {
  const d = { tiles: { emoji: { value: 0.4 } }, markets: META_8W.map((m) => ({ ...m, emoji: 0.5 })), findings: [{ market: "games", text: "g" }, { market: "retail", text: "r" }] };
  const v = listedMarketsView(d);
  assert.deepEqual(v.markets.map((m) => m.label), ["Books & comics", "Games", "Lifestyle & health", "News & weather", "Shopping & beauty", "Entertainment & video", "Web push"]);
  assert.deepEqual(v.findings.map((f) => f.market), ["games", "retail"]);
  assert.equal(v.tiles, d.tiles);
  assert.equal(d.markets.length, 7);                                // the answer itself is untouched
  assert.equal(listedMarketsView(null), null);
  const meta = { windows: { "8w": { markets: META_8W } } };
  assert.equal(marketLabel(meta, "8w", "lifestyle"), "Lifestyle & health");
  assert.equal(marketLabel(meta, "8w", "web"), "Web push");
  assert.equal(marketLabel(meta, "8w", "all"), "All markets");
});

test("Explore > Email names and orders shared markets like push (persona re-run item 10)", () => {
  const names = { retail: "Shopping & beauty", news: "News & weather", finance: "Finance", games: "Games", health: "Health & fitness", lifestyle: "Lifestyle", streaming: "Entertainment & video", books: "Books & comics" };
  const opts = emailSectorOptions(names);
  assert.deepEqual(opts.map((o) => o.key), ["retail", "streaming", "news", "books", "games", "lifestyle", "health", "finance"]);
  assert.equal(opts.find((o) => o.key === "health").label, "Health & fitness");
  assert.equal(opts.find((o) => o.key === "lifestyle").label, "Lifestyle");
  const read = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
  assert.match(read("../pages/explore/ExploreEmail.jsx"), /emailSectorOptions\(/);
});
