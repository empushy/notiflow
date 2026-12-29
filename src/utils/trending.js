// Explore > Trending and Explore > Mentions (REQUEST-2026-12-30), flags TRENDING / MENTIONS (off unless exactly "1").
// Pure helpers so node --test can check them. Data: GET /web/explore/trending[/<term_id>], /web/explore/mentions
// [/<entity_id>] and /web/watchlist/trending|mentions?brand= (api app/routes/trending.py; docs trend-1.0 /
// mentions-1.0 built by insights). Shares and indices only: never a count, never how many brands we track.

// One line each: what it is, how to use it, why it matters (shown under the page title and in the guide).
export const INTRO = {
  trending: "Words and short phrases starting to appear across many brands at once. Pick a country, sector or channel, open a term to see where it is spreading, and use it before it peaks.",
  mentions: "The people, products, places and events brands name in their messages. Open one to see which sectors name it and when it peaked, and use the moment in your own copy.",
};

// Guide entries (what / how / value / example), for /guide when the docs page lists these features.
export const GUIDE = [
  {
    id: "explore-trending",
    title: "Trending",
    to: "/explore/trending",
    plan: "Free (signed out: this week's top five)",
    what: "Words and short phrases that are starting to appear across many brands at once, with a status: new, rising, peaking, fading or seasonal.",
    how: "Open Explore > Trending, filter by country, sector, channel and day or week, then open a term for its trend line, where it spread first and related terms.",
    value: "Shows a theme before it peaks, so you can join it early or skip one that is already fading.",
    example: "\"boxing day sale\" turns Rising in retail email on 19 Dec, a week before the day itself: plan your own send before the crowd.",
  },
  {
    id: "explore-mentions",
    title: "Mentions",
    to: "/explore/mentions",
    plan: "Free (signed out: this week's top five of each type)",
    what: "The public figures, products, places, events and hashtags brands name, as a share of messages, with what is rising.",
    how: "Open Explore > Mentions, pick a type or filter, then open one to see the sectors that name it, its peak and what it is named with.",
    value: "Tells you which moments and names your market is using now, and which are about to be everywhere.",
    example: "A singer named by music, ticketing and retail brands, peaking on a tour date: a reason to time your own message.",
  },
  {
    id: "watchlist-terms",
    title: "Terms and mentions of your rivals",
    to: "/watch",
    plan: "Watchlist",
    what: "On a watched brand's page: the trending terms it started using (early, on time or late against its market) and what it names more than its market does.",
    how: "Open a rival you watch on Watch. The two cards sit under Coming up.",
    value: "Shows whether a rival is ahead of a trend or copying it, and which names and places it leans on.",
    example: "A rival started \"advent calendar\" a week before its market and names Paris four times as often as its market does.",
  },
];

export const STATUS_TONE = {
  new: "border-sky-200 bg-sky-50 text-sky-800",
  rising: "border-pink-200 bg-pink-50 text-pink-800",
  peaking: "border-amber-200 bg-amber-50 text-amber-900",
  fading: "border-slate-200 bg-slate-50 text-slate-700",
  seasonal: "border-emerald-200 bg-emerald-50 text-emerald-800",
};
export const STATUS_HINT = {
  new: "Not used in the year before",
  rising: "Used more each week",
  peaking: "At its top",
  fading: "Past its peak",
  seasonal: "Returns at this time each year",
};
export const CHANNEL_LABELS = { all: "All channels", mobile: "Mobile push", web: "Web push", email: "Email" };
export const WINDOW_LABELS = { week: "Last week", day: "Last 14 days" };
export const BAND_LABELS = { wide: "Used widely", broad: "Used broadly", emerging: "Starting to spread" };
export const VS_MARKET = { early: "Early", on_time: "On time", late: "Late" };

export const FILTER_KEYS = ["window", "market", "channel", "sector", "type"];

// Filters from the URL: only known keys, "all" / default dropped.
export function readTrendFilters(search = "") {
  const q = new URLSearchParams(search || "");
  const f = { window: "week", market: "all", channel: "all", sector: "all", type: "all" };
  for (const k of FILTER_KEYS) {
    const v = (q.get(k) || "").trim();
    if (!v) continue;
    if (k === "market") f.market = v.toLowerCase() === "all" ? "all" : v.toUpperCase().slice(0, 2);
    else f[k] = v.toLowerCase().slice(0, 40);
  }
  return f;
}

export function isDefaultView(f) {
  return f.window === "week" && f.market === "all" && f.channel === "all" && f.sector === "all" && (f.type || "all") === "all";
}

// The query string for these filters (defaults left out), "" when nothing is picked.
export function writeTrendFilters(f = {}) {
  const q = new URLSearchParams();
  for (const k of FILTER_KEYS) {
    const v = f[k];
    if (!v || v === "all" || (k === "window" && v === "week")) continue;
    q.set(k, v);
  }
  const s = q.toString();
  return s ? `?${s}` : "";
}

// API params for a list (the API's defaults are left out).
export function listParams(f) {
  return Object.fromEntries(new URLSearchParams(writeTrendFilters(f).slice(1)));
}

// "1.8%" / "0.4%" / "<0.1%" for share_pct (already a percent).
export function pctText(v) {
  if (!Number.isFinite(v)) return "";
  if (v > 0 && v < 0.1) return "<0.1%";
  return `${v >= 10 ? Math.round(v) : Math.round(v * 10) / 10}%`;
}

// growth_index (100 = its usual share) as words: "6.4x its usual share", "up 40%", "new".
export function growthText(g) {
  if (g == null || !Number.isFinite(g)) return "New";
  if (g >= 200) return `${Math.round(g / 10) / 10}x its usual share`;
  if (g > 100) return `Up ${Math.round(g - 100)}%`;
  if (g < 100) return `Down ${Math.round(100 - g)}%`;
  return "As usual";
}

// lift_index (brand share / market share x 100) as words.
export function liftText(l) {
  if (!Number.isFinite(l)) return "";
  if (l >= 150) return `${Math.round(l / 10) / 10}x its market`;
  if (l <= 66) return "Less than its market";
  return "About as often as its market";
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function dayText(iso, year = false) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "");
  if (!m) return "";
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]}${year ? ` ${m[1]}` : ""}`;
}

export function periodText(p) {
  if (!p?.start || !p?.end) return "";
  return `${dayText(p.start)} to ${dayText(p.end, true)}`;
}

// Spark numbers (0-100, null = gap) -> rows for components/explore/parts Spark ({index}).
export function sparkRows(spark) {
  return (Array.isArray(spark) ? spark : []).map((v) => ({ index: Number.isFinite(v) ? v : null }));
}

// Weekly / daily series -> recharts rows.
export function seriesRows(rows, key = "week") {
  return (Array.isArray(rows) ? rows : []).map((r) => ({ label: dayText(r[key]), index: Number.isFinite(r.index) ? r.index : null }));
}

// Market keys -> names ("GB" -> "United Kingdom") from the filters block; unknown keys stay as they are.
export function namesOf(keys, rows) {
  const by = Object.fromEntries((rows || []).map((r) => [r.key, r.label]));
  return (keys || []).map((k) => by[k] || k);
}

export function listJoin(names) {
  const n = (names || []).filter(Boolean);
  if (n.length <= 1) return n.join("");
  return `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`;
}

// The URL of a term or entity page (ids are slugs or Wikidata ids; "nf:" ids stay encoded).
export const termHref = (id) => `/explore/trending/${encodeURIComponent(id)}`;
export const entityHref = (id) => `/explore/mentions/${encodeURIComponent(id)}`;

// Brand level (Watchlist): GET /web/watchlist/<kind>?brand=. null when the feature is off or there is no doc (404).
export async function watchTrend(apiUrl, kind, brand, { token, fetchImpl } = {}) {
  const url = `${apiUrl}/web/watchlist/${kind}?brand=${encodeURIComponent(brand)}`;
  const r = await (fetchImpl || globalThis.fetch)(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (r.status === 404 || r.status === 403) return null;
  if (!r.ok) {
    const e = new Error(`watchlist ${kind} ${r.status}`);
    e.status = r.status;
    throw e;
  }
  return r.json();
}
