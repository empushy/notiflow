// One market list for every picker (UI/UX audit 2026-12-29, C10): Explore's market filter, Watch's "This week in" and
// "Coming up", and the sector switch on /tools/send-times and /tools/calendar all name and order markets from here.
// Which markets have figures still comes from the API (Explore meta, Coming up's sectors); this list gives the name,
// the order, the short-drama tag and the markets that are "coming soon" (shown disabled, never selectable).
// No app counts, no sizes: names and status only. Pure (node --test).
//
// Web push is a channel (the switch above Explore's bar), not a market; the API still lists it as the market key
// "web", so it keeps its place at the end of a list that came from the API, under the channel's name.

export const ALL_MARKETS = "all";
export const ALL_MARKETS_LABEL = "All markets";
export const COMING_SOON = "Coming soon";
export const WEB_MARKET_KEY = "web";
export const WEB_MARKET_LABEL = "Web push";

// status: "live" (figures in the product), "api" (live wherever the API lists it, shown "coming soon" where it does
// not: persona re-run 2026-12-29, Games and Health & fitness are built for push) or "soon" (named, shown disabled).
// tag: a sub-segment shown under the name. aliases: other keys the API uses for the same market (Coming up sends
// "health" next to "lifestyle"; the API folds health apps into lifestyle until health alone passes its minimum).
export const MARKETS = [
  { key: "retail", label: "Shopping & beauty", status: "live" },
  { key: "streaming", label: "Entertainment & video", status: "live", tag: "Short drama" },
  { key: "news", label: "News & weather", status: "live" },
  { key: "books", label: "Books & comics", status: "live" },
  { key: "games", label: "Games", status: "api" },
  { key: "lifestyle", label: "Lifestyle & health", status: "api", aliases: ["health", "fitness"] },
];

// Persona run 4 items 2 + 16: names for the other markets of the API's one list (api app/services/market_keys.py
// LABELS / ALIASES), so a page never shows "Travel" on one screen and "Experiences & events" on the next. Names
// only: these markets are not added to the pickers.
export const OTHER_NAMES = {
  travel: "Travel & experiences", experiences: "Travel & experiences", events: "Travel & experiences",
  finance: "Finance", sports: "Sport", sport: "Sport", food: "Food & drink", education: "Education", tools: "Tools",
  social: "Social",
};

const norm = (k) => String(k || "").trim().toLowerCase();

// The canonical entry for a key or alias (null when the key is not one of ours).
export function marketEntry(key) {
  const k = norm(key);
  return MARKETS.find((m) => m.key === k || (m.aliases || []).includes(k)) || null;
}

// Persona run 3 item 12: any key or alias of a market ("fitness", "health", "lifestyle") resolves to the key this
// answer uses (`available`: the keys the API has figures for). Unknown keys come back as they are.
export function resolveMarketKey(key, available = []) {
  const k = norm(key);
  const have = new Set((available || []).map(norm));
  if (!k || have.has(k)) return k;
  const e = marketEntry(k);
  if (!e) return k;
  return [e.key, ...(e.aliases || [])].find((x) => have.has(x)) || k;
}

// Same market under two keys ("fitness" and "lifestyle")?
export function sameMarket(a, b) {
  if (norm(a) === norm(b)) return true;
  const ea = marketEntry(a);
  return !!ea && ea === marketEntry(b);
}

// "retail" -> "Shopping & beauty". Unknown keys keep the caller's label (e.g. the API's), else the key itself.
export function marketName(key, fallback = "") {
  const k = norm(key);
  if (!k || k === ALL_MARKETS) return ALL_MARKETS_LABEL;
  if (k === WEB_MARKET_KEY) return WEB_MARKET_LABEL;
  return marketEntry(k)?.label || OTHER_NAMES[k] || fallback || key;
}

// "Coming soon" with no API answer to hand: only markets the list itself holds back. An "api" market is live as soon
// as the API answers for it (an answer that names it has figures for it).
export const isComingSoon = (key) => marketEntry(key)?.status === "soon";
// Is this market offered by a picker, given the API's markets ({key} rows or keys; null = not known yet)?
const offeredBy = (m, have) => m.status === "live" || (m.status === "api" && !!have && [m.key, ...(m.aliases || [])].some((k) => have.has(k)));

// The options a picker shows, in the list's order: [{key, label, tag, soon}].
//   available  the keys (or {key, label} rows) the API has figures for; null = every live market in the list
//   soon       true: "coming soon" markets are listed last, marked soon (render disabled) even when the API has them;
//              false: the old behaviour, every market the API has is a live option and nothing is added
// Keys the API has that the list does not know keep the API's label and sit before "coming soon"; web goes last.
export function pickerMarkets(available = null, { soon = true } = {}) {
  const rows = available == null ? null : available.map((m) => (typeof m === "string" ? { key: m } : m));
  const have = rows ? new Map(rows.map((m) => [norm(m.key), m])) : null;
  const known = new Set();
  const out = [];
  for (const m of MARKETS) {
    const keys = [m.key, ...(m.aliases || [])];
    keys.forEach((k) => known.add(k));
    const hit = have ? keys.find((k) => have.has(k)) : m.key;
    if (soon && !offeredBy(m, have)) continue;
    if (!hit) continue;
    out.push({ key: hit, label: m.label, tag: m.tag || "", soon: false });
  }
  if (rows) {
    for (const r of rows) {
      const k = norm(r.key);
      if (known.has(k) || k === WEB_MARKET_KEY || !k) continue;
      out.push({ key: k, label: r.label || k, tag: "", soon: false });
    }
  }
  if (soon) for (const m of MARKETS.filter((x) => !offeredBy(x, have))) out.push({ key: m.key, label: m.label, tag: m.tag || "", soon: true });
  if (have && have.has(WEB_MARKET_KEY)) out.push({ key: WEB_MARKET_KEY, label: WEB_MARKET_LABEL, tag: "", soon: false });
  return out;
}

// The keys a visitor may pick (live options only).
export const selectableKeys = (options) => options.filter((o) => !o.soon).map((o) => o.key);

// An Explore answer with per-market rows (overview: markets + findings) as the list shows it: "coming soon" markets
// dropped (no figures under a market the pickers do not offer) and every market under the list's name.
export function listedMarketsView(d) {
  if (!d || typeof d !== "object") return d;
  const out = { ...d };
  if (Array.isArray(d.markets)) out.markets = d.markets.filter((m) => !isComingSoon(m?.key)).map((m) => ({ ...m, label: marketName(m.key, m.label) }));
  if (Array.isArray(d.findings)) out.findings = d.findings.filter((f) => !isComingSoon(f?.market));
  return out;
}

// Explore > Email's sector list in the same order and names (persona re-run 2026-12-29, item 10): the list's markets
// first, then the email-only sectors under their own names. A market the push list folds (Lifestyle & health) keeps
// email's finer split (Lifestyle, Health & fitness) next to each other. `names` is the email page's {key: label} map
// (utils/channelFilters SECTOR_NAMES); keys it lacks are skipped.
export function emailSectorOptions(names = {}) {
  const out = [];
  const used = new Set();
  for (const m of MARKETS) {
    for (const k of [m.key, ...(m.aliases || [])]) {
      if (!(k in names) || used.has(k)) continue;
      used.add(k);
      out.push({ key: k, label: m.aliases ? names[k] : m.label });
    }
  }
  for (const [k, label] of Object.entries(names)) if (!used.has(k)) out.push({ key: k, label });
  return out;
}

// ------------------------------------------------------------------------------------------- run 5 item 4 (RUN5_WEB)
// The one canonical list (GET /web/explore/markets: [{key, label, aliases, push: {live, status, status_line}, email:
// {live, keys}, live}]) as picker options for one channel, in the API's order, every market kept: a market without
// figures on that channel is `soon` (shown "coming soon", not selectable) with the API's own status line.
//   channel  "push" (push figures live), "email" (email figures live) or "any" (either)
// Web push is a channel, not a market: dropped. Bad rows are skipped; null / [] in -> [].
export function canonicalOptions(apiMarkets, { channel = "push" } = {}) {
  const out = [];
  for (const m of Array.isArray(apiMarkets) ? apiMarkets : []) {
    const key = norm(m?.key);
    if (!key || key === WEB_MARKET_KEY) continue;
    const pushLive = !!m?.push?.live;
    const emailLive = !!m?.email?.live && m?.email?.status !== "coming_soon";
    const live = channel === "email" ? emailLive : channel === "any" ? pushLive || emailLive : pushLive;
    const statusLine = channel === "email" ? (emailLive ? "" : "Email figures start once enough brands send") : pushLive ? "" : m?.push?.status_line || "";
    out.push({
      key, label: marketName(key, m?.label), aliases: (m?.aliases || []).map(norm), soon: !live,
      status_line: statusLine, push_live: pushLive, email_live: emailLive, email_keys: m?.email?.keys || [],
    });
  }
  return out;
}

// The canonical markets an answer with per-market rows does not cover (overview cards): one "coming soon" tile each,
// with the API's status line and whether its email figures are live. Matched by key or alias. No figures.
export function missingMarketTiles(rows, apiMarkets) {
  const have = new Set((Array.isArray(rows) ? rows : []).map((r) => norm(r?.key)));
  return canonicalOptions(apiMarkets, { channel: "push" })
    .filter((o) => o.soon && ![o.key, ...o.aliases].some((k) => have.has(k)))
    .map((o) => ({ key: o.key, label: o.label, status_line: o.status_line, email_live: o.email_live, email_key: o.email_keys[0] || o.key }));
}

// Picker options plus the canonical markets the picker lacks, appended as "coming soon" (disabled). Keeps
// pickerMarkets' options and order; canon null -> pickerMarkets' answer unchanged.
export function withCanonSoon(options, apiMarkets) {
  if (!Array.isArray(apiMarkets) || !apiMarkets.length) return options;
  const have = new Set();
  for (const o of options) {
    have.add(norm(o.key));
    const e = marketEntry(o.key);
    if (e) [e.key, ...(e.aliases || [])].forEach((k) => have.add(k));
  }
  const extra = canonicalOptions(apiMarkets, { channel: "push" })
    .filter((o) => o.soon && ![o.key, ...o.aliases].some((k) => have.has(k)))
    .map((o) => ({ key: o.key, label: o.label, tag: "", soon: true }));
  const web = options.filter((o) => o.key === WEB_MARKET_KEY);
  return [...options.filter((o) => o.key !== WEB_MARKET_KEY), ...extra, ...web];
}

// ------------------------------------------------------------------------------------------- run 6 item 5 (RUN6_WEB)
// Web push is a channel, never a market: drop the "web" row from a list of options or market cards.
export const withoutWebMarket = (rows) => (Array.isArray(rows) ? rows.filter((r) => norm(r?.key) !== WEB_MARKET_KEY) : rows);

// Watch's "This week in" picker from the one canonical list (Watch showed 4 markets and no Travel): every canonical
// market, in the API's order. digestOptions: what the picker offers today (pickerMarkets of the weekly digest's
// markets, `exploreOnly` for a market without a digest). Each option:
//   a digest market            as it is (the week's view)
//   push figures, no digest    exploreOnly (its Explore market view)
//   email figures only         emailOnly (Travel & experiences: the push status line + a link to its email view)
//   neither                    soon (shown "coming soon", disabled)
// canon null / [] -> digestOptions unchanged.
export function watchOptions(canon, digestOptions = []) {
  const opts = canonicalOptions(canon, { channel: "any" });
  if (!opts.length) return digestOptions;
  const have = new Map();
  for (const o of digestOptions || []) {
    have.set(norm(o.key), o);
    const e = marketEntry(o.key);
    if (e) [e.key, ...(e.aliases || [])].forEach((k) => have.has(k) || have.set(k, o));
  }
  return opts.map((o) => {
    const d = [o.key, ...o.aliases].map((k) => have.get(k)).find(Boolean);
    if (d) return { ...d, label: o.label };
    if (o.push_live) return { key: o.key, label: o.label, tag: "", soon: false, exploreOnly: true };
    if (o.email_live) return { key: o.key, label: o.label, tag: "", soon: false, emailOnly: true, status_line: o.status_line || "", email_key: o.email_keys[0] || o.key };
    return { key: o.key, label: o.label, tag: "", soon: true };
  });
}
