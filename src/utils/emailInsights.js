// Explore > Email (flag VITE_FEATURE_EMAIL_SENDERS, default off; the API's own flag and allowlist decide access).
// Brand newsletters per sender market, next to the push markets: send days and hours, cadence bands, offer share,
// urgency and tone shares, and one row per followed brand (Watchlist style) with a one-sentence note from the API.
// Decision 50: no e-mail body, preheader or subject-line list is ever shown; the note holds at most one short,
// credited example line (none for figures-only brands), built by the API.
// API: GET /web/email/insights?market=FR&window=4w   (signed in; allowlisted)
//      GET /web/email/queue                          (manual sign-up queue; admins only, 403 otherwise)
//      POST /web/email/senders/<id>/status {status}  (admins only)
// Shares and bands only: the API sends no counts and this file never derives one. Pure helpers for `node --test`.
import { API_URL } from "../flags.js";
import { MARKET_NAMES } from "./emailSenders.js";

export const EMAIL_WINDOWS = { "4w": "Last 4 weeks", "8w": "Last 8 weeks" };
export const EMAIL_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAY_NAMES = { Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday", Sat: "Saturday", Sun: "Sunday" };

export const marketName = (m) => MARKET_NAMES[m] || m;
export const share = (x) => (x == null ? "–" : `${Math.round(x * 100)}%`);
export const hourText = (h) => (h == null ? "–" : `${String(h).padStart(2, "0")}:00`);
export const dayName = (d) => DAY_NAMES[d] || d || "–";

// ?market=FR&window=8w -> {market, window}; unknown values fall back to the first market / 4 weeks.
export function readEmailFilters(search, markets = []) {
  const q = new URLSearchParams(search || "");
  const m = (q.get("market") || "").toUpperCase();
  const w = q.get("window") || "";
  return { market: markets.includes(m) ? m : markets[0] || "FR", window: EMAIL_WINDOWS[w] ? w : "4w" };
}

export function writeEmailFilters({ market, window }) {
  const q = new URLSearchParams();
  if (market) q.set("market", market);
  if (window && window !== "4w") q.set("window", window);
  const s = q.toString();
  return s ? `?${s}` : "";
}

// Hours folded into four readable blocks (local time of the sender market).
export const HOUR_BLOCKS = [
  { key: "night", label: "Night", hint: "00-06", from: 0, to: 6 },
  { key: "morning", label: "Morning", hint: "06-12", from: 6, to: 12 },
  { key: "afternoon", label: "Afternoon", hint: "12-18", from: 12, to: 18 },
  { key: "evening", label: "Evening", hint: "18-24", from: 18, to: 24 },
];
export function hourBlocks(hours = []) {
  return HOUR_BLOCKS.map((b) => ({ ...b, share: hours.slice(b.from, b.to).reduce((a, v) => a + (v || 0), 0) }));
}

// One plain sentence for the market headline, e.g. "Most brand e-mail lands on Tuesday, around 09:00".
export function headline(fig) {
  if (!fig) return "";
  return `Most brand e-mail lands on ${dayName(fig.busiest?.weekday)}, around ${hourText(fig.busiest?.hour)}`;
}

// Sender rows: figures first (largest share of sends), then the brands still waiting, A to Z.
export function sortSenders(rows = []) {
  return [...rows].sort((a, b) => {
    const fa = a.figures ? 1 : 0, fb = b.figures ? 1 : 0;
    if (fa !== fb) return fb - fa;
    if (fa) return (b.figures.share_of_sends || 0) - (a.figures.share_of_sends || 0);
    return String(a.brand).localeCompare(String(b.brand));
  });
}

async function call(getToken, path, init = {}, fetchImpl = globalThis.fetch) {
  const token = await getToken();
  const res = await fetchImpl(`${API_URL}${path}`, {
    ...init,
    headers: { ...(init.headers || {}), Authorization: `Bearer ${token}` },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`);
    err.code = res.status === 403 ? "no_access" : res.status === 404 ? "off" : body.field || body.error || `http_${res.status}`;
    throw err;
  }
  return body;
}

export function fetchEmailInsights(getToken, { market, window }, fetchImpl) {
  const q = new URLSearchParams({ market, window });
  return call(getToken, `/web/email/insights?${q}`, {}, fetchImpl);
}

export function fetchManualQueue(getToken, fetchImpl) {
  return call(getToken, "/web/email/queue", {}, fetchImpl);
}

export function markSender(getToken, senderId, status = "subscribed", fetchImpl) {
  return call(
    getToken,
    `/web/email/senders/${encodeURIComponent(senderId)}/status`,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) },
    fetchImpl,
  );
}
