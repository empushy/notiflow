// Explore v2 (decision 33 follow-up; insights spec 2026-12-10): filters in the URL, the /web/explore/* calls and
// small formatters. Pure except the fetch helpers, so `node --test` can import it.
import { getCache } from "./getCache.js";
import { countryLabel } from "./countries.js";
import { PUSH_CHANNELS, WEB_MARKET, channelLabel, marketFor } from "./channels.js";
import { MARKET_PICKERS, RUN8_WEB, WEBPUSH_CHANNEL } from "../flags.js";
import { rankingDefs } from "./validatedLabels.js";
import { WEB_MARKET_KEY, marketEntry, marketName, resolveMarketKey, sameMarket } from "./marketList.js";

// Labels for every look-back the builder may publish; the bar lists only the windows meta has.
export const WINDOW_LABEL = {
  "2w": "Last 2 weeks", "4w": "Last 4 weeks", "8w": "Last 8 weeks", "12w": "Last 12 weeks", "13w": "Last quarter", "52w": "Last year",
};
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// Filters <-> URL (?sector=&window=&compare=&brand=): links and shared views reproduce the same view. The push "market"
// is the sector: it is written as ?sector= (the shared push + email name, utils/channelFilters.js) and the old ?market=
// still reads, so older links keep working. ?channel=mobile|web is the top-level channel (utils/channels.js; absent =
// all push): Web push pins the market to the web market, Mobile push leaves it out.
export function readFilters(search, meta) {
  const q = new URLSearchParams(search || "");
  const windows = meta?.windows || {};
  const def = meta?.default_window || "8w";
  const window = windows[q.get("window")] ? q.get("window") : def;
  const markets = (windows[window]?.markets || []).map((m) => m.key);
  const c = (q.get("channel") || "all").toLowerCase();
  const channel = PUSH_CHANNELS.includes(c) && (c !== "web" || markets.includes(WEB_MARKET)) ? c : "all";
  // run 3 item 12: ?sector=fitness or health reads as the one market the API answers for (lifestyle)
  const m = resolveMarketKey(marketFor(channel, (q.get("sector") || q.get("market") || "all").toLowerCase()), markets);
  // brand: a slug (the API checks it is a listed brand); one brand overlays its figures on its market
  const b = (q.get("brand") || "").toLowerCase();
  const country = (q.get("country") || "").toUpperCase();
  const f = { channel, market: markets.includes(m) ? m : "all", window, compare: q.get("compare") !== "off", brand: /^[a-z0-9-]{1,80}$/.test(b) ? b : "" };
  // a country only when the API lists it (absent = every country)
  return pushCountries(meta, window).some((c) => c.key === country) ? { ...f, country } : f;
}

// Country markets for push (Claire, every-persona D, 2026-12-29: FR / ES / IT / BE). Push Explore is built per sector
// today (the API echoes a country as not applied), so the chip shows only when the API's /web/explore/meta lists
// `countries: [{key: "FR", label: "France"}]`; the page then sends ?country=FR. [] until then (nothing is shown).
// Run 3: a window may list its own (`windows.<w>.countries`); else the top-level list.
export function pushCountries(meta, window = "") {
  const own = window ? meta?.windows?.[window]?.countries : null;
  const rows = Array.isArray(own) && own.length ? own : Array.isArray(meta?.countries) ? meta.countries : [];
  return rows
    .map((c) => (typeof c === "string" ? { key: c } : c))
    .filter((c) => c && /^[A-Z]{2}$/.test(String(c.key || "")))
    .map((c) => ({ key: c.key, label: countryLabel(c.key, c.label) }));
}

// The sector a link named, even when readFilters dropped it because this window has no figures for it (R9, audit
// 2026-12-29): a sector link must never fall back to all-market figures, so the page says so instead
// (sectorLinkState). "" when no sector was asked, or under Web push (it pins its own market).
export function askedSector(search) {
  const q = new URLSearchParams(search || "");
  if ((q.get("channel") || "").toLowerCase() === "web") return "";
  // an email country (?market=FR) is not a push sector (as in utils/channels channelHref)
  const m = /^[A-Z]{2}$/.test(q.get("market") || "") ? "" : q.get("market");
  const raw = (q.get("sector") || m || "").trim().toLowerCase();
  return raw && raw !== "all" && raw !== "web" && /^[a-z0-9_-]{1,48}$/.test(raw) ? raw : "";
}

export function writeFilters(f, meta) {
  const q = new URLSearchParams();
  const channel = PUSH_CHANNELS.includes(f.channel) ? f.channel : "all";
  if (channel !== "all") q.set("channel", channel);
  if (f.market && f.market !== "all" && channel !== "web") q.set("sector", f.market);
  if (f.window && f.window !== (meta?.default_window || "8w")) q.set("window", f.window);
  if (f.compare === false) q.set("compare", "off");
  if (f.brand) q.set("brand", f.brand);
  if (f.country && f.country !== "all") q.set("country", f.country);
  const s = q.toString();
  return s ? `?${s}` : "";
}

export function marketLabel(meta, window, key) {
  if (!key || key === "all") return "All markets";
  // one market list (utils/marketList.js, audit 2026-12-29 C10): its name wherever it has one
  if (MARKET_PICKERS && (marketEntry(key) || key === WEB_MARKET_KEY)) return marketName(key);
  return (meta?.windows?.[window]?.markets || []).find((m) => m.key === key)?.label || key;
}

// Lower-case market name for headings ("When shopping & beauty apps push").
export function marketNoun(label) {
  return label === "All markets" ? "apps" : `${label.toLowerCase()} apps`;
}

export const pct = (x, d = 0) => (x == null ? "–" : `${(x * 100).toFixed(d)}%`);
export const hh = (h) => (h == null ? "–" : `${String(h).padStart(2, "0")}:00`);

// Difference in percentage points, signed ("+4 pts"), or null when either side is missing.
export function deltaPts(now, before) {
  if (now == null || before == null) return null;
  const d = Math.round((now - before) * 100);
  if (d === 0) return "same";
  return `${d > 0 ? "+" : "−"}${Math.abs(d)} pts`;
}

// Sparkline path for the weekly index (withheld weeks are gaps). Returns [{d, last:{x,y}}] segments.
export function sparkSegments(rows, width = 120, height = 28, pad = 3) {
  const vals = (rows || []).map((r) => (Number.isFinite(r?.index) ? r.index : null));
  const ok = vals.filter((v) => v != null);
  if (!ok.length) return { segments: [], last: null };
  const lo = Math.min(...ok, 100), hi = Math.max(...ok, 100);
  const x = (i) => pad + (i * (width - 2 * pad)) / Math.max(1, vals.length - 1);
  const y = (v) => (hi === lo ? height / 2 : pad + ((hi - v) * (height - 2 * pad)) / (hi - lo));
  const segments = [];
  let cur = [];
  vals.forEach((v, i) => {
    if (v == null) {
      if (cur.length) segments.push(cur);
      cur = [];
    } else cur.push([x(i), y(v)]);
  });
  if (cur.length) segments.push(cur);
  const li = vals.map((v, i) => (v == null ? -1 : i)).filter((i) => i >= 0).pop();
  return {
    segments: segments.map((s) => s.map(([a, b], j) => `${j ? "L" : "M"}${a.toFixed(1)},${b.toFixed(1)}`).join(" ")),
    last: { x: x(li), y: y(vals[li]) },
    base: y(100),
  };
}

// Stored push text is "title. body"; when the title already ends in ! ? … : or . the join left "goals!. Next" or
// "sale.. Shop". Drop the extra full stop (a real "..." is kept).
// Run 6 item 18: also after an emoji that follows the mark ("Ready? 😔." -> "Ready? 😔").
export function cleanJoin(s) {
  return String(s || "")
    .replace(/([!?…:](?:\s*[\p{Extended_Pictographic}\u{FE0F}\u{200D}])*)\.(?=\s|$)/gu, "$1")
    .replace(/([^.])\.\.(?=\s|$)/g, "$1.");
}

// The heat-map ramp: bins 0..4 from the builder (50/70/85/95th percentiles), one hue light -> dark.
export const HEAT_RAMP = ["#fdf2f8", "#fbcfe8", "#f472b6", "#db2777", "#9d174d"];
export const HEAT_LEGEND = ["quiet", "", "", "", "busiest"];

// Explore figures are rebuilt once a day: a page that asks again within EXPLORE_TTL_MS (Watch and Explore both read
// overview/pace/when; tab switches remount them) gets the answer it already has, and two cards asking at once share
// one call. Only the browser path is cached; a test passing fetchImpl always fetches.
export const EXPLORE_TTL_MS = 5 * 60 * 1000;

export async function fetchExplore(apiUrl, path, params = {}, { token, fetchImpl } = {}) {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== ""));
  const url = `${apiUrl}/web/explore/${path}${q.toString() ? `?${q}` : ""}`;
  const load = async () => {
    const r = await (fetchImpl || globalThis.fetch)(url, token ? { headers: { Authorization: `Bearer ${token}` } } : undefined);
    if (!r.ok) {
      const e = new Error(`explore ${path} ${r.status}`);
      e.status = r.status;
      throw e;
    }
    return r.json();
  };
  if (fetchImpl) return load();
  return getCache.cached(`explore ${url} ${token || ""}`, EXPLORE_TTL_MS, load);
}

// What a failed /web/explore call shows (2026-12-15: a signed-in market switch showed "This couldn't be loaded"):
//   "sign_in"      401: the account gate (signed out) or "sign in again" (signed in, session expired); never an error
//   "upgrade"      402/403: a paid-tier gate: the upgrade prompt
//   "unavailable"  400/404: no figures for this market or look-back: a note, no retry
//   "retry"        anything else (503 rebuilding, network, 5xx): the error box with Try again
export function errorKind(error) {
  const st = Number(error?.status) || Number((String(error?.message || "").match(/ (\d{3})$/) || [])[1]) || 0;
  if (st === 401) return "sign_in";
  if (st === 402 || st === 403) return "upgrade";
  if (st === 400 || st === 404) return "unavailable";
  return "retry";
}

// The retry box's line. No HTTP status = the request never reached the API (offline, blocked, DNS): say so instead of
// "being rebuilt", which sent people to wait for a rebuild that was not happening (UX audit 2026-12-18).
export const RETRY_REBUILD = "The figures are being rebuilt. Please try again in a moment.";
export const RETRY_OFFLINE = "We couldn't reach NotiFlow. Check your connection, then try again.";
export function retryText(error) {
  const st = Number(error?.status) || Number((String(error?.message || "").match(/ (\d{3})$/) || [])[1]) || 0;
  return st ? RETRY_REBUILD : RETRY_OFFLINE;
}

let metaMemo = null;
export function loadMeta(apiUrl, opts) {
  if (!metaMemo) metaMemo = fetchExplore(apiUrl, "meta", {}, opts).catch((e) => ((metaMemo = null), Promise.reject(e)));
  return metaMemo;
}
export function _resetExploreCache() {
  metaMemo = null;
  getCache.clear();
}

// ---------------------------------------------------------------- step 3: brands, compare, rankings
// The picker typeahead (decision 47, 2026-12-14): /web/explore/brands?q= answers at most 8 matches, never the list or
// a total; ?key= resolves one brand already in the URL. Rows come back as BrandCombobox wants them.
// opts.channel narrows to one push channel; with opts.token (signed in) one letter is enough.
export function searchExploreBrands(apiUrl, meta, q, opts = {}) {
  const text = String(q || "").trim();
  if (!text) return Promise.resolve([]);
  const { channel, ...rest } = opts || {};
  return fetchExplore(apiUrl, "brands", { q: text, channel: channel && channel !== "all" ? channel : null }, rest).then((r) => toPicker(r.brands, meta));
}
// The brand filter's hints on focus (channels, 2026-12-20): the top 8 brands of the market and channel by public
// brand size (store installs for apps, site popularity rank for web push), never by how much they send. Signed in
// only (opts.token). No counts and no total come back.
export function topExploreBrands(apiUrl, meta, { channel = "all", market = "all" } = {}, opts = {}) {
  if (!opts?.token) return Promise.resolve([]);
  const params = { top: 1, channel: channel !== "all" ? channel : null, market: market !== "all" ? market : null };
  return fetchExplore(apiUrl, "brands", params, opts).then((r) => toPicker(r.brands, meta));
}
export function exploreBrandByKey(apiUrl, meta, key, opts) {
  if (!key) return Promise.resolve(null);
  return fetchExplore(apiUrl, "brands", { key }, opts).then((r) => toPicker(r.brands, meta)[0] || null);
}
export function toPicker(brands, meta) {
  const labels = Object.fromEntries((meta?.windows?.[meta?.default_window || "8w"]?.markets || []).map((m) => [m.key, m.label]));
  return (brands || []).map((b) => ({ name: b.name, slug: b.key, market: labels[b.market] || "Other apps", icon: b.icon, marketKey: b.market }));
}

// Metrics shared by the brand strip and Compare: [key, label, format, kind]. kind "share" draws a meter.
// Persona run 8 R8-3 (RUN8_WEB): no per-brand pushes-a-day figure (a volume); ALL_BRAND_METRICS keeps the run 7 list.
export const ALL_BRAND_METRICS = [
  ["per_day", "Pushes per day", (v) => (v == null ? "–" : v.toFixed(1)), "rate"],
  ["emoji", "Pushes with an emoji", (v) => pct(v), "share"],
  ["offer", "Name a price, % off or code", (v) => pct(v), "share"],
  ["question", "Ask a question", (v) => pct(v), "share"],
  ["offer_depth", "Typical % off named", (v) => (v == null ? "–" : `${Math.round(v)}%`), "rate"],
  ["peak_hour", "Busiest hour", (v) => hh(v), "hour"],
  ["hour_consistency", "Within an hour of it", (v) => pct(v), "share"],
  ["quiet_share", "Late-night share (23:00 to 06:59)", (v) => pct(v), "share"],
  ["chars", "Typical length", (v) => (v == null ? "–" : `${v} chars`), "rate"],
];
export const VOLUME_KEYS = ["per_day"];
export function brandMetrics(run8 = RUN8_WEB) {
  return run8 ? ALL_BRAND_METRICS.filter(([k]) => !VOLUME_KEYS.includes(k)) : ALL_BRAND_METRICS;
}
export const BRAND_METRICS = brandMetrics();

// Run 8 R8-3/R8-4: rankings never rank brands by how much they send (licence v1.1), and an offer note from an older
// build that says "matching the wording" names the model instead. The API drops these too; the page checks again.
export const OFFER_MODEL_NOTE = "share of pushes NotiFlow's offer model reads as naming a price, % off or code (model label)";
export function outwardRankingDefs(defs, run8 = RUN8_WEB) {
  if (!run8) return rankingDefs(defs);
  return rankingDefs(defs)
    .filter((d) => d && !VOLUME_KEYS.includes(d.unit) && !VOLUME_KEYS.includes(d.key))
    .map((d) => (/matching the wording/i.test(String(d.note || "")) ? { ...d, note: OFFER_MODEL_NOTE, source: "model" } : d));
}

// The agreed ranking caps (decision 47): free and signed-out top 3, Watchlist top 10 (thin markets 5 or 3, set by the
// API's shown_top). The API already caps; the page caps again so a server slip can never show a longer ranking.
export const RANK_CAP = Object.freeze({ free: 3, paid: 10 });

// Compare brands in the URL (audit 2026-12-29 signed-in row 11): a free or signed-out visitor with more brands than
// the free cap in ?brands= used to hang on the API's refusal. Cut to the first `freeCompare` before fetching (and
// say why); Watchlist keeps up to `watchlistCompare`. Duplicates drop out. -> {keys, cut}
export function compareKeys(keys, paid, limits = { free: 2, paid: 6 }) {
  const uniq = [...new Set(keys || [])];
  const cap = paid ? limits.paid : limits.free;
  return { keys: uniq.slice(0, cap), cut: uniq.length > cap };
}
// Ties share a rank ("=1", UX round 2, 2026-12-19): the API sends rank 1, 1, 1, 4 with tied brands in name order; the
// page keeps that order (sorting by name again inside a shared rank when it has the names) and never breaks a tie.
export function shownRankRows(table, tier, nameOf = null) {
  const cap = Math.min(tier === "paid" ? RANK_CAP.paid : RANK_CAP.free, table?.shown_top || Infinity);
  const rows = (table?.rows || []).map((r, i) => ({ ...r, rank: r.rank || i + 1 }));
  if (nameOf) {
    const name = (r) => String(nameOf(r.key) || r.key).toLowerCase();
    rows.sort((a, b) => a.rank - b.rank || (a.rank === b.rank ? name(a).localeCompare(name(b)) : 0));
  }
  return rows.filter((r) => r.rank <= cap).slice(0, cap);
}

const ORD = (n) => {
  const t = n % 100;
  if (t >= 11 && t <= 13) return `${n}th`;
  return `${n}${{ 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th"}`;
};

// A shown row's place: "=1" when it shares the rank (with a shown row or, per the API's `tied`, one not shown), and
// what a screen reader hears ("joint 1st").
export function rankPlace(row, rows) {
  const tied = !!row.tied || (rows || []).filter((r) => r.rank === row.rank).length > 1;
  return tied ? { text: `=${row.rank}`, label: `joint ${ORD(row.rank)}` } : { text: String(row.rank), label: ORD(row.rank) };
}

// A ranking value as text, by the unit the builder gives it.
export function rankValue(unit, row) {
  const v = row?.value;
  if (v == null) return "–";
  if (unit === "share") return pct(v);
  if (unit === "pct_off") return `${v}% off`;
  if (unit === "per_day") return `${Number(v).toFixed(1)} a day`;
  if (unit === "date") {
    const d = new Date(`${v}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
    return row.by ? `by ${d}` : d;
  }
  return String(v);
}

// Download the paid CSV export (needs the token; the API answers 403 to everyone else).
export async function downloadRankingsCsv(apiUrl, params, token, fetchImpl = globalThis.fetch) {
  const q = new URLSearchParams(params);
  const r = await fetchImpl(`${apiUrl}/web/explore/rankings.csv?${q}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) throw new Error(`rankings.csv ${r.status}`);
  const blob = await r.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `notiflow-rankings-${params.market || "all"}-${params.window || "8w"}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------------------------------------------------------------- filter matrix (Kieran via coordinator, 2026-12-10)
// Every Explore card either responds to a filter or says its fixed scope in its header; filters a tab cannot use are
// disabled with a reason, never left live and ignored. Signed out: all markets and the default window only (the API
// answers 401 sign_up for anything else); the other options show locked and open the sign-up sheet.
export const FILTER_KEYS = ["market", "brand", "window", "compare"];

// true = the filter applies on this tab; a string = disabled, with this reason as the tooltip.
export const TAB_FILTERS = {
  overview: { market: true, brand: true, window: true, compare: true },
  when: { market: true, brand: true, window: true, compare: true },
  tone: { market: true, brand: true, window: true, compare: true },
  rankings: {
    market: true,
    brand: "Rankings are per market; brand doesn't apply.",
    window: true,
    compare: "Rankings cover the chosen weeks only; there is no year-ago ranking.",
  },
  compare: {
    market: "Each brand is set against its own market; pick brands below.",
    brand: "Pick the brands to compare below the bar.",
    window: true,
    compare: "Brand comparisons cover the chosen weeks only.",
  },
};

// Cards per tab: the filters each responds to, and the fixed scope it states for the others. marketAs / brandAs say
// how a response reads in the card's scope line ({b} = the brand's name; "" = no extra words).
const STRIP = { responds: ["brand", "window"], fixed: { market: "against the brand's own market", compare: "no year-ago view" } };
export const CARDS = {
  overview: {
    strip: STRIP,
    findings: { responds: ["market", "window"], fixed: { brand: "all brands", compare: "always against last year" } },
    tiles: { responds: ["market", "brand", "window", "compare"], marketAs: "with", brandAs: "{b} under each figure", fixed: {} },
    markets: { responds: ["market", "brand", "window"], marketAs: "highlight", brandAs: "", fixed: { compare: "no year-ago line" } },
  },
  when: {
    strip: STRIP,
    heat: { responds: ["market", "window", "compare"], fixed: { brand: "all brands in the market" } },
    weekday: { responds: ["market", "window", "compare"], fixed: { brand: "all brands in the market" } },
    tiles: { responds: ["market", "brand", "window", "compare"], brandAs: "{b} under each figure", fixed: {} },
  },
  tone: {
    strip: STRIP,
    families: { responds: ["market", "brand", "window", "compare"], brandAs: "dot: {b}", fixed: {} },
    trend: { responds: ["market", "window"], fixed: { brand: "all brands in the market", compare: "no year-ago line" } },
  },
  rankings: { tables: { responds: ["market", "window"], fixed: {} } },
  compare: { table: { responds: ["window"], fixed: {} } },
};

const cap = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);

// The scope line under a card's title, e.g. "Shopping & beauty · last 8 weeks · vs same weeks last year".
export function cardScope(tab, card, { filters, meta, brandName = "" }) {
  const def = CARDS[tab]?.[card];
  const applies = TAB_FILTERS[tab] || {};
  if (!def || !filters) return "";
  const on = (f) => def.responds.includes(f);
  const parts = [];
  if (applies.market === true) {
    const label = marketLabel(meta, filters.window, filters.market);
    const all = label === "All markets";
    if (!on("market")) parts.push(def.fixed.market);
    else if (def.marketAs === "with") parts.push(all ? label : "all markets, with " + label);
    else if (def.marketAs === "highlight") parts.push(all ? label : label + " highlighted");
    else parts.push(label);
  }
  parts.push((WINDOW_LABEL[filters.window] || filters.window || "").toLowerCase());
  if (applies.compare === true && filters.compare) parts.push(on("compare") ? "vs same weeks last year" : def.fixed.compare);
  if (applies.brand === true && filters.brand && brandName) {
    const t = on("brand") ? (def.brandAs ?? "").replace("{b}", brandName) : def.fixed.brand;
    if (t) parts.push(t);
  }
  return cap(parts.filter(Boolean).join(" · "));
}

// The one summary line under the bar.
export function filterSummary(tab, filters, meta, brandName = "") {
  const applies = TAB_FILTERS[tab] || TAB_FILTERS.overview;
  const parts = [];
  if (filters.channel && filters.channel !== "all") parts.push(channelLabel(filters.channel));
  if (filters.channel === "web") {
    /* one market: the channel names it */
  } else if (applies.market === true) parts.push(marketLabel(meta, filters.window, filters.market));
  else parts.push("the brands you pick, each against its own market");
  if (applies.brand === true && filters.brand && brandName) parts.push(brandName + " vs its market");
  const win = (WINDOW_LABEL[filters.window] || filters.window || "").toLowerCase();
  parts.push(applies.compare === true && filters.compare ? win + " vs same weeks last year" : win);
  return "Showing: " + parts.join(" · ");
}

// Reset keeps the channel (it is the switch above the bar, not one of the bar's filters).
export const defaultFilters = (meta, channel = "all") => ({
  channel, market: marketFor(channel, "all"), window: meta?.default_window || "8w", compare: true, brand: "",
});

export function isDefaultFilters(f, meta) {
  const d = defaultFilters(meta, f?.channel || "all");
  return !!f && f.market === d.market && f.window === d.window && f.compare === d.compare && !f.brand;
}

// Web push as a channel (2026-12-31, VITE_FEATURE_WEBPUSH_CHANNEL, "0" = off): the Web push channel is open signed
// out at the default window, like All push (the API serves /web/explore/*?channel=web publicly). Off, it needs an
// account as before.
export const webLocked = (f, webChannel = WEBPUSH_CHANNEL) => f?.channel === "web" && !webChannel;

// Signed out: only all markets, the default window and no brand (web push is a market, so the Web push channel needs
// an account too, as before). needsAccount says a URL asks for more.
export function needsAccount(f, meta) {
  const d = defaultFilters(meta);
  const webOpen = f?.channel === "web" && !webLocked(f) && f.market === WEB_MARKET;
  return !!f && ((f.market !== "all" && !webOpen) || f.window !== d.window || !!f.brand || webLocked(f));
}
export function openFilters(f, meta) {
  const d = defaultFilters(meta);
  return { ...f, channel: webLocked(f) ? "all" : f?.channel || "all", market: "all", window: d.window, brand: "" };
}

// R9 (audit 2026-12-29): signed out, a sector link (/explore/when?sector=retail) keeps its sector. Only the window,
// the brand and the Web push channel still need an account (they open the sign-up sheet over the open view); the
// sector stays in the filters, so each section either shows that sector's figures or an explicit gate, never the
// all-market figures under the sector's name.
export function signedOutView(asked, meta) {
  if (!asked) return { filters: asked, locked: false };
  const d = defaultFilters(meta);
  const locked = asked.window !== d.window || !!asked.brand || webLocked(asked);
  if (!locked) return { filters: asked, locked: false };
  const open = openFilters(asked, meta);
  return { filters: { ...open, market: webLocked(asked) ? "all" : asked.market }, locked: true };
}

// What a sector link (asked = askedSector(search)) may show before any figures load:
//   "ok"          no sector asked, or the sector has figures in this window: show the section
//   "soon"        a "coming soon" market (shown disabled in the pickers): say so, no figures
//   "missing"     a sector the window has no figures for (or an unknown key): say so, no figures
// isSoon: (key) => bool, from utils/marketList (passed in so the flag decides).
export function sectorLinkState(asked, filters, isSoon = () => false) {
  if (!asked) return "ok";
  if (isSoon(asked)) return "soon";
  if (filters?.market !== asked && !sameMarket(filters?.market, asked)) return "missing";
  return "ok";
}

// Did the API answer for the sector the page asked for? The /web/explore/* filters block says what it applied
// (applied.sector; older builds: the top-level market). Anything else, including no answer at all, is "no": the page
// shows the gate or a note, never all-market figures under a sector label.
export function sectorServed(market, data) {
  if (!market || market === "all") return true;
  const applied = data?.filters?.applied;
  if (applied && applied.sector != null) return String(applied.sector).toLowerCase() === market;
  const top = data?.market;
  const key = typeof top === "string" ? top : top?.key;
  return !!key && String(key).toLowerCase() === market;
}

// Is this option locked for the visitor? ("all" markets and the default window never are.)
export function lockedOption(kind, value, meta, signedOut) {
  if (!signedOut) return false;
  if (kind === "market") return value !== "all";
  if (kind === "window") return value !== (meta?.default_window || "8w");
  return kind === "brand";
}

// Run 5 item 16 (RUN5_WEB): the index axis of the 12-month and weekly charts with even, round ticks (0/50/100/150,
// never 0/40/80/150): the step is 25, 50 or 100 so there are at most 5 ticks, the top a whole step above the highest
// week (at least 100 + a step, so the dashed 100 line is never the edge). Floored at 0.
export function niceIndexAxis(rows) {
  const v = (rows || []).map((r) => r?.index).filter(Number.isFinite);
  const max = v.length ? Math.max(...v) : 100;
  const want = Math.max(max, 100) * 1.05;
  const step = [25, 50, 100, 200, 500].find((s) => Math.ceil(want / s) <= 4) || 1000;
  const top = Math.max(Math.ceil(want / step) * step, 100 + (step <= 50 ? step : 0));
  const ticks = [];
  for (let t = 0; t <= top; t += step) ticks.push(t);
  return { domain: [0, top], ticks };
}
