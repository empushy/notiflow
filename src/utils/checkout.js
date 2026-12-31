// Checkout path (REQUEST-2026-12-30-pm item 3, flag CHECKOUT, default ON; "0" = the old email buttons).
// Each paid plan has one Vercel value, VITE_CHECKOUT_URL_<PLAN>, holding a Stripe Payment Link that Kieran creates
// himself (marketing/social/queue/KIERAN-PAYMENT-LINKS-2026-12-30.md). Set -> "Buy" opens the link. Empty (or not a
// buy.stripe.com link) -> "Request an invoice" opens an email to us, pre-filled, that the buyer sends themselves.
// No Stripe call is made from here and nothing is sent automatically.
// Pure, so node --test can import it (flags.js wraps the env reads).
import { CONTACT_EMAIL, STRIPE_LINK_RE, WATCHLIST_PAYMENT_LINK } from "../constants.js";
import { CHECKOUT, CHECKOUT_URLS } from "../flags.js";

// key -> plan as shown on /pricing and /academic. `env` is the Vercel name; `lines` go into the invoice email.
// quoteOnly (a "from" price): no button until a link is set; the page keeps its "Email us" link instead.
export const CHECKOUT_PLANS = {
  watchlist: {
    env: "VITE_CHECKOUT_URL_WATCHLIST",
    name: "Watchlist",
    price: "€99 a month",
    buy: "Buy Watchlist",
    lines: ["The brands I want to follow (up to five):", "1.", "2.", "3.", "4.", "5."],
  },
  agency: {
    env: "VITE_CHECKOUT_URL_AGENCY",
    name: "Agency",
    price: "€249 a month",
    buy: "Buy Agency",
    lines: ["Agency name:", "Your clients (up to five) and the five brands for each:"],
  },
  report: {
    env: "VITE_CHECKOUT_URL_REPORT",
    name: "Competitor report",
    price: "€400 one-off",
    buy: "Buy the €400 report",
    lines: ["Your five brands:", "Market and countries:", "Date you need it by:"],
  },
  custom: {
    env: "VITE_CHECKOUT_URL_CUSTOM",
    name: "Custom",
    price: "from €500 a month",
    buy: "Buy Custom",
    quoteOnly: true,
    lines: ["What you need (more brands, the data, or API access):"],
  },
  api_market: {
    env: "VITE_CHECKOUT_URL_API_MARKET",
    name: "Market API",
    price: "€500 a month",
    buy: "Buy",
    lines: ["Markets and countries you need:"],
  },
  api_brands: {
    env: "VITE_CHECKOUT_URL_API_BRANDS",
    name: "Market API + 25 brands",
    price: "€1,500 a month",
    buy: "Buy",
    lines: ["Markets and countries you need:", "The brands (up to 25):"],
  },
  data_feed: {
    env: "VITE_CHECKOUT_URL_DATA_FEED",
    name: "Data feed",
    price: "from €2,500 a month",
    buy: "Buy",
    quoteOnly: true,
    lines: ["What you need delivered, and how often:"],
  },
  academic_research: {
    env: "VITE_CHECKOUT_URL_ACADEMIC_RESEARCH",
    name: "Research Watchlist",
    price: "€490 a year",
    buy: "Buy",
    lines: ["Institution:", "Project title:"],
  },
  academic_data_cut: {
    env: "VITE_CHECKOUT_URL_ACADEMIC_DATA_CUT",
    name: "Research data cut",
    price: "€250 per paper",
    buy: "Buy",
    lines: ["Institution:", "Paper title:"],
  },
  academic_teaching: {
    env: "VITE_CHECKOUT_URL_ACADEMIC_TEACHING",
    name: "Teaching",
    price: "€390 per module-year",
    buy: "Buy",
    lines: ["Institution:", "Module name and code:"],
  },
  academic_department: {
    env: "VITE_CHECKOUT_URL_ACADEMIC_DEPARTMENT",
    name: "Teaching, department",
    price: "€1,200 per department",
    buy: "Buy",
    lines: ["Institution:", "Department:"],
  },
};

// The Teaching line on /academic carries two prices; each gets its own button.
export const ACADEMIC_CHECKOUT = {
  "Research Watchlist": ["academic_research"],
  "Research data cut": ["academic_data_cut"],
  Teaching: ["academic_teaching", "academic_department"],
};

export const INVOICE_LABEL = "Request an invoice";
export const INVOICE_DETAILS = [
  "Company or institution name:",
  "Billing address:",
  "VAT number (if any):",
  "Purchase order number (if any):",
  "Email for the invoice:",
];
export const INVOICE_NOTE = "We reply within one working day with the invoice. Nothing is charged until you pay it.";

// Only a plain https://buy.stripe.com/... link counts (constants.STRIPE_LINK_RE); anything else is treated as empty,
// so a typo in Vercel falls back to the invoice email, never to a wrong site.
export function checkoutUrl(value) {
  const v = String(value ?? "").trim();
  return STRIPE_LINK_RE.test(v) ? v : "";
}

export function invoiceMailto(key, email = CONTACT_EMAIL) {
  const p = CHECKOUT_PLANS[key];
  if (!p) return "";
  const subject = `Invoice request: NotiFlow ${p.name}, ${p.price}`;
  const body = [`Plan: ${p.name}, ${p.price}`, "", ...p.lines, "", ...INVOICE_DETAILS, "", INVOICE_NOTE].join("\n");
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

// Watchlist also honours the older constants.js WATCHLIST_PAYMENT_LINK (empty today) when its Vercel value is unset.
function urlFor(key, urls) {
  const v = checkoutUrl(urls[key]);
  if (v || key !== "watchlist") return v;
  return checkoutUrl(WATCHLIST_PAYMENT_LINK);
}

// -> {kind: "buy" | "invoice", href, label, invoiceHref} for one plan, or null for an unknown key, the flag off,
// or a quoteOnly plan with no link.
export function checkoutAction(key, { enabled = CHECKOUT, urls = CHECKOUT_URLS, email = CONTACT_EMAIL } = {}) {
  if (!enabled || !CHECKOUT_PLANS[key]) return null;
  const invoiceHref = invoiceMailto(key, email);
  const url = urlFor(key, urls);
  if (!url && CHECKOUT_PLANS[key].quoteOnly) return null;
  return url
    ? { kind: "buy", href: url, label: CHECKOUT_PLANS[key].buy, invoiceHref }
    : { kind: "invoice", href: invoiceHref, label: INVOICE_LABEL, invoiceHref };
}

// A plan's Payment Link when its VITE_CHECKOUT_URL_<PLAN> is set, else `fallback` (a page's own tailored email, e.g. the
// report request naming the five brands). Lets every Buy button switch to checkout with no code change.
export function buyOr(key, fallback, urls = CHECKOUT_URLS) {
  return urlFor(key, urls) || fallback;
}
