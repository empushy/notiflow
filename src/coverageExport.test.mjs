// node --test src/coverageExport.test.mjs
// REQUEST-2026-12-20 items 3 and 4: the coverage check page helpers, and the CSV export of chart and table views.
// Gates: both features default off; no counts or totals in any payload or export; signed out never gets per-brand
// tables or columns; outward wording (no capture words, no click or open rates).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import * as flags from "./flags.js";
import { ARCHIVE_NOTE, CONSENT_TEXT, MARKETS, archiveLines, archiveNote, askToAdd, channelLines, checkBrand, headline, requestErrorText, suggestBrands } from "./utils/coverage.js";
import { checkTable, dictionaryCsv, exportable, fileName, textOk, toCsv } from "./utils/csvExport.js";
import {
  brandStrip, compareTable, emailView, overviewMarkets, overviewTiles, rankingsTable, toneFamilies, toneWeekly, watchBrand,
  whenHeat, whenTiles, whenWeekday,
} from "./utils/exportViews.js";

const BANNED = /\b(?:phones?|devices?|emulators?|panels?|monitored|collectors?|observed|collection|dublin)\b|\bPi\b|\bclicks?\b|open rate/i;
const COUNTISH = /\b(?:count|totals?|number of|how many|volumes?)\b|\bN brands\b|\bbrands tracked\b/i;

test("coverage, CSV export and message export are default on since 2026-12-28 (\"0\" = off)", () => {
  for (const name of ["COVERAGE_CHECK", "CSV_EXPORT", "MESSAGE_EXPORT"]) {
    assert.equal(flags.FLAGS[name], true, name);
    assert.ok(flags.DEFAULT_ON.includes(name), name);
  }
  const routes = readFileSync(new URL("./routes.jsx", import.meta.url), "utf8");
  assert.match(routes, /path: "\/coverage", flag: COVERAGE_CHECK/);
});

// ------------------------------------------------------------------ coverage helpers
const YES = {
  query: "zara", found: true,
  brand: { name: "Zara", slug: "zara", channels: [
    { channel: "mobile_push", label: "Mobile push", since: "2025-02", since_label: "February 2025" },
    { channel: "email", label: "Email", since: "2026-12", since_label: "December 2026" }] },
};
const NO = { query: "Qwerty", found: false, did_you_mean: [{ name: "Zara", slug: "zara" }] };

test("coverage answers read as yes / no, channels and since when", () => {
  assert.equal(headline(YES), "Yes, we track Zara.");
  assert.deepEqual(channelLines(YES.brand), ["Mobile push, since February 2025", "Email, since December 2026"]);
  assert.equal(headline(NO), "We don't track Qwerty yet.");
});

// API COVERAGE_ARCHIVE_ENABLED (default off): a "no" for a brand with history but nothing recent.
const OLD = {
  query: "asos", found: false, did_you_mean: [], brand: { name: "ASOS", slug: "asos", channels: [] },
  archive: [{ channel: "mobile_push", label: "Mobile push", until: "2024-07", until_label: "July 2024" }],
};

test("coverage archive answer: history but nothing recent, only when the API sends it", () => {
  assert.equal(headline(OLD), "We have ASOS in our archive, but nothing recent.");
  assert.deepEqual(archiveLines(OLD), ["Mobile push, in our archive to July 2024"]);
  assert.deepEqual(archiveLines(NO), []);
  assert.deepEqual(archiveLines(YES), []);
  const page = readFileSync(new URL("./pages/Coverage.jsx", import.meta.url), "utf8");
  assert.match(page, /archiveLines\(a\)/);
  assert.ok(!BANNED.test(headline(OLD) + archiveLines(OLD).join(" ")));
});

test("coverage archive footnote: under a yes, only when the API sends archive_note (its archive flag)", () => {
  assert.equal(archiveNote(YES), "");                                   // flag off: the API sends no archive_note
  assert.equal(archiveNote({ ...YES, archive_note: true }), ARCHIVE_NOTE);
  assert.equal(ARCHIVE_NOTE, "Months are the first in our archive; some brands have gaps.");
  assert.equal(archiveNote({ ...OLD, archive_note: true }), "");        // a "no" shows last months, not first
  assert.equal(archiveNote({ ...YES, archive_note: "1" }), "");
  assert.equal(archiveNote(undefined), "");
  const page = readFileSync(new URL("./pages/Coverage.jsx", import.meta.url), "utf8");
  assert.match(page, /archiveNote\(a\) && <p/);
  assert.ok(!BANNED.test(ARCHIVE_NOTE) && !COUNTISH.test(ARCHIVE_NOTE));
});

// The coverage check's "since" months may never be earlier than the data card's first month per channel. The API
// builder clamps to the same months (api app/jobs/build_coverage.DATA_CARD_START, tested there); change both together.
test("data card start months match the coverage builder's floor", () => {
  const card = JSON.parse(readFileSync(new URL("./data/dataCard.json", import.meta.url), "utf8"));
  const from = Object.fromEntries(Object.entries(card.archive_spans).map(([k, v]) => [k, v.from]));
  assert.deepEqual(from, { "mobile push": "2020-10", "web push": "2025-01", email: "2026-12" });
  for (const c of YES.brand.channels) {
    const start = from[c.label.toLowerCase()];
    assert.ok(c.since >= start, `${c.label} since ${c.since} is before the data card start ${start}`);
  }
});

test("coverage fetches: check, at most 8 hints, and the add request body", async () => {
  const calls = [];
  const fake = (body, status = 200) => async (url, opts) => {
    calls.push({ url, opts });
    return { ok: status < 400, status, json: async () => body };
  };
  assert.deepEqual(await checkBrand("https://api", "zara.com/ie", fake(YES)), YES);
  assert.equal(calls.at(-1).url, "https://api/web/coverage/check?q=zara.com%2Fie");
  const many = { brands: Array.from({ length: 12 }, (_, i) => ({ name: `B${i}`, slug: `b${i}` })) };
  assert.equal((await suggestBrands("https://api", "", fake(many))).length, 8);
  await askToAdd("https://api", { brand: "Penneys", market: "IE", email: "a@b.ie", consent: true, query: "penneys" }, fake({ ok: true }, 201));
  const sent = JSON.parse(calls.at(-1).opts.body);
  assert.deepEqual(sent, { brand: "Penneys", market: "IE", email: "a@b.ie", consent: true, query: "penneys" });
  await assert.rejects(checkBrand("https://api", "x", fake({}, 429)), (e) => e.status === 429);
  assert.match(requestErrorText({ status: 400, code: "tick the consent box to leave your email" }), /Tick the box/);
});

test("coverage payload fixtures and page copy carry no counts and no capture wording", () => {
  const walk = (v, p = "$") => {
    if (typeof v === "number") assert.fail(`number at ${p}`);
    if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) {
      assert.ok(!/count|total|^n_|size|rank|pop/i.test(k), `count-like key ${k}`);
      walk(x, `${p}.${k}`);
    }
  };
  walk(YES);
  walk(NO);
  const page = readFileSync(new URL("./pages/Coverage.jsx", import.meta.url), "utf8");
  const copy = page.replace(/^\s*\/\/.*$/gm, "").replace(/className="[^"]*"/g, "");
  assert.doesNotMatch(copy, BANNED);
  assert.doesNotMatch(copy, COUNTISH);
  assert.doesNotMatch(CONSENT_TEXT, BANNED);
  assert.ok(MARKETS.length <= 20 && MARKETS.some(([k]) => k === "other"));
});

// ------------------------------------------------------------------ CSV export
const META_FAMILIES = (k) => ({ excitement: "Excitement & joy", urgency: "Urgency & alerts" }[k] || k);
const OVERVIEW = {
  tiles: { peak_hour: { holds: true, value: 10, year_ago: 11, year_ago_holds: true }, emoji: { value: 0.312, year_ago: 0.29 },
    offer: { value: 0.2 }, question: { value: 0.05 } },
  markets: [{ key: "retail", label: "Shopping & beauty", peak_hour: 10, emoji: 0.3, offer: 0.4, weekly_index: [{ week: "2026-12-07", value: 104 }] }],
};
const WHEN = { bins: Array.from({ length: 7 }, () => Array.from({ length: 24 }, (_, h) => (h > 8 && h < 20 ? 2 : 0))), weekday: [0.15, 0.15, 0.14, 0.14, 0.14, 0.14, 0.14],
  cadence: 1.234, chars: 72, quiet_share: 0.08 };
const TONE = { families: [{ key: "excitement", label: "Excitement & joy", share: 0.41 }, { key: "urgency", label: "Urgency & alerts", share: 0.22 }],
  weekly: [{ week: "2026-12-07", shares: { excitement: 0.4, urgency: 0.2 } }, { week: "2026-12-14", withheld: true }] };
const BRAND = { brand: { key: "zara", name: "Zara" }, figures: { per_day: 2.1, emoji: 0.3, offer: 0.5, question: 0.1, offer_depth: 30, peak_hour: 10, tone: { excitement: 0.5 } },
  market: { key: "retail", label: "Shopping & beauty", figures: { per_day: 1.4, emoji: 0.2, offer: 0.3, question: 0.05, offer_depth: 25, peak_hour: 11, tone: { excitement: 0.4 } } } };

function allTables() {
  return {
    overviewTiles: overviewTiles(OVERVIEW, { yago: true, marketName: "Shopping & beauty", mk: OVERVIEW.markets[0], brandName: "Zara", BF: BRAND.figures }),
    overviewMarkets: overviewMarkets(OVERVIEW),
    whenHeat: whenHeat(WHEN),
    whenWeekday: whenWeekday(WHEN, { tick: WHEN.weekday, tickLabel: "All markets" }),
    whenTiles: whenTiles(WHEN, { BF: BRAND.figures, brandName: "Zara" }),
    toneFamilies: toneFamilies(TONE, { BT: { excitement: 0.5 }, brandName: "Zara" }),
    toneWeekly: toneWeekly(TONE),
    brandStrip: brandStrip(BRAND, META_FAMILIES),
    compare: compareTable([{ brand: BRAND.brand, figures: BRAND.figures, market: BRAND.market, ramp: null }], META_FAMILIES, ["excitement"]),
    rankings: rankingsTable([{ key: "per_day", label: "Most pushes per day", unit: "per_day" }],
      { per_day: { rows: [{ key: "zara", value: 2.1, rank: 1 }, { key: "next", value: 2.1, rank: 1, tied: true }], mine: [{ key: "mine", value: 0.4, band: "bottom_quarter" }] } },
      { zara: { name: "Zara" }, next: { name: "Next" }, mine: { name: "My Brand" } }, (t) => t.rows, { bottom_quarter: "Bottom quarter" }),
    email: emailView("when", { ready: true, dayparts: [{ label: "Morning", share: 0.4 }], cadence: { bands: [{ label: "Weekly", share: 0.5 }] }, filters: {} }),
    emailBrands: emailView("brands", { metrics: [{ key: "offer", label: "Makes an offer" }], brands: [{ brand: "Zara", market: "IE", figures: [{ key: "offer", value: 0.4 }] }] }),
    watch: watchBrand({ name: "Zara", slug: "zara", market_label: "Shopping & beauty",
      cadence: { index_vs_market: 130, active_day_share: 0.8, weekly_index: [{ week_start: "2026-12-07", index: 112 }], peak_hour: 10, quiet_share: 0.05, busiest_hours: [{ hour: 10, share: 0.2 }] },
      offers: { enough_data: true, offer_share: 0.5, pct_off_median: 30, type_mix: [{ type: "percentage", share: 0.6 }] }, market_compare: { peak_hour: 11, quiet_share: 0.07 } }),
  };
}

test("every view table passes the outward check: no count columns, no capture wording, every column described", () => {
  for (const [name, t] of Object.entries(allTables())) {
    assert.ok(t && t.rows.length, `${name} has rows`);
    assert.deepEqual(checkTable(t), [], name);
    const csv = toCsv(t) + dictionaryCsv(t, { scope: "All markets" });
    assert.doesNotMatch(csv, BANNED, name);
    assert.doesNotMatch(csv, COUNTISH, name);
    assert.doesNotMatch(csv, /withheld|not enough|too few/i, `${name}: no withheld-data notes`);
  }
});

test("cells are exactly what the view prints (no extra precision)", () => {
  const t = allTables();
  assert.equal(t.overviewTiles.rows[1].value, "31%");           // 0.312 shows as 31%
  assert.equal(t.whenTiles.rows[0].value, "1.23");
  assert.equal(t.toneWeekly.rows[1].excitement, "");            // a week without a figure is an empty cell
  assert.equal(t.watch.rows[0].brand, "+30%");                  // never a bare index (decision 47)
  assert.ok(t.watch.rows.some((r) => /vs usual/.test(r.brand)));
  assert.equal(t.rankings.rows[1].joint, "yes");
  assert.ok(!toCsv(t.rankings).includes("'="));
});

test("signed out: per-brand tables are not exported and per-brand columns are dropped", () => {
  const t = allTables();
  for (const k of ["brandStrip", "compare", "rankings", "emailBrands", "watch"]) {
    assert.equal(exportable(t[k], { signedIn: false }), null, k);
    assert.ok(exportable(t[k], { signedIn: true }), k);
  }
  const out = exportable(t.overviewTiles, { signedIn: false });
  assert.ok(out && !out.columns.some((c) => c.perApp) && !toCsv(out).includes("Zara"));
  assert.ok(exportable(t.toneFamilies, { signedIn: false }).columns.every((c) => c.key !== "brand"));
  assert.ok(exportable(t.overviewTiles, { signedIn: true }).columns.some((c) => c.key === "brand"));
});

test("the guard refuses count columns, rate wording and capture wording", () => {
  const base = { name: "x", title: "X", columns: [{ key: "a", label: "A", desc: "d" }], rows: [{ a: "1" }] };
  assert.deepEqual(checkTable(base), []);
  assert.ok(checkTable({ ...base, columns: [{ key: "push_count", label: "Pushes", desc: "d" }] }).length);
  assert.ok(checkTable({ ...base, columns: [{ key: "a", label: "Total brands", desc: "d" }] }).length);
  assert.ok(checkTable({ ...base, columns: [{ key: "a", label: "A", desc: "seen on our phone" }] }).length);
  assert.ok(checkTable({ ...base, rows: [{ a: "Open rate 20%" }] }).length);
  assert.equal(exportable({ ...base, columns: [{ key: "n_apps", label: "Apps", desc: "d" }] }, { signedIn: true }), null);
  assert.equal(textOk("Irish time"), true);
  assert.equal(textOk("Dublin time"), false);
});

test("CSV is formula-safe and the file names are dated", () => {
  const t = { name: "Explore When!", title: "t", columns: [{ key: "a", label: "A", desc: "d" }], rows: [{ a: "=SUM(1)" }, { a: "-12%" }, { a: 'say "hi", ok' }] };
  const csv = toCsv(t);
  assert.ok(csv.includes("'=SUM(1)") && csv.includes("\r\n-12%\r\n") && csv.includes('"say ""hi"", ok"'));
  assert.equal(fileName(t.name, "columns", new Date("2026-12-20T10:00:00Z")), "notiflow-explore-when-columns-2026-12-20.csv");
});

test("views wire the export in (Explore, Explore > Email, Watchlist) and the message export stays flagged", () => {
  const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
  const sections = read("./components/explore/Sections.jsx");
  for (const fn of ["overviewTiles", "overviewMarkets", "whenHeat", "whenWeekday", "whenTiles", "toneFamilies", "toneWeekly"]) {
    assert.match(sections, new RegExp(`<CsvExport table=\\{${fn}\\(`), fn);
  }
  const brands = read("./components/explore/BrandSections.jsx");
  for (const fn of ["brandStrip", "compareTable", "rankingsTable"]) assert.match(brands, new RegExp(`table=\\{${fn}\\(`), fn);
  assert.match(read("./pages/explore/ExploreEmail.jsx"), /<CsvExport table=\{emailView\(/);
  const watch = read("./pages/Watchlist.jsx");
  assert.match(watch, /<CsvExport table=\{watchBrand\(/);
  assert.match(watch, /if \(!MESSAGE_EXPORT \|\| !slug\) return null;/);
  assert.match(read("./components/ui/CsvExport.jsx"), /if \(!CSV_EXPORT\) return null;/);
});
