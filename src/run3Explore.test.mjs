// Persona run 3 (explore fork, 2026-12-29): brand previews, archive view, sector names, 12-month trend, country teasers.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { resolveMarketKey, sameMarket } from "./utils/marketList.js";
import { pushCountries, readFilters, sectorLinkState } from "./utils/explore.js";
import { gapRuns, indexDomain, lastIndex, longTrend } from "./utils/marketView.js";
import { archiveHref, brandHref, coverageResults, fetchArchive, fetchSampleEmail, slugQuery } from "./utils/coverage.js";
import { planMailto } from "./utils/pricingPlans.js";
import { fetchEmailView } from "./utils/emailDash.js";
import { ARCHIVE_VIEW, BRAND_PREVIEW, SIGNED_OUT_PREVIEWS } from "./flags.js";

const code = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const json = (body, status = 200) => async () => ({ ok: status < 400, status, json: async () => body });

const META = {
  default_window: "8w",
  windows: { "8w": { markets: [{ key: "lifestyle", label: "Lifestyle & health" }, { key: "games", label: "Games" }], countries: [{ key: "GB", label: "UK" }] } },
  countries: [],
};

test("run 3 flags are on", () => {
  assert.equal(BRAND_PREVIEW, true);
  assert.equal(ARCHIVE_VIEW, true);
  assert.equal(SIGNED_OUT_PREVIEWS, true);
});

test("item 12: fitness and health resolve to lifestyle, one market", () => {
  assert.equal(resolveMarketKey("fitness", ["lifestyle", "games"]), "lifestyle");
  assert.equal(resolveMarketKey("health", ["lifestyle"]), "lifestyle");
  assert.equal(resolveMarketKey("health", ["health", "lifestyle"]), "health"); // the API has it under its own key
  assert.equal(resolveMarketKey("games", ["games"]), "games");
  assert.equal(resolveMarketKey("nope", ["games"]), "nope");
  assert.ok(sameMarket("fitness", "lifestyle"));
  assert.ok(!sameMarket("games", "lifestyle"));
  assert.equal(readFilters("?sector=fitness", META).market, "lifestyle");
  assert.equal(readFilters("?sector=health", META).market, "lifestyle");
  assert.equal(sectorLinkState("fitness", readFilters("?sector=fitness", META)), sectorLinkState("lifestyle", readFilters("?sector=lifestyle", META)));
});

test("countries: a window's own list wins over the top-level one", () => {
  assert.deepEqual(pushCountries(META, "8w").map((c) => c.key), ["GB"]);
  assert.deepEqual(pushCountries(META), []);
  assert.equal(readFilters("?country=GB", META).country, "GB");
});

test("items 19/20: 12-month trend keeps gaps as null, axis floored at 0", () => {
  const weeks = Array.from({ length: 52 }, (_, i) => ({ week: `w${String(i).padStart(2, "0")}`, index: 20 + i }));
  weeks[10] = { week: "w10", withheld: "gap_in_data" };
  weeks[11] = { week: "w11", withheld: "too_few_apps" };
  weeks[0] = { week: "w00", withheld: "gap_in_data" }; // leading gap trimmed
  const rows = longTrend(weeks);
  assert.equal(rows[0].week, "w01");
  assert.equal(rows.find((r) => r.week === "w10").index, null);
  assert.deepEqual(gapRuns(rows), [{ from: "w09", to: "w12" }]);
  assert.equal(indexDomain([{ index: 3 }, { index: 120 }])[0], 0);
  assert.deepEqual(indexDomain([{ index: 85 }, { index: 120 }]), [70, 130]);
  assert.equal(lastIndex(rows), 71);
  assert.equal(longTrend(weeks.slice(0, 20)), null);
});

test("item 6: every tracked brand opens its brand page with BRAND_PREVIEW", () => {
  assert.equal(brandHref({ name: "Wonderbox", slug: "wonderbox", key: null }, { brandPages: true }), "/watch/wonderbox");
  assert.equal(brandHref({ name: "Wonderbox", slug: "wonderbox", key: null }), "/coverage?q=Wonderbox");
  assert.equal(brandHref({ name: "Zara", slug: "zara", key: "zara" }), "/watch/zara");
  const r = coverageResults({ brands: [{ name: "GetYourGuide", slug: "getyourguide", key: null }] }, "get", { brandPages: true });
  assert.ok(JSON.stringify(r).includes("/watch/getyourguide"));
  assert.equal(slugQuery("the-irish-times"), "the irish times");
  const cov = code("./pages/Coverage.jsx");
  assert.match(cov, /BRAND_PREVIEW \|\| a\.brand\.key !== null/);
  for (const f of ["./components/layout/CommandPalette.jsx", "./components/coverage/CoverageLine.jsx"]) assert.match(code(f), /brandPages: BRAND_PREVIEW/, f);
});

test("signed-out brand page: /watch/:slug is open with BRAND_PREVIEW and shows a preview before the wall", () => {
  const routes = code("./routes.jsx");
  assert.match(routes, /path: "\/watch\/:slug"[^}]*auth: !BRAND_PREVIEW/);
  assert.match(routes, /path: "\/archive\/:slug", flag: ARCHIVE_VIEW/);
  const w = code("./pages/watch/Watch.jsx");
  assert.match(w, /WatchBrandPreview/);
  assert.match(code("./components/watch/BrandPreview.jsx"), /PreviewGate/);
});

test("item 16: archive-only brands get the archive view and the EUR 400 report with the brand in the subject", async () => {
  const answer = { found: false, query: "Homescapes", archive: [{ channel: "mobile", label: "Mobile push", until: "2024-05" }], brand: { slug: "homescapes", name: "Homescapes" } };
  assert.equal(archiveHref(answer), "/archive/homescapes");
  assert.equal(archiveHref({ ...answer, archive: [] }), "");
  assert.equal(archiveHref({ ...answer, found: true }), "");
  const m = planMailto("report", "hello@empushy.com", ": Homescapes (archive)");
  assert.match(decodeURIComponent(m), /Homescapes \(archive\)/);
  assert.equal(planMailto("report", "a@b.c"), planMailto("report", "a@b.c", ""));
  assert.equal((await fetchArchive("https://x", "homescapes", json({ name: "Homescapes", weekdays: [] }))).name, "Homescapes");
  assert.equal(await fetchArchive("https://x", "homescapes", json({ error: "no" }, 404)), null);
  assert.equal(await fetchSampleEmail("https://x", "wonderbox", json({ ready: false })), null);
  assert.equal((await fetchSampleEmail("https://x", "wonderbox", json({ ready: true, busiest_hour: 9 }))).busiest_hour, 9);
  assert.match(code("./pages/Coverage.jsx"), /ARCHIVE_VIEW && archiveHref\(a\)/);
});

test("item 11 and Claire: email view uses a caller fetch uncached; country previews and gate labels exist", async () => {
  let calls = 0;
  const f = async () => { calls += 1; return { ok: true, status: 200, json: async () => ({ dayparts: [] }) }; };
  await fetchEmailView("https://x", "overview", {}, { fetchImpl: f });
  await fetchEmailView("https://x", "overview", {}, { fetchImpl: f });
  assert.equal(calls, 2);
  const e = code("./pages/explore/ExploreEmail.jsx");
  assert.match(e, /CountryPreview/);
  assert.match(e, /\(free account\)/);
  assert.match(e, /fromTeaser/);
});

test("run 3 pages keep the data rules", () => {
  for (const f of ["./pages/ArchiveView.jsx", "./components/watch/BrandPreview.jsx", "./components/explore/MarketTeaser.jsx", "./pages/explore/ExploreEmail.jsx"]) {
    const s = code(f).replace(/^\s*\/\/.*$/gm, "");
    assert.doesNotMatch(s, /\bDublin\b|desktop|not shown|withheld from|\d+\s*(apps|brands)\b|panel/i, f);
  }
});
