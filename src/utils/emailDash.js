// Explore > Email for customers (flag VITE_FEATURE_EMAIL_INSIGHTS, default off; the API's EMAIL_INSIGHTS_ENABLED
// decides whether there is data). One page per view, each saying one thing:
//   /explore/email            the summary: one sentence per view, each linking to its detail page
//   /explore/email/when       send times (weekday x hour, day parts) and cadence bands
//   /explore/email/offers     stated % off, depth bands, "up to" framing (urgency once cleared)
//   /explore/email/subjects   subject length bands and subject features
//   /explore/email/welcome    the first week after sign-up (once cleared)
//   /explore/email/tools      email tools seen on brand websites: vendor families, consent tools
//   /explore/email/brands     your own and followed brands against the market's bands (Watchlist)
// API: GET /web/email/{overview,mix,subjects,welcome,esp,brand}?market=all|FR|..&window=4w|8w|12w
// Shares and bands only: the API sends no counts and this file never derives one. No e-mail text is shown.
// Pure helpers (node --test).
import { MARKET_NAMES } from "./emailSenders.js";

export const EMAIL_WINDOWS = { "4w": "Last 4 weeks", "8w": "Last 8 weeks", "12w": "Last 12 weeks" };
export const DEFAULT_WINDOW = "8w";
export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAY_NAMES = { Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday", Sat: "Saturday", Sun: "Sunday" };

// slug -> API view, page title, account need ("free" = signed in, "paid" = Watchlist)
export const EMAIL_VIEWS = [
  { slug: "when", api: "overview", title: "When brands send", need: "public" },
  { slug: "offers", api: "mix", title: "What they offer", need: "free" },
  { slug: "subjects", api: "subjects", title: "Subject lines", need: "free" },
  { slug: "welcome", api: "welcome", title: "The first week", need: "free" },
  { slug: "tools", api: "esp", title: "Email tools", need: "free" },
  { slug: "brands", api: "brand", title: "Your brands", need: "paid" },
];
export const viewBySlug = (slug) => EMAIL_VIEWS.find((v) => v.slug === slug) || null;

export const marketName = (m) => (m === "all" ? "All markets" : MARKET_NAMES[m] || m);
export const share = (x) => (x == null ? "–" : `${Math.round(x * 100)}%`);
export const dayName = (d) => DAY_NAMES[d] || d || "–";
export const hourText = (h) => (h == null ? "–" : `${String(h).padStart(2, "0")}:00`);
const lower = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);

// ?market=FR&window=4w -> {market, window}; unknown values fall back to all markets / 8 weeks.
export function readEmailFilters(search, markets = ["all"]) {
  const q = new URLSearchParams(search || "");
  const raw = q.get("market") || "";
  const m = raw.toLowerCase() === "all" ? "all" : raw.toUpperCase();
  const w = q.get("window") || "";
  return { market: markets.includes(m) ? m : "all", window: EMAIL_WINDOWS[w] ? w : DEFAULT_WINDOW };
}

export function writeEmailFilters({ market, window }) {
  const q = new URLSearchParams();
  if (market && market !== "all") q.set("market", market);
  if (window && window !== DEFAULT_WINDOW) q.set("window", window);
  const s = q.toString();
  return s ? `?${s}` : "";
}

export const isOpenView = (f) => f.market === "all" && f.window === DEFAULT_WINDOW;

// Heat-map colour bin 0..4 for a cell, relative to the busiest cell (one hue, light -> dark).
export function heatBin(value, max) {
  if (!value || !max) return 0;
  const r = value / max;
  return r >= 0.8 ? 4 : r >= 0.55 ? 3 : r >= 0.3 ? 2 : 1;
}

export function topShare(rows = []) {
  return rows.reduce((best, r) => (r && r.share != null && (!best || r.share > best.share) ? r : best), null);
}

// One sentence per view: the single message its summary card and detail page lead with. Null when not ready.
export function message(view, d) {
  if (!d || !d.ready) return null;
  switch (view) {
    case "when": {
      const p = d.peak || {};
      if (d.teaser) {
        const bits = [p.weekday && `on ${dayName(p.weekday)}`, p.daypart && `in the ${lower(p.daypart.replace(/ \(.*\)/, ""))}`].filter(Boolean);
        if (bits.length) return `Brand newsletters land most ${bits.join(" and ")}.`;
        return d.cadence?.typical ? `A typical brand sends ${lower(d.cadence.typical)}.` : null;
      }
      if (p.weekday) return `Most brand newsletters land on ${dayName(p.weekday)}, around ${hourText(p.hour)}.`;
      return d.cadence?.typical ? `A typical brand sends ${lower(d.cadence.typical)}.` : null;
    }
    case "offers": {
      const deep = topShare(d.depth);
      if (deep) return `${share(d.percent_share)} of a typical brand's emails state a % off, most often ${lower(deep.label)}.`;
      return `${share(d.percent_share)} of a typical brand's emails state a % off.`;
    }
    case "subjects": {
      const f = Object.fromEntries((d.features || []).map((x) => [x.key, x.share]));
      return `Most subject lines run ${lower(d.typical_length)}; ${share(f.emoji)} carry an emoji.`;
    }
    case "welcome":
      return d.typical_delay ? `The first email usually arrives ${welcomeWhen(d.typical_delay)}.` : null;
    case "tools": {
      const fam = topShare(d.families);
      return fam
        ? `${fam.label} tools are the most common we see on brand websites.`
        : `We see an email tool on ${share(d.detected_share)} of brand websites.`;
    }
    default:
      return null;
  }
}

function welcomeWhen(band) {
  const b = lower(band);
  if (b.startsWith("under")) return `within ${b.replace("under ", "")}`;
  if (b.startsWith("over")) return `after ${b.replace("over ", "")}`;
  return `within ${b}`;
}

// Watchlist rows: where the brand sits against the market band, in words.
export const POSITION_TEXT = { below: "Below the market", within: "In line with the market", above: "Above the market" };

export async function fetchEmailView(apiUrl, api, { market, window } = {}, { token, fetchImpl = globalThis.fetch } = {}) {
  const q = new URLSearchParams();
  if (market) q.set("market", market);
  if (window) q.set("window", window);
  const res = await fetchImpl(`${apiUrl}/web/email/${api}${q.toString() ? `?${q}` : ""}`,
    token ? { headers: { Authorization: `Bearer ${token}` } } : undefined);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(`email ${api} ${res.status}`);
    err.status = res.status;
    err.code = res.status === 401 ? "sign_up" : res.status === 403 ? "upgrade" : res.status === 404 ? "off" : "retry";
    throw err;
  }
  return body;
}

// Words this page must never use (capture method; decision 50 / spec section 0). Tested over the page sources.
export const BANNED_WORDS = [/\bphones?\b/i, /\bdevices?\b/i, /emulator/i, /\bPi\b/, /\bpanel\b/i, /monitored/i, /collector/i,
  /\bobserved\b/i, /\bcollection\b/i, /captur/i, /scrap/i, /open rate/i, /click rate/i, /not enough data/i];
