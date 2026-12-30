// STUB of web engineer/checkout-1230 aac1d8a (utils/checkout.js + flags.js CHECKOUT_URLS), NOT merged here.
// Same Vercel names (VITE_CHECKOUT_URL_<PLAN>), same rule: only a plain https://buy.stripe.com/<id> link counts; empty
// or anything else -> "Request an invoice" (a pre-filled email the buyer sends). When aac1d8a is merged, replace the
// imports of this file with utils/checkout.js checkoutAction and delete it (and its duplicate PUBLIC_ENV lines).
import { CONTACT_EMAIL, STRIPE_LINK_RE } from "../constants.js";

function str(read) {
  try {
    return read() || "";
  } catch {
    return "";
  }
}

export const CHECKOUT_URLS = Object.freeze({
  watchlist: str(() => import.meta.env.VITE_CHECKOUT_URL_WATCHLIST),
  agency: str(() => import.meta.env.VITE_CHECKOUT_URL_AGENCY),
  report: str(() => import.meta.env.VITE_CHECKOUT_URL_REPORT),
  custom: str(() => import.meta.env.VITE_CHECKOUT_URL_CUSTOM),
  api_market: str(() => import.meta.env.VITE_CHECKOUT_URL_API_MARKET),
  api_brands: str(() => import.meta.env.VITE_CHECKOUT_URL_API_BRANDS),
  data_feed: str(() => import.meta.env.VITE_CHECKOUT_URL_DATA_FEED),
  academic_research: str(() => import.meta.env.VITE_CHECKOUT_URL_ACADEMIC_RESEARCH),
  academic_data_cut: str(() => import.meta.env.VITE_CHECKOUT_URL_ACADEMIC_DATA_CUT),
  academic_teaching: str(() => import.meta.env.VITE_CHECKOUT_URL_ACADEMIC_TEACHING),
  academic_department: str(() => import.meta.env.VITE_CHECKOUT_URL_ACADEMIC_DEPARTMENT),
});

// name + price as in the invoice subject (aac1d8a CHECKOUT_PLANS); quoteOnly plans get no button without a link.
export const PLANS = {
  watchlist: { name: "Watchlist", price: "€99 a month", buy: "Buy Watchlist" },
  agency: { name: "Agency", price: "€249 a month", buy: "Buy Agency" },
  report: { name: "Competitor report", price: "€400 one-off", buy: "Buy the €400 report" },
  custom: { name: "Custom", price: "from €500 a month", buy: "Buy Custom", quoteOnly: true },
  api_market: { name: "Market API", price: "€500 a month", buy: "Buy Market API" },
  api_brands: { name: "Market API + 25 brands", price: "€1,500 a month", buy: "Buy API + 25 brands" },
  data_feed: { name: "Data feed", price: "from €2,500 a month", buy: "Buy", quoteOnly: true },
  academic_research: { name: "Research Watchlist", price: "€490 a year", buy: "Buy" },
  academic_data_cut: { name: "Research data cut", price: "€250 per paper", buy: "Buy" },
  academic_teaching: { name: "Teaching", price: "€390 per module-year", buy: "Buy" },
  academic_department: { name: "Teaching, department", price: "€1,200 per department", buy: "Buy" },
};

export function checkoutUrl(v) {
  const s = String(v ?? "").trim();
  return STRIPE_LINK_RE.test(s) ? s : "";
}

export function invoiceMailto(key, email = CONTACT_EMAIL) {
  const p = PLANS[key];
  if (!p) return "";
  const subject = `Invoice request: NotiFlow ${p.name}, ${p.price}`;
  const body = [`Plan: ${p.name}, ${p.price}`, "", "Company or institution name:", "Billing address:", "VAT number (if any):", "Purchase order number (if any):", "Email for the invoice:", "", "We reply within one working day with the invoice. Nothing is charged until you pay it."].join("\n");
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

// -> {kind: "buy" | "invoice", href, label, invoiceHref} | null (unknown key, or a quote-only plan with no link)
export function checkoutAction(key, urls = CHECKOUT_URLS) {
  const p = PLANS[key];
  if (!p) return null;
  const url = checkoutUrl(urls[key]);
  const invoiceHref = invoiceMailto(key);
  if (!url && p.quoteOnly) return null;
  return url ? { kind: "buy", href: url, label: p.buy, invoiceHref } : { kind: "invoice", href: invoiceHref, label: "Request an invoice", invoiceHref };
}
