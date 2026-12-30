// Explore > Trending and Explore > Mentions (REQUEST-2026-12-30), flags TRENDING / MENTIONS (on by default, "0" = off;
// shown only once the API serves a build: probeTrendLive).
// Pure helpers so node --test can check them. Data: GET /web/explore/trending[/<term_id>], /web/explore/mentions
// [/<entity_id>] and /web/watchlist/trending|mentions?brand= (api app/routes/trending.py; docs trend-1.0 /
// mentions-1.0 built by insights). Shares and indices only: never a count, never how many brands we track.

// One line each: what it is, how to use it, why it matters (shown under the page title and in the guide).
export const INTRO = {
  trending: "Concepts brands have never used before, caught as they start to spread: a new product, format, slang word or campaign mechanic. Open one to see who used it first and how it spread, and use it before everyone does.",
  mentions: "The people, products, places and events brands name in their messages. Open one to see which sectors name it and when it peaked, and use the moment in your own copy.",
};

// Guide entries for these features live in src/content/guide.js (TREND_GUIDE_ITEMS), shown when the flags are on.

export const STATUS_TONE = {
  new: "border-sky-200 bg-sky-50 text-sky-800",
  breaking_out: "border-violet-200 bg-violet-50 text-violet-800",
  rising: "border-pink-200 bg-pink-50 text-pink-800",
  peaking: "border-amber-200 bg-amber-50 text-amber-900",
  fading: "border-slate-200 bg-slate-50 text-slate-700",
  seasonal: "border-emerald-200 bg-emerald-50 text-emerald-800",
};
export const STATUS_HINT = {
  new: "Never used in a brand message before",
  breaking_out: "Used rarely before, now spreading fast",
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

// Trending's three tabs (trend-1.1, Kieran 2026-12-30: novelty first). New and Breaking out read the API's tab=new
// list split by status; Trending is tab=trending (rising, peaking, fading, seasonal). Not a filter: open signed out.
export const VIEWS = [
  { key: "new", label: "New", api: "new", status: "new", hint: "Never used in a brand message before" },
  { key: "breaking", label: "Breaking out", api: "new", status: "breaking_out", hint: "Used rarely before, now spreading fast" },
  { key: "trending", label: "Rising and seasonal", api: "trending", status: null, hint: "Rising, peaking, fading and seasonal terms" },
];
export function readView(search = "") {
  const v = (new URLSearchParams(search || "").get("view") || "").trim().toLowerCase();
  return VIEWS.find((x) => x.key === v) || VIEWS[0];
}
// The list URL for a view, keeping the filters.
// The views the API has a build for: New and Breaking out need the trend-1.1 docs (body.tabs has "new"); before
// that only the rising / seasonal list exists and no view tabs are drawn.
export function liveViews(tabs) {
  const novel = Array.isArray(tabs) && tabs.includes("new");
  return novel ? VIEWS : VIEWS.filter((v) => v.api === "trending");
}
// The view to draw: the one asked for when the build has it, else the first the build has (the API answers the
// default request with tab "trending" when there is no novelty build).
export function shownView(view, data) {
  const views = liveViews(data?.tabs);
  if (data?.tab === "trending" && view.api !== "trending") return views.find((v) => v.api === "trending") || VIEWS[2];
  return views.find((v) => v.key === view.key) || views[0];
}
// HTTP status of a failed fetchExplore (0 = never reached the API).
export function statusOf(error) {
  return Number(error?.status) || Number((String(error?.message || "").match(/ (\d{3})$/) || [])[1]) || 0;
}
// A list answer that means "this feature has no build (503) or is off at the API (404)": the page goes to /explore
// instead of drawing an empty or warming page.
export function featureGone(error) {
  const st = statusOf(error);
  return st === 503 || st === 404;
}

// Is Trending / Mentions served? One public, cached GET of the signed-out list per page load; true only on a 200
// with a body. Off, warming (503), offline or any error = false, so the tabs stay hidden.
const liveCache = {};
export function probeTrendLive(apiUrl, kind, fetchImpl = typeof fetch === "function" ? fetch : null) {
  if (!apiUrl || !fetchImpl) return Promise.resolve(false);
  const key = `${apiUrl}|${kind}`;
  if (!liveCache[key]) {
    liveCache[key] = Promise.resolve()
      .then(() => fetchImpl(`${apiUrl}/web/explore/${kind}`, { headers: { Accept: "application/json" } }))
      .then((r) => (r && r.ok ? r.json().then((b) => !!b && typeof b === "object" && !b.error, () => false) : false))
      .catch(() => false);
  }
  return liveCache[key];
}
export function resetTrendLive() {
  for (const k of Object.keys(liveCache)) delete liveCache[k];
}

export function viewHref(base, view, f) {
  const q = new URLSearchParams(writeTrendFilters(f).slice(1));
  if (view !== "new") q.set("view", view);
  const s = q.toString();
  return `${base}${s ? `?${s}` : ""}`;
}
// "3 weeks ago" / "this week" from weeks_since_first.
export function weeksAgoText(n) {
  if (!Number.isFinite(n)) return "";
  if (n <= 0) return "this week";
  return n === 1 ? "1 week ago" : `${n} weeks ago`;
}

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
