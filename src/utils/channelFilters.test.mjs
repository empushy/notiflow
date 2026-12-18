import { test } from "node:test";
import assert from "node:assert/strict";
import { apiQuery, isDefaultShared, normMarket, notAppliedLine, readShared, writeShared } from "./channelFilters.js";

const D = { sector: "all", market: "all", language: "all", window: "8w", brand: "", segment: "consumer_commercial" };

test("the five shared filters read the same way as the API (channel_filters.py)", () => {
  assert.deepEqual(readShared(""), D);
  assert.deepEqual(readShared("?sector=Retail&market=uk&language=fr-BE&window=12w&brand=Example-Brand"),
    { sector: "retail", market: "GB", language: "fr", window: "12w", brand: "example-brand", segment: "consumer_commercial" });
  assert.deepEqual(readShared("?sector=Bad Key!&market=FRA&language=french&window=3w&brand=%3Cx%3E"), D);
  assert.equal(readShared("?market=FR", { markets: ["all", "ES"] }).market, "all");
  assert.equal(readShared("?sector=news", { sectors: ["retail"] }).sector, "all");
  assert.equal(normMarket("el"), "GR");
});

test("URL keeps only non-default values, in one order; the API gets every set value", () => {
  assert.equal(writeShared(D), "");
  const f = { brand: "example-brand", window: "4w", market: "FR", sector: "retail", language: "fr", segment: "consumer_commercial" };
  assert.equal(writeShared(f), "?sector=retail&market=FR&language=fr&window=4w&brand=example-brand");
  assert.deepEqual(readShared(writeShared(f)), f);
  assert.equal(apiQuery(D), "window=8w&segment=consumer_commercial");
  assert.equal(apiQuery({ ...D, segment: "all" }), "window=8w&segment=all");
  assert.ok(isDefaultShared(D) && !isDefaultShared({ ...D, brand: "x" }) && isDefaultShared({}));
  assert.ok(!isDefaultShared({ ...D, segment: "b2b" }));
  for (const seg of ["b2b", "all"]) {
    assert.equal(writeShared({ ...D, segment: seg }), `?segment=${seg}`);
    assert.equal(readShared(`?segment=${seg}`).segment, seg);
  }
  assert.equal(readShared("?segment=unlisted").segment, "consumer_commercial");  // only listed kinds are sent
});

test("filters a channel cannot cut are named, not hidden", () => {
  assert.equal(notAppliedLine({ not_applied: [] }), "");
  assert.equal(notAppliedLine({ not_applied: [{ filter: "market", reason: "push Explore is built per sector" }] }),
    "Market not applied: push Explore is built per sector.");
});
