// Guards for the 29 Dec audit items C2 (search coverage, request on a miss, aliases) and B (free-account markers).
// node --test src/searchCoverage.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { coverageHref, searchTerm } from "./utils/searchMiss.js";
import { filterBrands } from "./utils/brands.js";
import { askToAdd } from "./utils/coverage.js";
import { SEARCH_COVERAGE, COVERAGE_CHECK } from "./flags.js";

const src = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const code = (p) => src(p).replace(/^\s*\/\/.*$/gm, "");

test("searchTerm turns a push search into a brand name; coverageHref links the coverage check", () => {
  assert.equal(searchTerm('"Penneys"'), "Penneys");
  assert.equal(searchTerm("sale*  boots"), "sale boots");
  assert.equal(searchTerm("*"), "");
  assert.equal(searchTerm("x".repeat(100)).length, 80);
  assert.equal(coverageHref("Wonder box"), "/coverage?q=Wonder%20box");
  assert.equal(coverageHref("*"), "/coverage");
});

test("SEARCH_COVERAGE is on by default and needs the coverage page", () => {
  assert.equal(SEARCH_COVERAGE, true);
  assert.equal(COVERAGE_CHECK, true);
  assert.match(src("./flags.js"), /SEARCH_COVERAGE = COVERAGE_CHECK && onByDefault\(\(\) => import\.meta\.env\.VITE_FEATURE_SEARCH_COVERAGE\)/);
});

test("filterBrands keeps an alias hit that does not contain the letters, first", () => {
  const groups = filterBrands([{ name: "Penn Deli", slug: "penn", market: "Travel & food" }, { name: "Primark", slug: "primark", market: "Shopping & beauty", alias: true }], "penn");
  assert.deepEqual(groups.flatMap((g) => g.items.map((b) => b.slug)), ["primark", "penn"]);
});

test("a request from Search goes to the coverage request endpoint with page=search", async () => {
  const seen = [];
  const fetchImpl = async (url, init) => {
    seen.push({ url, body: JSON.parse(init.body) });
    return { ok: true, json: async () => ({ ok: true }) };
  };
  await askToAdd("https://api", { brand: "Wonderbox", market: "IE", query: "wonderbox", page: "search" }, fetchImpl);
  assert.equal(seen[0].url, "https://api/web/coverage/request");
  assert.deepEqual(seen[0].body, { brand: "Wonderbox", market: "IE", consent: false, query: "wonderbox", page: "search" });
});

test("Search: a miss offers the coverage check and 'Request this brand' behind SEARCH_COVERAGE; aliases applied", () => {
  const s = code("./pages/Search.jsx");
  assert.match(s, /SEARCH_COVERAGE && \(/);
  assert.match(s, /<AskToAdd initial=\{missTerm\} page="search"/);
  assert.match(s, /Request this brand/);
  assert.match(s, /coverageHref\(missTerm\)/);
  assert.match(s, /isAlias\(query\) \? canonicalName\(query\)/);
  assert.match(s, /brandKey\(notif\.displayAppName/);
  // signed out, the gate's next step is the open coverage check
  assert.match(code("./pages/explore/Explore.jsx"), /to: "\/coverage", label: "Check which brands we track"/);
});

test("needsAccount marks the pages a signed-out visitor can't open", async () => {
  const { needsAccount } = await import("./utils/gated.js");
  for (const p of ["/explore/tone", "/explore/rankings", "/explore/compare", "/explore/search?q=x", "/watch/brands", "/watch/zara",
    "/settings/billing", "/campaign-insights", "/email-senders"]) assert.equal(needsAccount(p), true, p);
  for (const p of ["/explore", "/explore/when", "/watch", "/watch/", "/coverage?q=x", "/pricing", "/methodology", "/check", "/explore/email", ""])
    assert.equal(needsAccount(p), false, p);
});

test("command palette: signed out, gated results carry the Free account tag; a brand miss offers coverage", () => {
  const s = code("./components/layout/CommandPalette.jsx");
  assert.match(s, /const locked = signedOut && needsAccount\(it\.to\)/);
  assert.match(s, /\{locked && <FreeAccountTag/);
  assert.match(s, /SEARCH_COVERAGE && text\.length >= 2 && brandsFor === text && !brands\.length && !out\.length/);
  assert.match(s, /searchWithAliases\(/);
});

test("coverage and pickers: no counts, totals or browse-all; the brand page link is marked when signed out", () => {
  for (const f of ["./pages/Coverage.jsx", "./components/coverage/AskToAdd.jsx", "./components/ui/BrandCombobox.jsx", "./pages/Search.jsx", "./utils/brandAliases.js"]) {
    const s = code(f);
    assert.doesNotMatch(s, /brands tracked|\bN brands\b|browse all|see all brands|show all brands|\d+\s*(apps|brands)\b/i, f);
    assert.doesNotMatch(s, /\bDublin\b|desktop/i, f);
  }
  const cov = code("./pages/Coverage.jsx");
  // run 3 item 6: with BRAND_PREVIEW the brand page opens signed out as a preview, so the tag is only shown with the flag off
  assert.match(cov, /\{signedOut && (!BRAND_PREVIEW && )?<FreeAccountTag \/>\}/);
  assert.match(cov, /free account needed/);
  assert.match(cov, /canonicalName\(v\) \|\| v/);
  assert.match(code("./components/ui/BrandCombobox.jsx"), /searchWithAliases\(search, text\)/);
  assert.match(code("./components/explore/SignUpGate.jsx"), /export const FREE_ACCOUNT = "Free account";/);
});
