// node --test src/utils/countries.test.mjs
import test from "node:test";
import assert from "node:assert/strict";

import { COUNTRY_LABELS, countryLabel } from "./countries.js";
import { COUNTRY_NAMES, countryName } from "./channelFilters.js";
import { pushCountries } from "./explore.js";

test("every code the pickers showed bare has a full name", () => {
  for (const [k, v] of Object.entries({ GR: "Greece", RO: "Romania", RU: "Russia", KR: "South Korea", HU: "Hungary", TR: "Turkey", VN: "Vietnam" }))
    assert.equal(countryLabel(k), v);
  assert.equal(countryLabel("uk"), "United Kingdom");
  assert.equal(countryLabel("EL"), "Greece");
  assert.equal(countryLabel("GR", "GR"), "Greece");             // the shared map wins over a bare API label
  assert.equal(countryLabel("QQ", "Somewhere"), "Somewhere");
  assert.equal(countryLabel("QQ"), "QQ");
  assert.ok(Object.keys(COUNTRY_LABELS).length >= 249);
  assert.ok(Object.keys(COUNTRY_LABELS).every((k) => /^[A-Z]{2}$/.test(k)));
});

test("one map: channel filters and Explore countries read it", () => {
  assert.equal(COUNTRY_NAMES, COUNTRY_LABELS);
  assert.equal(countryName("HU"), "Hungary");
  assert.deepEqual(pushCountries({ countries: [{ key: "RO", label: "RO" }, "VN"] }), [{ key: "RO", label: "Romania" }, { key: "VN", label: "Vietnam" }]);
});
