// Persona run 6 (REQUEST-2026-12-30-persona-run6-fixes) email + API items 1, 9, 12, 13, 14 (RUN6_WEB).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { API_URL, PUBLIC_API_HOST, RUN6_WEB, publicApiUrl } from "./flags.js";
import { API_KEY_PATH, API_KEY_STEPS } from "./utils/pricingPlans.js";
import { countryNotReady } from "./utils/emailDash.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("item 14: the Render host maps to the one public API host; other values are kept", () => {
  assert.equal(RUN6_WEB, true);
  assert.equal(API_URL, "");
  assert.equal(PUBLIC_API_HOST, "https://api.notiflow.empushy.com");
  assert.equal(publicApiUrl("https://notiflow-api.onrender.com"), PUBLIC_API_HOST);
  assert.equal(publicApiUrl("https://notiflow-api.onrender.com/"), PUBLIC_API_HOST);
  assert.equal(publicApiUrl("https://notiflow-api.onrender.com", false), "https://notiflow-api.onrender.com");
  assert.equal(publicApiUrl("http://127.0.0.1:5077"), "http://127.0.0.1:5077");
  assert.equal(publicApiUrl(""), "");
  for (const f of ["./pages/partner/BenchmarkDocs.jsx", "./utils/partnerKit.js", "./utils/pricingPlans.js", "../public/samples/README.txt"]) {
    assert.doesNotMatch(read(f), /onrender/, f);
  }
});

test("item 9: one key path on docs, guide and pricing", () => {
  assert.match(API_KEY_PATH, /Settings > API keys/);
  assert.match(API_KEY_PATH, /14-day/);
  assert.equal(API_KEY_STEPS.length, 3);
  assert.match(read("./content/guide.js"), /how: RUN6_WEB \? API_KEY_PATH/);
  assert.match(read("./pages/partner/BenchmarkDocs.jsx"), /RUN6_WEB\s*\n?\s*\? `\$\{API_KEY_PATH/);
  const pricing = read("./pages/Pricing.jsx");
  assert.match(pricing, /data-key-path/);
  assert.match(pricing, /href="\/settings\/api-keys"/);
});

test("item 13: one cadence definition: index cells, pushes per active day in", () => {
  const kit = read("./utils/partnerKit.js");     // partnerKit reads import.meta.env at load: read as text
  assert.match(kit, /unit: RUN6_WEB \? "index \(100 = the median app/);
  assert.match(kit, /pushes divided by the days it sent at least one push, over the same window \(for example 1\.4\)\. Send that number as value: \/compare answers value_index/);
  assert.match(kit, /API_URL = ENV_API_URL \|\| PUBLIC_API_HOST/);
  const docs = read("./pages/partner/BenchmarkDocs.jsx");
  assert.match(docs, /compare\/retail\/cadence\?value=1\.4/);
  assert.match(docs, /"value_index": 117/);
  assert.match(docs, /data-cadence-def/);
});

test("item 1: a country without enough brands says so by name", () => {
  assert.equal(countryNotReady("Belgium"), "Not enough for Belgium yet.");
  assert.match(read("./pages/explore/ExploreEmail.jsx"), /RUN6_WEB \? countryNotReady\(name\) : NOT_READY_LINE/);
});

test("item 12: README eras, file names and statuses match the CSV", () => {
  const readme = read("../public/samples/README.txt");
  for (const w of ["archive_2025", "Jan 2025 to Apr 2026", "from 17 Oct 2026", "history.csv", "no_live_data", "gap", "withheld", "break"]) {
    assert.ok(readme.includes(w), w);
  }
  assert.doesNotMatch(readme, /live \(Dec 2025 on\)/);
  assert.doesNotMatch(readme, /land most \(UTC\)/);
  const rows = read("../public/samples/notiflow-market-history.csv").split(/\r?\n/).filter(Boolean).slice(1);
  const eras = new Set(rows.map((r) => r.split(",")[3]));
  const statuses = new Set(rows.map((r) => r.split(",")[5]));
  for (const e of eras) assert.ok(["archive", "archive_2025", "gap", "live"].includes(e), e);
  for (const s of statuses) assert.ok(["ok", "withheld", "break", "gap", "no_live_data"].includes(s), s);
  assert.ok(!eras.has("panel_2025"));
});
