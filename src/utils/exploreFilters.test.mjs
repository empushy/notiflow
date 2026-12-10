// Explore filter clarity (Kieran via coordinator, 2026-12-10): no silent non-responses, disabled filters say why,
// one summary line, and signed-out visitors get all markets + the default window only.
import test from "node:test";
import assert from "node:assert/strict";
import {
  CARDS, FILTER_KEYS, TAB_FILTERS, cardScope, defaultFilters, filterSummary, isDefaultFilters, lockedOption, needsAccount, openFilters,
} from "./explore.js";

const META = {
  default_window: "8w",
  windows: {
    "2w": { markets: [{ key: "retail", label: "Shopping & beauty" }] },
    "8w": { markets: [{ key: "retail", label: "Shopping & beauty" }, { key: "news", label: "News & weather" }] },
  },
};
const F = (o = {}) => ({ ...defaultFilters(META), ...o });

test("every tab has every filter either applying or disabled with a reason; the window always applies", () => {
  for (const [tab, applies] of Object.entries(TAB_FILTERS)) {
    for (const f of FILTER_KEYS) {
      const v = applies[f];
      assert.ok(v === true || (typeof v === "string" && v.length > 10), `${tab}.${f}`);
    }
    assert.equal(applies.window, true, tab);
  }
  assert.match(TAB_FILTERS.rankings.brand, /Rankings are per market; brand doesn't apply/);
});

test("every card responds to each filter its tab applies, or states a fixed scope for it", () => {
  assert.deepEqual(Object.keys(CARDS).sort(), Object.keys(TAB_FILTERS).sort());
  for (const [tab, cards] of Object.entries(CARDS)) {
    for (const [card, def] of Object.entries(cards)) {
      for (const f of FILTER_KEYS) {
        if (TAB_FILTERS[tab][f] !== true) continue;
        const ok = def.responds.includes(f) || (typeof def.fixed?.[f] === "string" && def.fixed[f].length > 0);
        assert.ok(ok, `${tab}/${card} is silent on ${f}`);
      }
      assert.ok(def.responds.includes("window"), `${tab}/${card} ignores the window`);
    }
  }
});

test("each card's scope line names what it shows, including the fixed parts", () => {
  const ctx = (o, brandName = "") => ({ filters: F(o), meta: META, brandName });
  assert.equal(cardScope("overview", "tiles", ctx({ compare: false })), "All markets · last 8 weeks");
  assert.equal(cardScope("overview", "tiles", ctx({ market: "retail", brand: "shein" }, "SHEIN")),
    "All markets, with Shopping & beauty · last 8 weeks · vs same weeks last year · SHEIN under each figure");
  assert.equal(cardScope("overview", "markets", ctx({ market: "retail" })), "Shopping & beauty highlighted · last 8 weeks · no year-ago line");
  assert.equal(cardScope("overview", "findings", ctx({ brand: "shein" }, "SHEIN")), "All markets · last 8 weeks · always against last year · all brands");
  assert.equal(cardScope("when", "heat", ctx({ market: "retail", brand: "shein", compare: false }, "SHEIN")),
    "Shopping & beauty · last 8 weeks · all brands in the market");
  assert.equal(cardScope("tone", "families", ctx({ brand: "shein", compare: false }, "SHEIN")), "All markets · last 8 weeks · dot: SHEIN");
  assert.equal(cardScope("rankings", "tables", ctx({ market: "news", brand: "shein" }, "SHEIN")), "News & weather · last 8 weeks");
  assert.equal(cardScope("compare", "table", ctx({ market: "news" })), "Last 8 weeks");
  for (const [tab, cards] of Object.entries(CARDS))
    for (const card of Object.keys(cards)) assert.ok(cardScope(tab, card, ctx({ brand: "x" }, "X")).length > 5, `${tab}/${card}`);
});

test("one summary line under the bar", () => {
  assert.equal(filterSummary("overview", F({ market: "retail", brand: "shein" }), META, "SHEIN"),
    "Showing: Shopping & beauty · SHEIN vs its market · last 8 weeks vs same weeks last year");
  assert.equal(filterSummary("rankings", F({ market: "retail", brand: "shein" }), META, "SHEIN"), "Showing: Shopping & beauty · last 8 weeks");
  assert.equal(filterSummary("compare", F({ compare: true }), META), "Showing: the brands you pick, each against its own market · last 8 weeks");
  assert.ok(isDefaultFilters(F(), META));
  assert.ok(!isDefaultFilters(F({ compare: false }), META));
});

test("signed out: all markets and the default window only; everything else is locked", () => {
  assert.equal(needsAccount(F(), META), false);
  assert.equal(needsAccount(F({ compare: false }), META), false);
  for (const o of [{ market: "retail" }, { window: "2w" }, { brand: "shein" }]) assert.equal(needsAccount(F(o), META), true, JSON.stringify(o));
  assert.deepEqual(openFilters(F({ market: "retail", window: "2w", brand: "shein", compare: false }), META), F({ compare: false }));
  assert.equal(lockedOption("market", "all", META, true), false);
  assert.equal(lockedOption("market", "retail", META, true), true);
  assert.equal(lockedOption("window", "8w", META, true), false);
  assert.equal(lockedOption("window", "2w", META, true), true);
  assert.equal(lockedOption("brand", null, META, true), true);
  for (const k of ["market", "window", "brand"]) assert.equal(lockedOption(k, "retail", META, false), false, k);
});
