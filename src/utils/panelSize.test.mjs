// Decision 47 (2026-12-14): never reveal how many apps or brands we track, to anyone, paying customers included.
// Pickers search the server (at most 8 matches, no total); rankings show a top 10 plus "your brands" bands; no page
// or constant carries a brand total.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { ARCHIVE, ARCHIVE_SCALE_LINE, ARCHIVE_TEXT, HOME_SCALE_LINE, SCALE_LINE } from "../constants.js";
import { brandBySlug, searchBrands } from "./brands.js";
import { exploreBrandByKey, searchExploreBrands } from "./explore.js";
import { archiveLabels } from "./siteNumbers.js";
import { SOP_TOTALS } from "./stateOfPush.js";

const META = { default_window: "8w", windows: { "8w": { markets: [{ key: "retail", label: "Shopping & beauty" }] } } };

function fakeFetch(body) {
  const calls = [];
  const f = async (url) => {
    calls.push(url);
    return { ok: true, json: async () => body };
  };
  f.calls = calls;
  return f;
}

test("brand pickers ask the server with the typed text, never for the whole list", async () => {
  const f = fakeFetch({ data: [{ name: "Zeta Shop", slug: "zeta-shop", market: "Shopping & beauty" }] });
  assert.deepEqual(await searchBrands("https://api", "  ", f), []);
  assert.equal(f.calls.length, 0);
  const hits = await searchBrands("https://api", "zet", f);
  assert.equal(f.calls[0], "https://api/web/brands?q=zet");
  assert.deepEqual(hits, [{ name: "Zeta Shop", slug: "zeta-shop", market: "Shopping & beauty" }]);
  const one = await brandBySlug("https://api", "zeta-shop", f);
  assert.equal(f.calls[1], "https://api/web/brands?slug=zeta-shop");
  assert.equal(one.name, "Zeta Shop");
  assert.equal(await brandBySlug("https://api", "nope", fakeFetch({ data: [] })), null);
});

test("Explore pickers search /web/explore/brands?q= and resolve one ?key=", async () => {
  const f = fakeFetch({ brands: [{ key: "temu", name: "Temu", market: "retail", icon: null }] });
  assert.deepEqual(await searchExploreBrands("https://api", META, "", { fetchImpl: f }), []);
  const hits = await searchExploreBrands("https://api", META, "te", { fetchImpl: f });
  assert.equal(f.calls[0], "https://api/web/explore/brands?q=te");
  assert.equal(hits[0].market, "Shopping & beauty");
  const one = await exploreBrandByKey("https://api", META, "temu", { fetchImpl: f });
  assert.equal(f.calls[1], "https://api/web/explore/brands?key=temu");
  assert.equal(one.slug, "temu");
});

test("no brand total in the site constants; the scale line is the approved one", () => {
  assert.equal("brands" in ARCHIVE, false);
  assert.equal("brands" in ARCHIVE_TEXT, false);
  assert.equal("brands" in archiveLabels(), false);
  assert.equal(SCALE_LINE, "brands across 45+ categories");
});

// Decision 47 (2026-12-14): the exact archive totals are retired; only the rounded floors are shown.
const EXACT_TOTALS = /680[,.]?147|680(\.\d)?k|\b47\s+(app\s+)?categor|1[,.]?170\b/i;

test("archive totals are the rounded floors only: 650k+ pushes, 45+ categories", () => {
  assert.deepEqual({ ...ARCHIVE_TEXT }, { pushes: "650k+", categories: "45+" });
  assert.deepEqual(archiveLabels(), { pushes: "650k+", markets: "45+" });
  assert.equal(SOP_TOTALS.pushes, "650k+");
  assert.equal(SOP_TOTALS.categories, "45+");
  // Audit 2026-12-29 R1: the outward size line carries no number (a year is fine).
  const noYear = (s) => s.replace(/\b20\d\d\b/g, "");
  assert.equal(/\d/.test(noYear(ARCHIVE_SCALE_LINE)), false, ARCHIVE_SCALE_LINE);
  assert.equal(/\d/.test(noYear(HOME_SCALE_LINE)), false, HOME_SCALE_LINE);
  assert.equal("pushes" in ARCHIVE, false);
  assert.equal("categories" in ARCHIVE, false);
  const shown = [ARCHIVE, ARCHIVE_TEXT, archiveLabels(), SOP_TOTALS, SCALE_LINE, ARCHIVE_SCALE_LINE].map((v) => JSON.stringify(v));
  for (const s of shown) {
    assert.equal(EXACT_TOTALS.test(s), false, s);
    assert.equal(/(^|[^\d.])47([^\d.]|$)/.test(s), false, s);
  }
});

function walk2(dir, out = []) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk2(p, out);
    else if (/\.(html|xml|txt|json|webmanifest)$/.test(n) && !n.startsWith("_") && !/tools[\\/]data/.test(p)) out.push(p);
  }
  return out;
}

function walk(dir, out = []) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(jsx?|mjs|html)$/.test(n) && !n.endsWith(".test.mjs")) out.push(p);
  }
  return out;
}

test("no page shows a brand total, a full ranking or a full brand list", () => {
  const root = new URL("../", import.meta.url);
  const files = walk(root.pathname.replace(/^\/([A-Za-z]:)/, "$1"));
  // The crawler-facing files outside src/: index.html and public/ (except the model/benchmark data JSON).
  const top = new URL("../../", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
  files.push(join(top, "index.html"));
  for (const f of walk2(join(top, "public"))) files.push(f);
  const bad = [];
  const rules = [
    [/1[,.]?170\b|1\.1k\+? brands/, "brand total"],
    [EXACT_TOTALS, "exact archive total"],
    [/Show the full ranking|full ranking with Watchlist|every brand ranked/, "full ranking"],
    [/\/web\/brands\?with_market|loadBrands\(|loadExploreBrands\(/, "full brand list"],
  ];
  for (const f of files) {
    const s = readFileSync(f, "utf8");
    for (const [re, what] of rules) if (re.test(s)) bad.push(`${f}: ${what}`);
  }
  assert.deepEqual(bad, []);
});

// ---------------------------------------------------------------- regression guard (fix/panel-size-guard, 2026-12-15)
import { RANK_CAP, shownRankRows } from "./explore.js";
import { MAX_LIST, scanDir, scanText } from "../../scripts/check_panel_size.mjs";

test("rankings never show more than the agreed caps: free 3, Watchlist 10, thin markets by shown_top", () => {
  const rows = Array.from({ length: 14 }, (_, i) => ({ key: `b${i}`, rank: i + 1 }));
  assert.deepEqual({ ...RANK_CAP }, { free: 3, paid: 10 });
  assert.equal(shownRankRows({ rows }, "free").length, 3);
  assert.equal(shownRankRows({ rows }, undefined).length, 3);
  assert.equal(shownRankRows({ rows }, "paid").length, 10);
  assert.equal(shownRankRows({ rows, shown_top: 5 }, "paid").length, 5);
  assert.equal(shownRankRows({ rows, shown_top: 5 }, "free").length, 3);
  assert.deepEqual(shownRankRows({ rows: [{ key: "x", rank: 37 }] }, "paid"), []);   // a deep rank gives the size away
  assert.deepEqual(shownRankRows(null, "paid"), []);
});

test("the page code never reads a brand, app or archive total from the API", () => {
  const root = new URL("../", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
  const bad = walk(root).filter((f) =>
    /\b(?:brand_count|total_brands|total_apps|apps_count|n_apps|total_markets|total_notifications)\b/.test(readFileSync(f, "utf8")));
  assert.deepEqual(bad, []);
});

test("no brand list ships in the source or public files (check_panel_size, also run on dist by npm run build)", () => {
  assert.equal(MAX_LIST, 8);
  const top = new URL("../../", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
  assert.deepEqual(scanDir(join(top, "public")), []);
  assert.deepEqual(scanDir(join(top, "src")).filter((h) => !h.file.endsWith(".test.mjs")), []);
  assert.equal(scanText(Array.from({ length: 9 }, (_, i) => `{"slug":"s${i}"}`).join(",")).length, 1);
});
