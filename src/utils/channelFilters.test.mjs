import { test } from "node:test";
import assert from "node:assert/strict";
import { apiQuery, isDefaultShared, normMarket, notAppliedLine, readShared, writeShared } from "./channelFilters.js";

const D = { sector: "all", market: "all", language: "all", window: "8w", brand: "" };

test("the five shared filters read the same way as the API (channel_filters.py)", () => {
  assert.deepEqual(readShared(""), D);
  assert.deepEqual(readShared("?sector=Retail&market=uk&language=fr-BE&window=12w&brand=Example-Brand"),
    { sector: "retail", market: "GB", language: "fr", window: "12w", brand: "example-brand" });
  assert.deepEqual(readShared("?sector=Bad Key!&market=FRA&language=french&window=3w&brand=%3Cx%3E"), D);
  assert.equal(readShared("?market=FR", { markets: ["all", "ES"] }).market, "all");
  assert.equal(readShared("?sector=news", { sectors: ["retail"] }).sector, "all");
  assert.equal(normMarket("el"), "GR");
});

test("URL keeps only non-default values, in one order; the API gets every set value", () => {
  assert.equal(writeShared(D), "");
  const f = { brand: "example-brand", window: "4w", market: "FR", sector: "retail", language: "fr" };
  assert.equal(writeShared(f), "?sector=retail&market=FR&language=fr&window=4w&brand=example-brand");
  assert.deepEqual(readShared(writeShared(f)), f);
  assert.equal(apiQuery(D), "window=8w");
  assert.ok(isDefaultShared(D) && !isDefaultShared({ ...D, brand: "x" }) && isDefaultShared({}));
});

test("filters a channel cannot cut are named, not hidden", () => {
  assert.equal(notAppliedLine({ not_applied: [] }), "");
  assert.equal(notAppliedLine({ not_applied: [{ filter: "market", reason: "push Explore is built per sector" }] }),
    "Market not applied: push Explore is built per sector.");
});
