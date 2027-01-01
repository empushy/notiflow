// Explore > Trending and Explore > Mentions (REQUEST-2026-12-30), flags TRENDING / MENTIONS (on by default, "0" = off;
// shown only once the API serves a build: probeTrendLive).
// Pure helpers so node --test can check them. Data: GET /web/explore/trending[/<term_id>], /web/explore/mentions
// [/<entity_id>] and /web/watchlist/trending|mentions?brand= (api app/routes/trending.py; docs trend-1.0 /
// mentions-1.0 built by insights). Shares and indices only: never a count, never how many brands we track.

// One line each: what it is, how to use it, why it matters (shown under the page title and in the guide).
import { countryLabel } from "./countries.js";
import { marketEntry, marketName } from "./marketList.js";

export const INTRO = {
  trending: "Concepts brands have never used before, caught as they start to spread: a new product, format, slang word or campaign mechanic. Open one to see who used it first and how it spread, and use it before everyone does.",
  // Before the list answers (the served types are not known yet): no type named that may not be served.
  mentions: "Who and what brands name in their messages. Open one to see which sectors name it and when it peaked, and use the moment in your own copy.",
};

// Mentions names only the entity types the API serves (validated types: meta.types_status), never a fixed list
// (coordinator 2026-12-30: the intro said "products ... and events" while only people, places and brands showed).
export const TYPE_NOUNS = {
  person: "people", product: "products", product_type: "product types", place: "places", event: "events",
  brand: "brands", hashtag: "hashtags", media: "films, series and games", org: "teams and organisations",
};
const TYPE_ORDER = Object.keys(TYPE_NOUNS);
// The types this answer shows: served (type_labels) and with rows here; all served when none has rows.
export function mentionTypes(data) {
  const served = Object.keys(data?.type_labels || {}).filter((t) => TYPE_NOUNS[t]);
  const withRows = new Set((data?.types || []).filter((g) => g.top?.length || g.rising?.length).map((g) => g.key));
  const shown = served.filter((t) => withRows.has(t));
  return (shown.length ? shown : served).sort((a, b) => TYPE_ORDER.indexOf(a) - TYPE_ORDER.indexOf(b));
}
export function mentionsIntro(types) {
  const n = (types || []).map((t) => TYPE_NOUNS[t]).filter(Boolean);
  if (!n.length) return INTRO.mentions;
  return `The ${listJoin(n)} brands name in their messages. Open one to see which sectors name it and when it peaked, and use the moment in your own copy.`;
}
export function mentionsLine(types) {
  const n = (types || []).map((t) => TYPE_NOUNS[t]).filter(Boolean);
  if (!n.length) return "Who and what brands name in their messages.";
  const s = listJoin(n);
  return `${s.charAt(0).toUpperCase()}${s.slice(1)} in brand messages.`;
}

// Filters as the pickers show them: every country under its full name (src/utils/countries.js), and sectors from the
// one canonical market list (GET /web/explore/markets: key, label, aliases) rather than the build's own sector keys.
// A canonical market is offered when the build has it under its key or an alias (the value sent is the build's key,
// so the API filter still matches); build sectors outside the canonical list are not offered. `sector_names` names
// every build sector (canonical label when it maps, else the shared name) for the rows and pages.
// canon = null (list not loaded or unavailable): the build's sectors, named from the shared market names.
// Run 5 item 4 (soon: true): every canonical market is listed, in the API's order; one the build has no rows for is
// added as {key, label, soon: true} (shown "coming soon", disabled), never dropped, so Trending and Mentions show the
// same list as Explore and Email.
export function canonFilters(filters, canon = null, { soon = false } = {}) {
  if (!filters) return filters;
  const markets = (filters.markets || []).map((m) => ({ ...m, label: countryLabel(m.key, m.label) }));
  const docSectors = filters.sectors || [];
  const have = new Map(docSectors.map((s) => [String(s.key).toLowerCase(), s]));
  const nameOf = (s) => marketName(s.key, s.label);
  let sectors;
  const names = new Map(docSectors.map((s) => [s.key, nameOf(s)]));
  if (Array.isArray(canon) && canon.length) {
    sectors = [];
    for (const m of canon) {
      const keys = [m.key, ...(m.aliases || [])].map((k) => String(k).toLowerCase());
      const hits = keys.filter((k) => have.has(k));
      if (!hits.length) {
        if (soon && String(m.key).toLowerCase() !== "web") sectors.push({ key: String(m.key).toLowerCase(), label: m.label || nameOf({ key: m.key }), soon: true });
        continue;
      }
      sectors.push({ key: have.get(hits[0]).key, label: m.label || nameOf({ key: m.key }) });
      for (const k of hits) names.set(have.get(k).key, m.label || names.get(have.get(k).key));
    }
  } else {
    sectors = docSectors.map((s) => ({ key: s.key, label: nameOf(s) }));
  }
  return { ...filters, markets, sectors, sector_names: [...names].map(([key, label]) => ({ key, label })) };
}

// The canonical market list, once per page load (public, cached an hour by the API). null on any failure.
const canonCache = {};
export function loadCanonMarkets(apiUrl, fetchImpl = typeof fetch === "function" ? fetch : null) {
  if (!apiUrl || !fetchImpl) return Promise.resolve(null);
  if (!canonCache[apiUrl]) {
    canonCache[apiUrl] = Promise.resolve()
      .then(() => fetchImpl(`${apiUrl}/web/explore/markets`, { headers: { Accept: "application/json" } }))
      .then((r) => (r && r.ok ? r.json() : null))
      .then((b) => (Array.isArray(b?.markets) ? b.markets.filter((m) => m && typeof m.key === "string") : null))
      .catch(() => null);
  }
  return canonCache[apiUrl];
}
export function resetCanonMarkets() {
  for (const k of Object.keys(canonCache)) delete canonCache[k];
}

// Guide entries for these features live in src/content/guide.js (TREND_GUIDE_ITEMS), shown when the flags are on.

export const STATUS_TONE = {
  steady: "border-slate-200 bg-white text-slate-700",
  new: "border-sky-200 bg-sky-50 text-sky-800",
  breaking_out: "border-violet-200 bg-violet-50 text-violet-800",
  rising: "border-pink-200 bg-pink-50 text-pink-800",
  peaking: "border-amber-200 bg-amber-50 text-amber-900",
  fading: "border-slate-200 bg-slate-50 text-slate-700",
  seasonal: "border-emerald-200 bg-emerald-50 text-emerald-800",
};
export const STATUS_HINT = {
  steady: "Named about as often as usual",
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

// ------------------------------------------------------------------------------------------- run 5 (RUN5_WEB)
// Item 6: the dates the picked look-back covers, from the API's own windows list (filters.windows [{key, start,
// end}]), so "Last week" reads "21 to 27 Dec 2026", never the novelty build's 8-week span. On New / Breaking out the
// comparison span is said separately (noveltyNote). Falls back to body.period.
export function servedRangeText(data, windowKey = "week") {
  const wins = data?.filters?.windows || [];
  const want = data?.filters?.window || windowKey;
  const w = wins.find((x) => x && x.key === want) || wins.find((x) => x && x.key === windowKey);
  const range = w?.start && w?.end ? periodText(w) : periodText(data?.period);
  if (!range) return "";
  const lab = WINDOW_LABELS[w?.key || want];
  return lab ? `${lab}: ${range}` : range;
}
export function noveltyNote(data) {
  const n = Number(data?.lookback?.weeks ?? data?.novelty_window_weeks);   // api run 5 s10 sends lookback {start, end, weeks}
  return Number.isFinite(n) && n > 0 ? `New means not used in any brand message in the ${n} weeks before.` : "";
}

// Item 7: one entity in one section. Most named comes first (the default read); Rising lists only names not already
// in Most named; a fading name leaves Most named for a short "Past their peak" line; a row the API sends without a
// trend tag gets "Steady" so every row carries one.
const steady = (e) => (e && !e.status ? { ...e, status: "steady", status_label: "Steady" } : e);
export function mentionSections(g) {
  const top = (g?.top || []).filter(Boolean).map(steady);
  const shownTop = top.filter((e) => e.status !== "fading");
  const pastIds = new Set();
  const past = [...top.filter((e) => e.status === "fading"), ...(g?.fading || []).filter(Boolean)]   // api run 5 s10 fading[]
    .filter((e) => !pastIds.has(e.entity_id) && pastIds.add(e.entity_id));
  const seen = new Set(top.map((e) => e.entity_id));
  const rising = (g?.rising || []).filter((e) => e && !seen.has(e.entity_id) && e.status !== "fading").map(steady);
  return { top: shownTop, rising, past };
}

// Item 7: per-sector tabs over the rows the answer already has (signed out the API answers all sectors only; each row
// carries its `sectors`). Tabs = the canonical markets some row names, in the canonical order.
const canonKeyOf = (k, canon) => {
  const x = String(k || "").toLowerCase();
  const hit = (canon || []).find((m) => String(m.key).toLowerCase() === x || (m.aliases || []).map((a) => String(a).toLowerCase()).includes(x));
  return hit ? String(hit.key).toLowerCase() : marketEntry(x)?.key || x;
};
export function mentionSectorTabs(types, canon = null) {
  const used = new Set();
  for (const g of types || []) for (const e of [...(g?.top || []), ...(g?.rising || [])]) for (const s of e?.sectors || []) used.add(canonKeyOf(s, canon));
  used.delete("other");
  used.delete("");
  const order = (canon || []).map((m) => String(m.key).toLowerCase());
  const pos = (k) => (order.includes(k) ? order.indexOf(k) : 99);
  const keys = [...used].sort((a, b) => pos(a) - pos(b) || a.localeCompare(b));
  return keys.map((k) => ({ key: k, label: marketName(k, (canon || []).find((m) => String(m.key).toLowerCase() === k)?.label) }));
}
export function filterTypesBySector(types, sector, canon = null) {
  if (!sector || sector === "all") return types || [];
  const keep = (e) => (e?.sectors || []).some((s) => canonKeyOf(s, canon) === sector);
  return (types || []).map((g) => ({ ...g, top: (g.top || []).filter(keep), rising: (g.rising || []).filter(keep) }));
}
// The tab to open with: the visitor's saved market (Watch's "This week in" or the send-time check's market) when a
// tab has it, else all sectors.
export function defaultMentionSector(tabs, saved = [], canon = null) {
  for (const s of saved || []) {
    if (!s) continue;
    const k = canonKeyOf(s, canon);
    if ((tabs || []).some((t) => t.key === k)) return k;
  }
  return "all";
}

// Item 10: New (or Breaking out) has nothing this week: say so plainly, then show what the builds do have, labelled:
// first the other novelty status from the same answer, else the terms rising fastest from the Rising list. Never
// invented, never padded.
// run6 (persona run 6 item 3): signed out saw one term where the guide promises this week's top five. With nothing
// new, the fallback is the week's top five terms (rising, peaking and seasonal, in list order), never three.
export const FALLBACK_TOP = 5;
export function novelFallback(view, data, trendingData, { run6 = false } = {}) {
  const isNew = view?.status === "new";
  const items = data?.items || [];
  const other = isNew ? "breaking_out" : "new";
  const n = run6 ? FALLBACK_TOP : 3;
  const sameAnswer = items.filter((c) => c && c.status === other).slice(0, n);
  if (sameAnswer.length)
    return { line: isNew ? "No brand-new concepts this week. Breaking out now:" : "Nothing breaking out this week. Brand new now:", rows: sameAnswer, kind: "concept" };
  const ok = run6 ? ["new", "breaking_out", "rising", "peaking", "seasonal"] : ["breaking_out", "rising", "peaking"];
  const rising = (trendingData?.items || []).filter((t) => t && ok.includes(t.status)).slice(0, n);
  if (rising.length)
    return { line: run6 ? `No ${isNew ? "brand-new" : "breaking-out"} concepts this week. This week's top terms instead:` : `No ${isNew ? "brand-new" : "breaking-out"} concepts this week. The terms rising fastest instead:`, rows: rising, kind: "term" };
  return null;
}

// run6 item 4: "Nothing else rising" sat under rows tagged Rising. The empty Rising line says where they are.
const UP_TAGS = ["new", "breaking_out", "rising", "peaking"];
export function risingEmptyText(top) {
  return (top || []).some((e) => e && UP_TAGS.includes(e.status)) ? "The rising names are marked in Most named above." : "Nothing is rising this week.";
}

// run6 items 3 + 5 (Claire): a country or market of the one list that this build has too little for is listed but not
// pickable, "(not enough yet)", never a count.
export function optionText(label, unavailable, run6 = false) {
  if (!unavailable) return label;
  return run6 ? `${label} (not enough yet)` : `${label} (coming soon)`;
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
  return (keys || []).map((k) => by[k] || (/^[A-Z]{2}$/.test(String(k)) ? countryLabel(k) : k));
}

export function listJoin(names) {
  const n = (names || []).filter(Boolean);
  if (n.length <= 1) return n.join("");
  return `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`;
}

// The URL of a term or entity page (ids are slugs or Wikidata ids; "nf:" ids stay encoded).
export const termHref = (id) => `/explore/trending/${encodeURIComponent(id)}`;
export const entityHref = (id) => `/explore/mentions/${encodeURIComponent(id)}`;

// Mentions v3 (CONTRACT-2026-12-30-mentions-v3): validated fine types come as groups keyed t3:<type> with
// inferred: true and the model named; their names are a model's reading, so the pages mark them Inferred.
export const isV3Key = (k) => typeof k === "string" && k.startsWith("t3:");
export const INFERRED_TIP = "Read by NotiFlow's mentions type model, checked on brands held out of its training. See Methodology.";
export const INFERRED_HREF = "/methodology#model-labels";
// Round 4: the chip's tooltip names the model that labelled the group (mn-type-5 or mn-type-6).
export const inferredTip = (model) =>
  typeof model === "string" && /^mn-type-\d+$/.test(model)
    ? `Read by NotiFlow's mentions type model (${model}), checked on brands held out of its training. See Methodology.`
    : INFERRED_TIP;
// Round 4 types (model mn-type-6); MENTIONS_R4 off drops them so the pages read as the round 3 deploy.
export const R4_KEYS = ["t3:country", "t3:city", "t3:region", "t3:app_platform", "t3:media_outlet", "t3:consumer_brand"];
// The answer as the page shows it: with MENTIONS_V3 off the t3 groups and labels are dropped (the page as before).
export function mentionsView(data, v3On = true, r4On = true) {
  if (!data || (v3On && r4On)) return data;
  const drop = (k) => isV3Key(k) && (!v3On || R4_KEYS.includes(k));
  const types = (data.types || []).filter((g) => !drop(g?.key));
  const type_labels = Object.fromEntries(Object.entries(data.type_labels || {}).filter(([k]) => !drop(k)));
  return { ...data, types, type_labels };
}
// The inferred groups for a compact block (Trends): each group's names once, Most named first, then Rising.
export function inferredGroups(data, limit = 5) {
  return (data?.types || [])
    .filter((g) => g?.inferred && isV3Key(g.key))
    .map((g) => {
      const seen = new Set();
      const rows = [...(g.top || []), ...(g.rising || [])].filter((e) => {
        if (!e?.entity_id || !e?.label || seen.has(e.entity_id)) return false;
        seen.add(e.entity_id);
        return true;
      });
      return { key: g.key, label: g.label, model: g.model || null, care: g.care || null, rows: rows.slice(0, limit) };
    })
    .filter((g) => g.rows.length);
}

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
