// Market tracker: the buyer picks a market instead of brands and gets a market-wide digest.
// Off unless VITE_FEATURE_MARKET_TRACKER=1 AND VITE_FEATURE_TRACKER=1 at build time (the pricing card also needs
// VITE_FEATURE_TRACKER_BILLING=1). The API side is off unless MARKET_TRACKER_ENABLED=1 (docs/tracker.md).
//   GET /web/tracker/markets  -> {markets: [{key, label, cadence}], max_markets}   public, the markets on sale
//   PUT /web/tracker/markets  {markets: [key]}                                   signed in, with access
// Checkout sends {plan, market}; the market is saved on the account when Stripe confirms the payment.
// Everything is market-wide: no app is named, counted or ranked.
import { DEV_PREVIEW, FEATURE_TRACKER } from "./tracker";

export const FEATURE_MARKET_TRACKER = FEATURE_TRACKER && import.meta.env.VITE_FEATURE_MARKET_TRACKER === "1";
const API_URL = import.meta.env.VITE_NOTIFLOW_API_URL;
const PREVIEW_KEY = "tracker-preview-market";

// Copy for each market. Which ones are on sale comes from the API (`open`); this list is the fallback.
export const MARKETS = [
  {
    key: "news",
    label: "News & weather",
    cadence: "weekly",
    blurb: "News, magazine and weather apps: how much the market sends, when, and what it leads with.",
  },
  {
    key: "streaming",
    label: "Entertainment & video",
    cadence: "weekly",
    blurb: "Streaming, short drama, video, music and audio, and event ticketing apps.",
  },
  {
    key: "games",
    label: "Mobile games",
    cadence: "monthly",
    blurb: "Every game category in the store. A monthly digest, as games send fewer pushes a week.",
  },
];

export const SAMPLE = {
  src: "/market-tracker/sample-entertainment-video-p1.png",
  width: 1080,
  height: 1350,
  alt:
    "Sample market digest, Entertainment & video, 23-29 Nov 2026. Tiles: 0.9 pushes per app a day for the median app, " +
    "0.97 times the 4-week norm, busiest send hour 08:00, 5% of pushes carried an offer. Alerts: Black Friday named in " +
    "3% of pushes (was 0.5%), gifts in 2% (was 0.5%), volume normal, timing steady. Charts: each day against a normal " +
    "day, and the share of pushes by hour this week against the 4 weeks before.",
  caption: "Entertainment & video, week of 23 Nov 2026. Page 1 of 2, live data.",
};

export function marketByKey(key) {
  return MARKETS.find((m) => m.key === key) || null;
}

export function cadenceText(m) {
  return m?.cadence === "monthly" ? "Monthly digest" : "Weekly digest";
}

// -> the markets on sale (MARKETS entries, in that order); falls back to all three when the API is unreachable.
export async function fetchMarkets() {
  if (DEV_PREVIEW) return MARKETS;
  try {
    const res = await fetch(`${API_URL}/web/tracker/markets`);
    if (!res.ok) return MARKETS;
    const body = await res.json();
    const open = new Set((body.markets || []).map((m) => m.key));
    const list = MARKETS.filter((m) => open.has(m.key));
    return list.length ? list : MARKETS;
  } catch {
    return MARKETS;
  }
}

export function openMarkets(me) {
  if (!me?.open_markets) return MARKETS;
  const list = MARKETS.filter((m) => me.open_markets.includes(m.key));
  return list.length ? list : MARKETS;
}

// Dev preview only: ?market=news seeds the saved market (for screenshots).
export function previewMarkets() {
  const seed = new URLSearchParams(window.location.search).get("market");
  if (seed) return [seed];
  try {
    return JSON.parse(window.localStorage.getItem(PREVIEW_KEY) || "[]");
  } catch {
    return [];
  }
}

export async function saveTrackerMarket(getToken, key) {
  if (DEV_PREVIEW) {
    try {
      window.localStorage.setItem(PREVIEW_KEY, JSON.stringify([key]));
    } catch {
      /* preview only */
    }
    return { markets: [key] };
  }
  const res = await fetch(`${API_URL}/web/tracker/markets`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${await getToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ markets: [key] }),
  });
  let body = {};
  try {
    body = await res.json();
  } catch {
    body = {};
  }
  if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
  return body;
}
