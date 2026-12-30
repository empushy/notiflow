// Persona run 4 (REQUEST-2026-12-30-persona-run4-fixes) web items + growth REPLY-2026-12-30-run4-growth Part 1A/1B.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { API_PRICES, EMAIL_ADDING, RUN4_WEB } from "./flags.js";
import { API_PRICE_BANDS, API_PRICE_LINE, CUSTOM_LINE, HISTORY_CSV_URL, SANDBOX_LINES, TEACHING_CONTENTS, ACADEMIC_PLANS } from "./utils/pricingPlans.js";
import { sampleAlias, steadyTile } from "./utils/sampleBrand.js";
import { displayName, displayNames, emailBeingAdded } from "./utils/coverage.js";
import { tableRow } from "./utils/bulkCoverage.js";
import { fillWeeks, indexDomain, monthTick, monthTicks } from "./utils/marketView.js";
import { readShared } from "./utils/channelFilters.js";
import { keep, readKept } from "./utils/emailDash.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const json = (p) => JSON.parse(read(p));

test("run 4 flags on by default", () => {
  assert.equal(API_PRICES, true);
  assert.equal(EMAIL_ADDING, true);
  assert.equal(RUN4_WEB, true);
});

test("approved API prices: bands, Custom range, 14-day test key (growth A2-A4)", () => {
  assert.match(CUSTOM_LINE, /^from €500 a month, usually €500–€1,500, set by the number of brands and how often you refresh\.$/);
  assert.deepEqual(API_PRICE_BANDS.map((b) => b[0]), ["Test key", "Market API", "Market API + 25 brands", "Data feed"]);
  assert.match(API_PRICE_LINE, /Market API \+ 25 brands: €1,500 a month/);
  assert.equal(SANDBOX_LINES.brand, "Want to try the API first? A free test key reads the market endpoints and the sample brands for 14 days.");
  const docs = read("./pages/partner/BenchmarkDocs.jsx");
  assert.match(docs, /Test keys are free for 14 days and return market medians and quartiles, and the sample brands\./);
  assert.match(docs, /Email us to start/);
  assert.match(read("./pages/Pricing.jsx"), /NotiFlow Custom, from €500 a month/);
  for (const [, body] of API_PRICE_BANDS) assert.doesNotMatch(body, /\bapps\b|\bcounts?\b|panel/i);
});

test("academic: DOI line (A6) and Teaching contents (B2); Teaching price unchanged", () => {
  const cut = ACADEMIC_PLANS.find((p) => p.name === "Research data cut");
  assert.match(cut.line, /with its own DOI\. Aggregated cuts can be made public with your paper, under embargo until it is out\./);
  const teach = ACADEMIC_PLANS.find((p) => p.name === "Teaching");
  assert.equal(teach.price, "€390");
  assert.equal(TEACHING_CONTENTS.length, 6);
  assert.doesNotMatch(JSON.stringify(TEACHING_CONTENTS), /45\+|categories/);
  assert.match(read("./pages/Academic.jsx"), /need=teaching/);
});

test("sample aliases: /sample/drama opens short drama", () => {
  assert.equal(sampleAlias("drama"), "short-drama");
  assert.equal(sampleAlias("Travel"), "experiences");
  assert.equal(sampleAlias("retail"), "");
  assert.equal(steadyTile(0).value, "Steady");
  assert.match(read("./pages/sample/SampleBrand.jsx"), /steadyTile\(0\)/);
});

test("samples: market email labelled as the market's; Wonderbox opens experiences; one market label", () => {
  const exp = json("./data/samples/experiences.json");
  assert.equal(exp.brands[0].slug, "wonderbox");
  assert.equal(exp.market_label, "Travel & experiences");
  assert.equal(json("./data/samples/fitness.json").market_label, "Lifestyle & health");
  for (const k of ["retail", "beauty"]) {
    const m = json(`./data/samples/${k}.json`);
    assert.ok(m.email_market && m.email_market.dayparts.length, k);
    for (const d of m.email_market.dayparts) assert.equal(Math.round(d.share * 20), d.share * 20, `${k} 5-point shares`);
  }
});

test("sample CSV email rows are the page's figures (meta.email_market)", () => {
  // (the build script is read, not imported: importing it would run a full refresh against the API)
  const meta = json("./data/samples/meta.json");
  const csv = read("../public/samples/notiflow-sample-aggregates.csv");
  for (const d of meta.email_market.dayparts) assert.ok(csv.includes(`"${d.label}, ${meta.email_market.from} to ${meta.email_market.to}",${d.share},`), d.label);
  // run 5 (Jonas): F1 Clash replaced the thin Fishdom as the games brand row
  assert.match(read("../scripts/build_sample_csv.mjs"), /BRAND_SAMPLES = \[\["news", "rte-news"\], \["games", "f1-clash"\]/);
  assert.doesNotMatch(csv, /,Woodoku\r?\n/);
  const readme = read("../public/samples/README.txt");
  for (const w of ["daily_index", "tone_points", "brand ", "history.csv"]) assert.ok(readme.includes(w), w);
});

test("12-month chart: axis from 0, monthly ticks, missing weeks become gaps", () => {
  assert.deepEqual(indexDomain([{ index: 60 }, { index: 120 }], { zero: true }), [0, 130]);
  const rows = fillWeeks([{ week: "2026-11-09", index: 90 }, { week: "2026-11-30", index: 100 }]);
  assert.deepEqual(rows.map((r) => r.week), ["2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30"]);
  assert.equal(rows[1].index, null);
  assert.deepEqual(monthTicks([{ week: "2026-11-30" }, { week: "2026-12-07" }, { week: "2026-12-14" }, { week: "2027-01-04" }]), ["2026-11-30", "2026-12-07", "2027-01-04"]);
  assert.equal(monthTick("2027-01-04"), "Jan 2027");
  assert.equal(monthTick("2026-12-07"), "Dec");
});

test("RTÉ spelling in coverage answers", () => {
  assert.equal(displayName("RTE News"), "RTÉ News");
  assert.equal(displayName("Ertes"), "Ertes");
  const a = displayNames({ brand: { name: "RTE News", slug: "rte-news" }, similar: [{ name: "RTE Player" }] });
  assert.equal(a.brand.name, "RTÉ News");
  assert.equal(a.brand.slug, "rte-news");
  assert.equal(a.similar[0].name, "RTÉ Player");
});

test("Email: being added (B1) for capture-list brands, gone after 30 days or once email arrives", () => {
  const zara = { name: "ZARA", slug: "zara", channels: [{ channel: "mobile_push" }] };
  assert.equal(emailBeingAdded(zara, Date.parse("2027-01-10T00:00:00Z")), true);
  assert.equal(emailBeingAdded(zara, Date.parse("2027-02-01T00:00:00Z")), false);
  assert.equal(emailBeingAdded({ ...zara, channels: [{ channel: "email" }] }, Date.parse("2027-01-10T00:00:00Z")), false);
  assert.equal(emailBeingAdded({ name: "Penneys", slug: "primark" }, Date.parse("2027-01-10T00:00:00Z")), true);
  assert.equal(emailBeingAdded({ name: "Etsy", slug: "etsy" }, Date.parse("2027-01-10T00:00:00Z")), false);
});

test("bulk: a junk entry with no similar brands does not promise similar brands", () => {
  assert.equal(tableRow({ query: "asdfqwer", status: "not_tracked", similar: [] }).get, "Not tracked yet");
  assert.equal(tableRow({ query: "x", status: "not_tracked", similar: [{ name: "Zara" }] }).get, "Not tracked yet: similar brands");
});

test("email sector aliases: ?sector=fitness opens health", () => {
  assert.equal(readShared("?sector=fitness", { sectors: ["health", "lifestyle"] }).sector, "health");
  assert.equal(readShared("?sector=fitness").sector, "health");
  assert.equal(readShared("?sector=retail", { sectors: ["retail"] }).sector, "retail");
});

test("email views kept in the browser for 12 hours (item 10)", () => {
  const m = new Map();
  const store = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) };
  keep("u", { ready: true }, 1000, store);
  assert.deepEqual(readKept("u", 2000, store).body, { ready: true });
  assert.equal(readKept("u", 1000 + 13 * 3600 * 1000, store), null);
  assert.equal(readKept("missing", 2000, store), null);
});

test("long-history CSV linked from pricing, the API page and the guide", () => {
  assert.match(HISTORY_CSV_URL, /\/web\/explore\/history\.csv\?market=all$/);
  assert.match(read("./pages/Pricing.jsx"), /HISTORY_CSV_URL/);
  assert.match(read("./pages/partner/BenchmarkDocs.jsx"), /HISTORY_CSV_URL/);
  assert.match(read("./content/guide.js"), /history\.csv\?market=all/);
});
