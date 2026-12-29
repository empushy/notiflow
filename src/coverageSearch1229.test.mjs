// Persona re-run 2026-12-29 item 1 (S1): Ctrl+K and Search read /web/coverage/search, the /coverage source, and fall
// back to the local list while the route 404s.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { coverageResults, searchCoverage } from "./utils/coverage.js";
import { COVERAGE_SEARCH } from "./flags.js";

const reply = (status, body) => async () => ({ ok: status >= 200 && status < 300, status, json: async () => body });

const PRIMARK = {
  name: "Primark", slug: "primark", key: "primark", market: { key: "retail", label: "Shopping & beauty" },
  channels: [{ channel: "mobile_push", label: "Mobile push", since: "2026-12", since_label: "December 2026", thin_history: true }],
  thin_history: true,
  history: { thin_history: true, line: "Tracked · thin history (since December 2026) · market view used until 23 Feb 2027" },
};
const WONDERBOX = {
  name: "Wonderbox", slug: "wonderbox", key: null, market: null,
  channels: [{ channel: "email", label: "Email", since: "2026-12", since_label: "December 2026", thin_history: true }],
  history: { thin_history: false, line: "Tracked since December 2026" },
};

test("flag on by default", () => assert.equal(COVERAGE_SEARCH, true));

test("searchCoverage: answer parsed; 404, errors and short text give null (fallback)", async () => {
  const body = { brands: [PRIMARK], alias_of: "Primark", miss: null };
  assert.deepEqual(await searchCoverage("https://x", "Penneys", reply(200, body)), body);
  assert.equal(await searchCoverage("https://x", "Penneys", reply(404, {})), null);
  assert.equal(await searchCoverage("https://x", "Penneys", reply(500, {})), null);
  assert.equal(await searchCoverage("https://x", "Penneys", async () => { throw new Error("down"); }), null);
  assert.equal(await searchCoverage("https://x", "P", reply(200, body)), null);
  assert.equal(await searchCoverage("https://x", "Pe", reply(200, { nope: 1 })), null);
});

test("coverageResults: channel + since, alias, thin-history line, link", () => {
  const r = coverageResults({ brands: [PRIMARK, WONDERBOX], alias_of: "Primark", miss: null }, "Penneys");
  assert.equal(r.alias, "Penneys -> Primark");
  assert.equal(r.brands[0].channels, "Mobile push, since December 2026");
  assert.equal(r.brands[0].alias, "Penneys -> Primark");
  assert.match(r.brands[0].history, /^Tracked · thin history \(since December 2026\)/);
  assert.equal(r.brands[0].to, "/watch/primark");
  // email-only (key null): no push page, so /coverage; not thin: no history line
  assert.equal(r.brands[1].to, "/coverage?q=Wonderbox");
  assert.equal(r.brands[1].history, "");
  assert.equal(r.brands[1].alias, "");
  assert.equal(r.miss, null);
});

test("coverageResults: a miss in /coverage's words, with similar brands, never implying it is tracked", () => {
  const r = coverageResults(
    { brands: [], alias_of: null, miss: { found: false, query: "Homescapes", similar: [{ name: "Fishdom", slug: "fishdom", key: "fishdom" }, { name: "Township", slug: "township", key: null }] } },
    "Homescapes",
  );
  assert.equal(r.miss.headline, "We don't track Homescapes yet.");
  assert.deepEqual(r.miss.similar.map((s) => s.name), ["Fishdom", "Township"]);
  assert.equal(r.brands.length, 0);
  assert.deepEqual(coverageResults(null), { brands: [], alias: "", miss: null });
});

test("palette and Search use the coverage source, with the local list as fallback", () => {
  const cp = readFileSync(new URL("./components/layout/CommandPalette.jsx", import.meta.url), "utf8");
  assert.match(cp, /COVERAGE_SEARCH \? searchCoverage\(API_URL, text\)/);
  assert.match(cp, /if \(!body\) return local\(\)/);
  assert.match(cp, /searchWithAliases/);
  const s = readFileSync(new URL("./pages/Search.jsx", import.meta.url), "utf8");
  assert.match(s, /<CoverageLine term=\{missTerm\}( showSimilar=\{!COHORT\})? \/>/);
  const line = readFileSync(new URL("./components/coverage/CoverageLine.jsx", import.meta.url), "utf8");
  assert.match(line, /Similar brands we track:/);
});
