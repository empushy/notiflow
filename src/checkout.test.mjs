// node --test src/checkout.test.mjs  (REQUEST-2026-12-30-pm item 3: checkout path)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { CHECKOUT, CHECKOUT_URLS } from "./flags.js";
import {
  ACADEMIC_CHECKOUT,
  CHECKOUT_PLANS,
  INVOICE_LABEL,
  checkoutAction,
  checkoutUrl,
  invoiceMailto,
} from "./utils/checkout.js";
import { ACADEMIC_PLANS, API_PRICE_BANDS, PLAN_COLUMNS } from "./utils/pricingPlans.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const LINK = "https://buy.stripe.com/test_00g5kE";

// 2027-01-02: Kieran's live Payment Links are the defaults for watchlist, agency and report; the rest stay empty.
const LIVE_LINKS = {
  watchlist: "https://buy.stripe.com/aFa14n3pu1749ai15Pc7u03",
  agency: "https://buy.stripe.com/cNi4gz7FK6rofyG4i1c7u04",
  report: "https://buy.stripe.com/3cI8wP6BG5nkgCK8yhc7u05",
};

test("flag on by default; live links for watchlist, agency, report; every other URL empty outside a build", () => {
  assert.equal(CHECKOUT, true);
  assert.deepEqual(Object.keys(CHECKOUT_URLS).sort(), Object.keys(CHECKOUT_PLANS).sort());
  for (const [k, v] of Object.entries(CHECKOUT_URLS)) assert.equal(v, LIVE_LINKS[k] || "", k);
  for (const v of Object.values(LIVE_LINKS)) assert.equal(checkoutUrl(v), v, v);
});

test("every plan's env name is VITE_CHECKOUT_URL_<KEY>, read in flags.js and pinned in vite.config.js", () => {
  const flagsSrc = read("./flags.js");
  const cfg = read("../vite.config.js");
  assert.ok(cfg.includes("'VITE_FEATURE_CHECKOUT'"));
  for (const [key, p] of Object.entries(CHECKOUT_PLANS)) {
    assert.equal(p.env, `VITE_CHECKOUT_URL_${key.toUpperCase()}`, key);
    assert.ok(flagsSrc.includes(`import.meta.env.${p.env})`) || flagsSrc.includes(`import.meta.env.${p.env}, "`), `${p.env} not read in flags.js`);
    assert.ok(cfg.includes(`'${p.env}'`), `${p.env} missing from PUBLIC_ENV`);
  }
});

test("only a plain buy.stripe.com link counts", () => {
  assert.equal(checkoutUrl(LINK), LINK);
  assert.equal(checkoutUrl(` ${LINK} `), LINK);
  for (const bad of ["", undefined, null, "http://buy.stripe.com/abc", "https://buy.stripe.com.evil.example/abc",
    "https://buy.stripe.com/abc?x=1", "https://checkout.stripe.com/c/pay/abc", "javascript:alert(1)"]) {
    assert.equal(checkoutUrl(bad), "", String(bad));
  }
});

test("empty value -> Request an invoice (a mailto the buyer sends); set -> Buy opens the link", () => {
  const empty = checkoutAction("agency", { urls: {} });
  assert.equal(empty.kind, "invoice");
  assert.equal(empty.label, INVOICE_LABEL);
  assert.ok(empty.href.startsWith("mailto:hello@empushy.com?subject="));
  const set = checkoutAction("agency", { urls: { agency: LINK } });
  assert.equal(set.kind, "buy");
  assert.equal(set.href, LINK);
  assert.equal(set.label, "Buy Agency");
  assert.ok(set.invoiceHref.startsWith("mailto:"));
  assert.equal(checkoutAction("agency", { urls: { agency: "https://example.com/pay" } }).kind, "invoice");
});

test("flag off or unknown plan -> no action (pages keep their old buttons)", () => {
  assert.equal(checkoutAction("agency", { enabled: false, urls: { agency: LINK } }), null);
  assert.equal(checkoutAction("nope"), null);
});

test("quote-only plans (from prices) show nothing until a link is set", () => {
  for (const k of ["custom", "data_feed"]) {
    assert.equal(checkoutAction(k, { urls: {} }), null, k);
    assert.equal(checkoutAction(k, { urls: { [k]: LINK } }).kind, "buy", k);
  }
});

test("invoice email: plan and price in the subject, billing fields in the body, no auto-send", () => {
  const href = invoiceMailto("report");
  const u = new URL(href);
  assert.equal(u.protocol, "mailto:");
  const subject = decodeURIComponent(href.match(/subject=([^&]*)/)[1]);
  const body = decodeURIComponent(href.match(/body=([^&]*)/)[1]);
  assert.equal(subject, "Invoice request: NotiFlow Competitor report, €400 one-off");
  for (const f of ["Billing address:", "VAT number (if any):", "Purchase order number (if any):", "Your five brands:"]) {
    assert.ok(body.includes(f), f);
  }
  assert.ok(body.includes("Nothing is charged until you pay it."));
  assert.equal(invoiceMailto("nope"), "");
});

test("prices match the live pricing data", () => {
  assert.equal(CHECKOUT_PLANS.watchlist.price, `${PLAN_COLUMNS.find((c) => c.key === "watchlist").price} a month`);
  assert.equal(CHECKOUT_PLANS.agency.price, `${PLAN_COLUMNS.find((c) => c.key === "agency").price} a month`);
  const bands = Object.fromEntries(API_PRICE_BANDS);
  assert.ok(bands["Market API"].startsWith("€500 a month"));
  assert.ok(bands["Market API + 25 brands"].startsWith("€1,500 a month"));
  assert.ok(bands["Data feed"].startsWith("from €2,500 a month"));
  for (const name of Object.keys(ACADEMIC_CHECKOUT)) assert.ok(ACADEMIC_PLANS.some((p) => p.name === name), name);
  const teaching = ACADEMIC_PLANS.find((p) => p.name === "Teaching");
  assert.equal(teaching.price, "€390");
  assert.ok(teaching.line.includes("€1,200"));
  assert.equal(CHECKOUT_PLANS.academic_department.price, "€1,200 per department");
});

test("pages use the checkout button; no Stripe API call from the web app", () => {
  for (const p of ["./pages/Pricing.jsx", "./pages/Academic.jsx", "./pages/settings/Billing.jsx"]) {
    assert.match(read(p), /CheckoutButton|checkoutAction/, p);
  }
  const code = read("./utils/checkout.js") + read("./components/ui/CheckoutButton.jsx");
  assert.doesNotMatch(code, /fetch\(|api\.stripe\.com|stripe\.js/i);
});
