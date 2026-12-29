// Competitor watchlist helpers (pure, so `node --test` can import them). Page: src/pages/Watchlist.jsx.
// API: /web/watchlist on the NotiFlow API (private repo), off unless WATCHLIST_ENABLED=1 there.
// Flag here: VITE_FEATURE_WATCHLIST=1 (default off: the routes are not registered).
// Shares, indices and rates only: no counts, no click or open rates, no persuasion fields.

import { API_URL, WATCHLIST as FEATURE_WATCHLIST, WATCHLIST_HIDE_SHORT_BASELINE, WATCHLIST_SALE7D } from "../flags.js";
import { WEB_MARKET_KEY, marketEntry, marketName } from "./marketList.js";

export { FEATURE_WATCHLIST, WATCHLIST_HIDE_SHORT_BASELINE, WATCHLIST_SALE7D };
export const MAX_BRANDS = 5;
export const EVENT_TYPES = ["new_campaign", "sale", "seasonal", "burst"];
export const EVENT_LABEL = {
  new_campaign: "New campaign",
  sale: "Sale or discount",
  seasonal: "Seasonal push",
  burst: "Busy day",
};
export const OFFER_LABEL = {
  pct_off: "% off",
  amount_off: "Money off",
  bogo: "Multi-buy",
  free_delivery: "Free delivery",
  gift: "Gift with purchase",
  price_named: "Price named",
  other: "Other offer",
};
export const CAVEAT =
  "Shares, indices and rates from pushes tracked by NotiFlow. Brands segment and personalise sends, so read them as directional.";

// Words that must never reach the page (capture method, engagement rates). Used by the tests and the preview.
// Persuasion / urgency wording is allowed since decision 9 (2026-12-08, embargo lifted).
export const BANNED_WORDS =
  /\b(?:phone|device|emulator|pi|panel|monitored|collector|observed|collection|click rate|open rate)\b/i;

export function pct(x, digits = 0) {
  if (x === null || x === undefined || Number.isNaN(x)) return "–";
  return `${(x * 100).toFixed(digits)}%`;
}

export function indexLabel(i) {
  if (i === null || i === undefined) return "–";
  if (i >= 115) return `${i} (above the market median)`;
  if (i <= 85) return `${i} (below the market median)`;
  return `${i} (close to the market median)`;
}

// What the brand's own 100 is: the builder's cadence.baseline_weeks (weeks with enough complete-data days). Honest
// about how many weeks we hold (live data starts mid-October), never a fixed "12-week" claim.
export function usualWeekLabel(n) {
  if (!Number.isInteger(n) || n < 1) return "usual week";
  if (n === 1) return "usual week (from 1 week of data so far)";
  return `usual week (the average of the last ${n} weeks)`;
}

// Stale guard (same rule as the API's data_freshness): as_of is the last complete day in the build; the data is
// stale when that day ended more than 48 h ago, or when there is no as_of. The API also sends `stale`; either wins.
export const STALE_HOURS = 48;
export function dataAgeHours(asOf, now = new Date()) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(asOf || ""));
  if (!m) return null;
  const end = Date.UTC(+m[1], +m[2] - 1, +m[3] + 1);
  return (now.getTime() - end) / 3600000;
}
export function isStale(asOf, apiStale = false, now = new Date()) {
  const age = dataAgeHours(asOf, now);
  return apiStale === true || age === null || age > STALE_HOURS;
}
// Plain wording for the page header when the data is stale (null when fresh).
export function staleNotice(asOf, apiStale = false, now = new Date()) {
  if (!isStale(asOf, apiStale, now)) return null;
  if (dataAgeHours(asOf, now) === null) return "We can't confirm how recent this data is. Alerts are paused until it is refreshed.";
  return `This data runs to ${fmtDay(asOf)} and has not been refreshed since. Alerts are paused until it is.`;
}

// Short baselines: with the flag on, the weekly bars are hidden until a brand has MIN_BASELINE_WEEKS baseline weeks.
export const MIN_BASELINE_WEEKS = 3;
export function showWeeklyBars(baselineWeeks, hideShort = WATCHLIST_HIDE_SHORT_BASELINE) {
  if (!hideShort) return true;
  return Number.isInteger(baselineWeeks) && baselineWeeks >= MIN_BASELINE_WEEKS;
}

export function hourLabel(h) {
  if (h === null || h === undefined) return "–";
  const hh = String(h).padStart(2, "0");
  return `${hh}:00`;
}

export function fmtDay(iso) {
  if (!iso) return "";
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  return d.toLocaleDateString("en-IE", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

// "at least" share for campaign pairs (beta): the API gives a number for the brand and a ">= x%" string for markets
export function atLeast(v) {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "string") return v.replace(">=", "at least").trim();
  return `at least ${Math.round(v * 100)}%`;
}

export function togglePick(picks, slug, max = MAX_BRANDS) {
  if (picks.includes(slug)) return picks.filter((s) => s !== slug);
  if (picks.length >= max) return picks;
  return [...picks, slug];
}

// The builder withholds the weekly index while a brand's usual week is rebuilt after the 8 Dec 2026 fix
// (cadence.weekly_index_withheld == "baseline_reset"). The builder sends no date: the fix day plus 3 post-fix weeks
// is 28 Dec 2026, held here. One neutral line, shown instead of the weekly bars.
export const BASELINE_RESET_LINE = "Usual week being rebuilt; back on 28 Dec";
export function weeklyWithheld(cadence) {
  return cadence && cadence.weekly_index_withheld === "baseline_reset" ? BASELINE_RESET_LINE : null;
}

export function withheldText(reason) {
  // Decision 44 / 2026-12-14: a withheld market figure is dropped silently (the cell shows "-"), never explained
  // with brand or app numbers.
  void reason;
  return null;
}

// Webhook URL check mirrors the API (Slack or Microsoft Teams incoming webhooks, https only).
export function webhookKind(url) {
  let u;
  try {
    u = new URL(String(url || "").trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.username || u.password) return null;
  const h = u.host.toLowerCase();
  if (h === "hooks.slack.com") return "slack";
  if (/^[a-z0-9-]+\.webhook\.office\.com$/.test(h)) return "teams";
  if (/^outlook\.office(?:365)?\.com$/.test(h)) return "teams";
  if (/^prod-\d+\.[a-z0-9]+\.logic\.azure\.com(?::443)?$/.test(h)) return "teams";
  if (/^[a-z0-9.-]+\.environment\.api\.powerplatform\.com(?::443)?$/.test(h)) return "teams";
  return null;
}

// Walk any object and return the strings that contain a banned word (brand names excluded).
export function bannedStrings(obj, brandNames = []) {
  const hits = [];
  const walk = (o) => {
    if (typeof o === "string") {
      let s = o;
      for (const n of brandNames) s = s.split(n).join("");
      if (BANNED_WORDS.test(s)) hits.push(o);
    } else if (Array.isArray(o)) o.forEach(walk);
    else if (o && typeof o === "object") Object.values(o).forEach(walk);
  };
  walk(obj);
  return hits;
}

export async function api(getToken, path, opts = {}) {
  const base = API_URL || "";
  const token = await getToken();
  const r = await fetch(`${base}/web/watchlist${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(opts.headers || {}) },
  });
  let body = null;
  try {
    body = await r.json();
  } catch {
    body = null;
  }
  return { ok: r.ok, status: r.status, body };
}

// One name per market on Watch (UX round 2, 2026-12-19): the Explore names ("This week in" uses them). The Watchlist
// builder already sends them for most markets; a bare key (news, retail ...) is shown under its Explore name. The
// value sent back to the API stays the builder's label.
// Names from the one market list (utils/marketList.js, audit 2026-12-29 C10).
export const watchMarketName = (label) => {
  const k = String(label || "").trim().toLowerCase();
  return k && k !== "all" && (marketEntry(k) || k === WEB_MARKET_KEY) ? marketName(k) : label;
};
// "Shopping & beauty, News & weather or Games"
export function marketList(labels) {
  const names = [...new Set((labels || []).map(watchMarketName).filter(Boolean))];
  if (names.length < 2) return names.join("");
  return `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}`;
}

// Sale in the next 7 days (hub sale7d.py via the API, VITE_FEATURE_WATCHLIST_SALE7D): band word + up to 3 reasons.
// null when the flag is off or the page has no (or a malformed) sale7d block. The band, never a raw count.
export const SALE7D_LABEL = { high: "Likely", medium: "Possible", low: "Unlikely" };
export function sale7dLine(s, enabled = WATCHLIST_SALE7D) {
  if (!enabled || !s || !SALE7D_LABEL[s.band]) return null;
  const reasons = (Array.isArray(s.reasons) ? s.reasons : []).filter((r) => typeof r === "string" && r.trim()).slice(0, 3);
  return { band: s.band, label: SALE7D_LABEL[s.band], reasons: reasons.join("; ") };
}
