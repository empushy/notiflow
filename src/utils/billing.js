// Paid competitor tracker: pricing page, Stripe Checkout and the billing portal.
// Off unless VITE_FEATURE_TRACKER_BILLING=1 AND VITE_FEATURE_TRACKER=1 at build time; with it off, /pricing shows
// the old page and nothing here is reachable. The API side is off unless TRACKER_BILLING_ENABLED=1 (docs/tracker.md).
//   POST /web/billing/checkout {plan, market?}  -> {url} (Stripe Checkout)    signed in
//   POST /web/billing/portal           -> {url} (Stripe portal)      signed in, has a subscription
//   GET  /web/tracker/catalogue        -> brands a subscriber can pick today (names only, A to Z)
//   POST /web/tracker/requests         -> "request a brand" (email recorded only when signed in)
import { DEV_PREVIEW } from "./tracker";
import { API_URL, TRACKER_BILLING as FEATURE_TRACKER_BILLING } from "../flags.js";
import { CONTACT_EMAIL, PLAN_LIMITS } from "../constants.js";

export { FEATURE_TRACKER_BILLING };
const DEMO_DATA_URL = "/data/tracker-data.sample.json"; // synthetic, dev preview only

// Prices are final: NotiFlow is not VAT-registered, so nothing is added at checkout.
export const PLANS = {
  monthly: { price: "€99", per: "/month", note: "Billed monthly. Cancel any time." },
  // Not offered (decision 20: monthly only). Kept so Settings > Billing can still describe an older annual subscription.
  annual: { price: "€990", per: "/year", note: "€82.50 a month, billed yearly: 2 months free." },
};

export const CONTACT = CONTACT_EMAIL;

export class BillingError extends Error {
  constructor(code, status) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

async function post(path, { getToken, body } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (getToken) headers.Authorization = `Bearer ${await getToken()}`;
  const res = await fetch(`${API_URL}${path}`, { method: "POST", headers, body: JSON.stringify(body || {}) });
  let json = {};
  try {
    json = await res.json();
  } catch {
    json = {};
  }
  if (!res.ok) throw new BillingError(res.status === 404 ? "not_open" : json.error || `http_${res.status}`, res.status);
  return json;
}

// Creates a Checkout session and leaves the page for Stripe. Resolves only on error (it throws then).
// `market` (market tracker only) goes into the Checkout metadata; the brand tracker sends none.
export async function startCheckout(getToken, plan, market) {
  if (DEV_PREVIEW) return new Promise(() => {}); // dev screenshots of the "opening checkout" state
  const { url } = await post("/web/billing/checkout", { getToken, body: market ? { plan, market } : { plan } });
  if (!url || !/^https:\/\/(checkout|billing)\.stripe\.com\//.test(url)) throw new BillingError("bad_url");
  window.location.assign(url);
  return new Promise(() => {});
}

export async function openPortal(getToken) {
  const { url } = await post("/web/billing/portal", { getToken });
  if (!url || !/^https:\/\/billing\.stripe\.com\//.test(url)) throw new BillingError("bad_url");
  window.location.assign(url);
}

// -> {brands: [{slug, name, category}], categories, rule, max_brands} or null when unavailable.
export async function fetchCatalogue() {
  try {
    if (DEV_PREVIEW) {
      const doc = await (await fetch(DEMO_DATA_URL, { cache: "no-cache" })).json();
      const brands = Object.entries(doc.brands || {})
        .map(([slug, p]) => ({ slug, name: p.name || slug, category: p.category }))
        .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
      return { brands, rule: doc.rule, max_brands: PLAN_LIMITS.watchlistBrands, categories: [...new Set(brands.map((b) => b.category))] };
    }
    const res = await fetch(`${API_URL}/web/tracker/catalogue`);
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

export async function requestBrand({ brand, storeUrl, page, honeypot, getToken }) {
  if (DEV_PREVIEW) return { ok: true };
  return post("/web/tracker/requests", {
    getToken,
    body: { brand, store_url: storeUrl || undefined, page, company_site: honeypot || undefined },
  });
}

export function checkoutErrorText(code) {
  return (
    {
      already_subscribed: "You already have the tracker on this account.",
      not_open: "Checkout isn't open yet.",
      billing_not_configured: "Checkout isn't open yet.",
      email_unavailable: "We couldn't read the email address on this account. Please sign out and sign in again.",
      unknown_market: "That market isn't open right now. Please pick another.",
      market_tracker_disabled: "Checkout isn't open yet.",
    }[code] || "Something went wrong opening checkout. Please try again."
  );
}
