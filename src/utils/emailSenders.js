// Email senders (flag VITE_FEATURE_EMAIL_SENDERS, default off): the brand newsletters we follow per market.
// API: GET /web/email/senders?market=XX and POST /web/email/senders {brand, domain, market, signup_url?}
// (signed in; the API's allowlist decides access). Pure helpers so `node --test` can import this file.
import { API_URL } from "../flags.js";

export const STATUS_TEXT = {
  pending: "Waiting to sign up",
  subscribed: "Signed up, waiting for first email",
  manual: "Needs manual sign-up",
  active: "Receiving",
  failed: "Failed",
  skipped: "Not followed",
};

export const STATUS_TONE = {
  pending: "bg-slate-100 text-slate-700",
  subscribed: "bg-sky-50 text-sky-800",
  manual: "bg-amber-50 text-amber-800",
  active: "bg-emerald-50 text-emerald-800",
  failed: "bg-rose-50 text-rose-800",
  skipped: "bg-slate-100 text-slate-600",
};

export const MARKET_NAMES = {
  FR: "France", ES: "Spain", IT: "Italy", BE: "Belgium", DE: "Germany", NL: "Netherlands", UK: "United Kingdom",
  IE: "Ireland", PT: "Portugal", AT: "Austria", CH: "Switzerland", SE: "Sweden", DK: "Denmark", NO: "Norway",
  FI: "Finland", PL: "Poland",
};

export const FIELD_ERRORS = {
  brand: "Enter the brand name (up to 60 characters).",
  domain: "Enter the brand's website, e.g. wonderbox.fr.",
  market: "Pick a market.",
  signup_url: "The sign-up page must be an https:// link.",
  signup_url_domain: "The sign-up page must be on the brand's website.",
  locale: "Pick a market.",
};

// Rows grouped by market, in the API's market order; brands A to Z inside each group.
export function groupByMarket(senders = [], markets = []) {
  const order = markets.length ? markets : [...new Set(senders.map((s) => s.market))];
  return order
    .map((m) => ({
      market: m,
      name: MARKET_NAMES[m] || m,
      rows: senders
        .filter((s) => s.market === m)
        .sort((a, b) => String(a.brand).localeCompare(String(b.brand))),
    }))
    .filter((g) => g.rows.length);
}

// Light client-side check before POST (the API validates again).
export function checkForm({ brand = "", domain = "", market = "", signupUrl = "" }) {
  if (!brand.trim() || brand.trim().length > 60) return "brand";
  if (!/^(https?:\/\/)?(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+\/?$/i.test(domain.trim())) return "domain";
  if (!market) return "market";
  if (signupUrl.trim() && !/^https:\/\//i.test(signupUrl.trim())) return "signup_url";
  return null;
}

export async function fetchSenders(getToken, fetchImpl = globalThis.fetch) {
  const token = await getToken();
  const res = await fetchImpl(`${API_URL}/web/email/senders`, { headers: { Authorization: `Bearer ${token}` } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`);
    err.code = res.status === 403 ? "no_access" : body.error || `http_${res.status}`;
    throw err;
  }
  return {
    markets: Array.isArray(body.markets) ? body.markets : [],
    senders: Array.isArray(body.senders) ? body.senders : [],
    canManage: body.can_manage === true,
  };
}

export async function addSender(getToken, { brand, domain, market, signupUrl }, fetchImpl = globalThis.fetch) {
  const token = await getToken();
  const res = await fetchImpl(`${API_URL}/web/email/senders`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ brand: brand.trim(), domain: domain.trim(), market, signup_url: (signupUrl || "").trim() }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`);
    err.code = body.field || body.error || `http_${res.status}`;
    throw err;
  }
  return { sender: body.sender, created: res.status === 201 };
}
