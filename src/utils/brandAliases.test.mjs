// node --test src/utils/brandAliases.test.mjs
import test from "node:test";
import assert from "node:assert/strict";

import { aliasTargets, brandKey, brandNames, canonicalName, dedupeBrands, foldName, isAlias, resolveQuery, searchWithAliases } from "./brandAliases.js";

test("Penneys resolves to Primark, in any case or with its web address", () => {
  for (const t of ["Penneys", "penneys", " PENNEYS ", "penneys.ie", "Penneys IE"]) assert.equal(canonicalName(t), "Primark", t);
  assert.equal(resolveQuery("Penneys"), "Primark");
  assert.equal(isAlias("penneys"), true);
  assert.equal(resolveQuery("Zara"), "Zara");
  assert.equal(canonicalName("Zara"), null);
});

test("Irish Times and The Irish Times are one brand", () => {
  assert.equal(canonicalName("Irish Times"), "The Irish Times");
  assert.equal(canonicalName("the irish times"), "The Irish Times");
  assert.equal(brandKey("Irish Times"), brandKey("The Irish Times"));
  assert.deepEqual(brandNames("Irish Times"), ["The Irish Times", "Irish Times"]);
  assert.deepEqual(brandNames("Zara"), ["Zara"]);
  assert.equal(isAlias("Irish Times"), false);
});

test("dedupeBrands keeps one row per brand, the canonical spelling in the first one's place", () => {
  const rows = [
    { name: "Irish Times", slug: "irish-times" },
    { name: "Zara", slug: "zara" },
    { name: "The Irish Times", slug: "the-irish-times" },
  ];
  assert.deepEqual(dedupeBrands(rows).map((r) => r.slug), ["the-irish-times", "zara"]);
  assert.deepEqual(dedupeBrands(["Irish Times", "The Irish Times", "Boots"]), ["The Irish Times", "Boots"]);
  assert.deepEqual(dedupeBrands(null), []);
});

test("aliasTargets finds Primark while Penneys is still being typed, from 3 letters", () => {
  assert.deepEqual(aliasTargets("pe"), []);
  assert.deepEqual(aliasTargets("pen"), ["Primark"]);
  assert.deepEqual(aliasTargets("Penney"), ["Primark"]);
  assert.deepEqual(aliasTargets("primark"), []);
  assert.deepEqual(aliasTargets("irish t"), ["The Irish Times"]);
});

test("searchWithAliases merges the alias target first and drops duplicate spellings", async () => {
  const db = {
    pen: [{ name: "Penn Station Deli", slug: "penn" }],
    primark: [{ name: "Primark", slug: "primark" }, { name: "Primark Outlet", slug: "primark-outlet" }],
    irish: [{ name: "Irish Times", slug: "irish-times" }, { name: "The Irish Times", slug: "the-irish-times" }, { name: "Irish Independent", slug: "ii" }],
  };
  const search = async (t) => db[foldName(t)] || [];
  assert.deepEqual((await searchWithAliases(search, "pen")).map((r) => r.slug), ["primark", "penn"]);
  assert.deepEqual((await searchWithAliases(search, "irish")).map((r) => r.slug), ["the-irish-times", "ii"]);
  assert.deepEqual((await searchWithAliases(search, "zz")).map((r) => r.slug), []);
});

test("an alias lookup that fails never breaks the typed search", async () => {
  const search = async (t) => {
    if (foldName(t) === "primark") throw new Error("down");
    return [{ name: "Penn", slug: "penn" }];
  };
  assert.deepEqual((await searchWithAliases(search, "penneys")).map((r) => r.slug), ["penn"]);
});
