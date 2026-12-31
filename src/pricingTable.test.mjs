// UX audit 2026-12-29 (R5, C3, C8): /pricing's button is an email, so no card or checkout promise anywhere in the
// page; the free vs paid table has three columns (free, Watchlist, Custom), states email coverage, and promises no
// sale notices (coming soon only).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CUSTOM_LINE, PLAN_COLUMNS, PLAN_ROWS, REPORT_LINE, planCards, shownPlans } from "./utils/pricingPlans.js";
import { PRICING_CUSTOM_PLANS } from "./flags.js";

test("the Agency column is behind PRICING_CUSTOM_PLANS (default on since Kieran approved prices 2026-12-29)", () => {
  assert.equal(PRICING_CUSTOM_PLANS, true);
  const off = shownPlans(false);
  assert.deepEqual(off.columns.map((c) => c.key), ["free", "watchlist"]);
  for (const r of off.rows) assert.equal(r.length, 3);
  assert.equal(shownPlans(true).columns.length, 3);
});

test("approved prices: Agency EUR 249, Custom from EUR 500, report EUR 400", () => {
  assert.equal(PLAN_COLUMNS[2].price, "€249");
  assert.match(CUSTOM_LINE, /from €500 a month/);
  assert.match(REPORT_LINE, /^€400 one-off/);
});

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const code = (s) => s.replace(/^\s*\/\/.*$/gm, ""); // visible copy only, not comments

test("Pricing has no card or checkout promise", () => {
  for (const p of ["./pages/Pricing.jsx", "./utils/pricingPlans.js", "./pages/TrackerPricing.jsx"]) {
    const src = code(read(p));
    assert.doesNotMatch(src, /pay by card/i, `${p} says "Pay by card"`);
    assert.doesNotMatch(src, /added at checkout/i, `${p} promises nothing is added at checkout`);
  }
  // 2026-12-30 (CHECKOUT): the button may now be a real Payment Link, but the page copy still says nothing about
  // "checkout"; only the code names (CheckoutButton, checkoutAction, data-checkout, utils/checkout.js) may.
  const codeNames = /CheckoutButton|checkoutAction|data-checkout|utils\/checkout\.js/g;
  assert.doesNotMatch(code(read("./pages/Pricing.jsx")).replace(codeNames, ""), /checkout/i);
  assert.match(read("./pages/Pricing.jsx"), /Email us to start; we send a payment link\./);
});

test("plan table has the three columns: free, Watchlist, Agency", () => {
  assert.deepEqual(PLAN_COLUMNS.map((c) => c.key), ["free", "watchlist", "agency"]);
  assert.equal(PLAN_COLUMNS[1].price, "€99");
  for (const r of PLAN_ROWS) assert.equal(r.length, PLAN_COLUMNS.length + 1, `row "${r[0]}" needs a cell per column`);
  assert.equal(planCards().length, 3);
});

test("plan table states email coverage for every plan", () => {
  const email = PLAN_ROWS.find((r) => r[0] === "Email");
  assert.ok(email, "an Email row");
  for (const cell of email.slice(1)) assert.match(cell, /included/i);
});

test("plan table never promises sale notices", () => {
  assert.doesNotMatch(read("./utils/pricingPlans.js"), /alert/i);
  const sale = PLAN_ROWS.find((r) => /sale/i.test(r[0]));
  for (const cell of sale.slice(1)) assert.ok(cell === "" || cell === "Coming soon", `sale cell "${cell}"`);
});

test("Pricing H1 is not Home's H1", () => {
  const h1 = (s) => (s.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1]?.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  assert.notEqual(h1(read("./pages/Pricing.jsx")), h1(read("./pages/Dashboard.jsx")));
  assert.doesNotMatch(h1(read("./pages/Pricing.jsx")), /competitors push/i);
});

test("Methodology no longer points to a sample on Pricing", () => {
  assert.doesNotMatch(code(read("./pages/Methodology.jsx")), /sample on Pricing/i);
});
