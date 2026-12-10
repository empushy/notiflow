// Offer spec 1 (promo code, discount named, headline % off): node --test src/utils/tools/offerSpec.test.mjs
// offer-spec-fixtures.json is a byte-for-byte copy of the shared fixture file (all cases are synthetic, written by
// hand); the API extractor runs the same file. Edit the master copy and re-copy, never this one alone.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { OFFER_SPEC, pushSignals } from "./pushSignals.js";

const FX = JSON.parse(fs.readFileSync(new URL("./offer-spec-fixtures.json", import.meta.url), "utf8"));

test("fixtures and detector are on the same spec", () => {
  assert.equal(FX.spec, OFFER_SPEC);
  assert.ok(FX.cases.length >= 50);
});

for (const c of FX.cases) {
  test(`${c.id} ${c.title ? `${c.title} | ` : ""}${c.body}`, () => {
    const s = pushSignals(c.title || "", c.body);
    assert.deepEqual(
      { promo_code: s.promo.found, discount: s.discount.named, headline_pct: s.discount.headlinePct },
      { promo_code: c.promo_code, discount: c.discount, headline_pct: c.headline_pct },
    );
  });
}
