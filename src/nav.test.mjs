import { test } from "node:test";
import assert from "node:assert/strict";
import { ACCOUNT_NAV, MAIN_NAV, accountNav, brandSlug, exploreTabs, movedTarget, sectionOf } from "./nav.js";
import { filterBrands, normaliseBrands, OTHER_MARKET } from "./utils/brands.js";

test("main nav is Watch, Explore, Check only, each with one purpose line", () => {
  assert.deepEqual(MAIN_NAV.map((s) => s.label), ["Watch", "Explore", "Check"]);
  for (const s of MAIN_NAV) assert.ok(s.purpose && s.purpose.split(/[.!?]\s/).length <= 2, s.label);
});

test("account menu holds billing, keys, pricing and the free tools", () => {
  const labels = ACCOUNT_NAV.map((i) => i.label);
  for (const l of ["Plan & billing", "API keys", "Pricing", "Free tools"]) assert.ok(labels.includes(l), l);
  assert.equal(accountNav({ METHODOLOGY: false }).some((i) => i.to === "/methodology"), false);
  // 7 rows (6 links + log out) at 44 px each fit a 390 x 844 phone below the header.
  assert.ok((ACCOUNT_NAV.length + 1) * 44 + 80 < 844);
});

test("sections match their sub-pages", () => {
  assert.equal(sectionOf("/watch/acme")?.label, "Watch");
  assert.equal(sectionOf("/explore/tone")?.label, "Explore");
  assert.equal(sectionOf("/"), null);                 // "/" is the landing, no section
  assert.equal(sectionOf("/tools/decoder")?.label, "Check");
  assert.equal(sectionOf("/settings/billing"), null);
  assert.equal(sectionOf("/watchers"), null);
});

test("signed out, only Overview and When are open (decision 36)", () => {
  const open = exploreTabs({}).filter((t) => !t.account).map((t) => t.to);
  assert.deepEqual(open, ["/explore", "/explore/when"]);
  assert.deepEqual(exploreTabs({}).filter((t) => t.account).map((t) => t.account), ["tone", "rankings", "compare", "search"]);
});

test("campaigns tab only with its flag", () => {
  assert.equal(exploreTabs({}).some((t) => t.label === "Campaigns"), false);
  assert.equal(exploreTabs({ CAMPAIGN_INSIGHTS: true }).some((t) => t.label === "Campaigns"), true);
});

test("old routes land on their new homes", () => {
  assert.equal(movedTarget("/home"), "/watch");
  assert.equal(movedTarget("/watchlist"), "/watch");
  assert.equal(movedTarget("/watchlist/harbour-and-pine"), "/watch/harbour-and-pine");
  assert.equal(movedTarget("/brand-insights", "?brand=Harbour%20%26%20Pine"), "/watch/harbour-and-pine");
  assert.equal(movedTarget("/brand-insights"), "/watch/brands");
  assert.equal(movedTarget("/search", "?q=sale"), "/explore/search?q=sale");
  assert.equal(movedTarget("/tools"), "/check");
  assert.equal(movedTarget("/elsewhere"), null);
});

test("brand slugs", () => {
  assert.equal(brandSlug("Harbour & Pine"), "harbour-and-pine");
  assert.equal(brandSlug("  Café Néo! "), "cafe-neo");
});

test("brand picker never lists everything and groups by market", () => {
  const brands = normaliseBrands({
    data: [
      { name: "Tern Outdoor", market: "Shopping & beauty" },
      { name: "Kestrel Sports", market: "Shopping & beauty" },
      { name: "Lantern TV", market: "Entertainment & video" },
      "Plain Name",
    ],
  });
  assert.equal(brands.find((b) => b.name === "Plain Name").market, OTHER_MARKET);
  assert.deepEqual(filterBrands(brands, ""), []);
  const g = filterBrands(brands, "te");
  assert.deepEqual(g.map((x) => x.market), ["Shopping & beauty", "Entertainment & video"]);
  assert.equal(g[0].items[0].name, "Tern Outdoor"); // starts with the query, ranked first
  assert.equal(filterBrands(brands, "te", { exclude: ["tern-outdoor"] })[0].items[0].name, "Lantern TV");
  const many = normaliseBrands({ data: Array.from({ length: 100 }, (_, i) => `Brand ${i}`) });
  const capped = filterBrands(many, "brand");
  assert.ok(capped.reduce((n, x) => n + x.items.length, 0) <= 8);
});

test("sidebar groups: Watch, Explore, Tools, Account; every row has a one-line hint", async () => {
  const { navGroups } = await import("./nav.js");
  const g = navGroups({});
  assert.deepEqual(g.map((x) => x.label), ["Watch", "Explore", "Tools", "Account"]);
  for (const it of g.flatMap((x) => x.items)) {
    assert.ok(it.hint && it.hint.length <= 32 && !/[.!?]\s/.test(it.hint), it.label + ": " + it.hint);
  }
  // locked Explore rows keep their account key (signed-out lock); Campaigns only with its flag
  assert.deepEqual(g[1].items.filter((i) => i.account).map((i) => i.account), ["tone", "rankings", "compare", "search"]);
  assert.equal(navGroups({ CAMPAIGN_INSIGHTS: true })[1].items.some((i) => i.to === "/campaign-insights"), true);
  assert.equal(navGroups({ METHODOLOGY: false })[3].items.some((i) => i.to === "/methodology"), false);
});

test("exactly one sidebar row is current for every route", async () => {
  const { navGroups, activeNavItem } = await import("./nav.js");
  const g = navGroups({ CAMPAIGN_INSIGHTS: true });
  const cases = {
    "/watch": "/watch",
    "/watch/": "/watch",
    "/watch/brands": "/watch/brands",
    "/watch/harbour-and-pine": "/watch/brands",
    "/explore": "/explore",
    "/explore/when": "/explore/when",
    "/explore/search?q=sale": "/explore/search",
    "/campaign-insights": "/campaign-insights",
    "/check": "/check",
    "/tools/grade": "/check",
    "/settings/billing": "/settings/billing",
    "/settings/api-keys": "/settings/api-keys",
    "/pricing": "/pricing",
    "/": null,
    "/about": null,
  };
  for (const [path, want] of Object.entries(cases)) assert.equal(activeNavItem(g, path), want, path);
});
