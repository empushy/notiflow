// Audit 2026-12-29 copy guards: R1 (no size number outward), R4 (one alerts truth: coming soon, never a promise),
// the /watch/brief sign-in prompt and the Watchlist sample date. `node --test src/auditCopy1229.test.mjs`
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { gateCopy } from "./utils/next.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(jsx|html|json)$/.test(name)) out.push(p);
  }
  return out;
}

test("R1: no page, data or content file shows the old size line", () => {
  const src = new URL(".", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
  for (const f of walk(src)) {
    const t = readFileSync(f, "utf8");
    assert.equal(/in-the-wild|650k\+/i.test(t), false, f);
  }
});

test("R4: outward copy never promises alerts", () => {
  const files = [
    "./pages/Dashboard.jsx", "./pages/About.jsx", "./components/ui/LandingDetail.jsx", "./pages/check/Check.jsx",
    "./pages/watch/Watch.jsx", "./components/watch/StarButton.jsx", "./data/watchlistSample.json", "./pages/Pricing.jsx",
  ];
  const promise = /with alerts|get an alert|alerts you when|alert you when|with an alert when|and alerts\b|campaign alerts|get its alerts|Recent alerts/i;
  for (const f of files) assert.equal(promise.test(read(f)), false, f);
  const terms = read("./content/watchlist-terms.html");
  assert.match(terms, /<strong>Alerts<\/strong> are not part of Watchlist today/);
  assert.equal(/send alerts|pages or alerts|Alerts on the brand page/.test(terms), false);
  assert.match(terms, /Version 2\.1, 29 December 2026/);
});

test("/watch/brief sign-in prompt names the brief, not a brand", () => {
  for (const next of ["/watch/brief", "/watch/brief?w=1"]) {
    const c = gateCopy(next);
    assert.equal(/brand\b(?!s')/.test(c.title), false, c.title);
    assert.match(c.title, /weekly brief/);
  }
  assert.equal(gateCopy("/watch/zara").title, "Sign in to open this brand");
});

test("Watchlist sample card is dated and says What changed", () => {
  const d = JSON.parse(read("./data/watchlistSample.json"));
  assert.equal(d.alerts_heading, "What changed");
  assert.match(d.caption, /\d{1,2} [A-Z][a-z]{2} 2026/);   // dated (refreshed 2026-12-29: the 4 weeks to 28 Dec)
  assert.doesNotMatch(JSON.stringify(d), /Cyber Monday/);
});

test("push views no longer show the unused country and language chip", () => {
  assert.equal(/Country and language/.test(read("./components/explore/FilterBar.jsx")), false);
});

test("brand chart draws an API gap (index null) as a shaded gap, not a zero", () => {
  const src = read("./components/watch/BrandRhythm.jsx");
  assert.match(src, /d\.index == null/);
  assert.match(src, /dataKey="gapBar"/);
});
