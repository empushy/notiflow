// One filter contract for push and email (the API's app/services/channel_filters.py): the same five URL and API
// parameters on both Explore pages, read and written the same way.
//   sector    push sector key (retail, news, travel, ...), lower case; "all" = every sector
//   market    country, ISO 3166 alpha-2 upper case (UK is read as GB); "all" = every country
//   language  ISO 639-1, lower case; "all" = every language (the language of the message itself)
//   window    2w | 4w | 8w | 12w; default 8w
//   brand     the push brand key (a slug, e.g. "example-brand")
//   segment   kind of sender; default consumer_commercial; "all" = every kind listed in SEGMENT_NAMES
// Push Explore's old ?market=<sector key> still reads as the sector there. Pure (node --test).
import { COUNTRY_LABELS, countryLabel } from "./countries.js";

export const FILTER_NAMES = ["sector", "market", "language", "window", "brand", "segment"];
export const DEFAULT_WINDOW = "8w";
export const DEFAULT_SEGMENT = "consumer_commercial";
export const SEGMENT_NAMES = {
  consumer_commercial: "Consumer brands", b2b: "Business to business", education: "Education",
  government: "Government", nonprofit: "Non-profit", religious: "Religious", research: "Research",
};
export const SHARED_WINDOWS = { "2w": "Last 2 weeks", "4w": "Last 4 weeks", "8w": "Last 8 weeks", "12w": "Last 12 weeks" };
const MARKET_ALIASES = { UK: "GB", EL: "GR" };

// Push sector keys (brand-meta schema A1) and their names on the dashboard.
export const SECTOR_NAMES = {
  // persona run 4 items 2 + 16: the API's one market list (api app/services/market_keys.py LABELS); health folds
  // into Lifestyle & health, sport is Sport, experiences are Travel & experiences
  retail: "Shopping & beauty", news: "News & weather", finance: "Finance", travel: "Travel & experiences", food: "Food & drink",
  games: "Games", health: "Lifestyle & health", lifestyle: "Lifestyle & health", books: "Books & comics", education: "Education",
  sport: "Sport", sports: "Sport", tools: "Tools", social: "Social", streaming: "Entertainment & video", other: "Other",
};
export const LANGUAGE_NAMES = {
  en: "English", fr: "French", es: "Spanish", it: "Italian", de: "German", nl: "Dutch", pt: "Portuguese",
  sv: "Swedish", da: "Danish", nb: "Norwegian", no: "Norwegian", fi: "Finnish", pl: "Polish",
};
// Every country code reads from the one shared map (src/utils/countries.js).
export const COUNTRY_NAMES = COUNTRY_LABELS;

export const sectorName = (k) => (!k || k === "all" ? "All sectors" : SECTOR_NAMES[k] || k);
export const languageName = (k) => (!k || k === "all" ? "All languages" : LANGUAGE_NAMES[k] || k.toUpperCase());
export const countryName = (k) => (!k || k === "all" ? "All markets" : countryLabel(k));

export function normMarket(v) {
  const m = String(v || "all").trim();
  if (!m || m.toLowerCase() === "all") return "all";
  const u = m.toUpperCase();
  return MARKET_ALIASES[u] || u;
}

const KEY = /^[a-z0-9][a-z0-9_-]{0,47}$/;

// URL search -> filters. Unknown or malformed values fall back to the default (the page never shows an error for a
// hand-edited URL). allowed: {markets, sectors, languages, windows} lists (omit = any well-formed value).
// Run 4 (Rachel): other names for an email sector open it ("?sector=fitness" opens health, not every sector).
export const SECTOR_ALIASES = { fitness: "health", wellness: "health", shopping: "retail", experiences: "travel", entertainment: "streaming" };

export function readShared(search, allowed = {}) {
  const q = new URLSearchParams(search || "");
  const ok = (list, v) => !list || list.includes(v);
  const asked = (q.get("sector") || "all").trim().toLowerCase();
  const sector = SECTOR_ALIASES[asked] && !(allowed.sectors || []).includes(asked) ? SECTOR_ALIASES[asked] : asked;
  const market = normMarket(q.get("market"));
  const language = (q.get("language") || q.get("lang") || "all").trim().toLowerCase().split(/[-_]/)[0];
  const window = (q.get("window") || DEFAULT_WINDOW).trim();
  const brand = (q.get("brand") || "").trim().toLowerCase();
  const segment = (q.get("segment") || DEFAULT_SEGMENT).trim().toLowerCase();
  const windows = allowed.windows || Object.keys(SHARED_WINDOWS);
  return {
    sector: sector !== "all" && KEY.test(sector) && ok(allowed.sectors, sector) ? sector : "all",
    market: market !== "all" && /^[A-Z]{2}$/.test(market) && ok(allowed.markets, market) ? market : "all",
    language: language !== "all" && /^[a-z]{2}$/.test(language) && ok(allowed.languages, language) ? language : "all",
    window: windows.includes(window) ? window : DEFAULT_WINDOW,
    brand: KEY.test(brand) ? brand : "",
    segment: segment === "all" || SEGMENT_NAMES[segment] ? segment : DEFAULT_SEGMENT,
  };
}

// filters -> "?a=b" with only the non-default values, in FILTER_NAMES order ("" when all are default).
export function writeShared(f = {}) {
  const q = new URLSearchParams();
  for (const k of FILTER_NAMES) {
    const v = f[k];
    if (k === "segment") {
      if (v && v !== DEFAULT_SEGMENT) q.set(k, v);
      continue;
    }
    if (!v || v === "all" || (k === "window" && v === DEFAULT_WINDOW)) continue;
    q.set(k, v);
  }
  const s = q.toString();
  return s ? `?${s}` : "";
}

// filters -> API query (every value, so the answer's filters block echoes the full set).
export function apiQuery(f = {}) {
  const q = new URLSearchParams();
  for (const k of FILTER_NAMES) if (f[k] && (f[k] !== "all" || k === "segment")) q.set(k, f[k]);
  return q.toString();
}

export const isDefaultShared = (f = {}) =>
  (f.sector || "all") === "all" && (f.market || "all") === "all" && (f.language || "all") === "all" &&
  (f.window || DEFAULT_WINDOW) === DEFAULT_WINDOW && !f.brand &&
  (f.segment || DEFAULT_SEGMENT) === DEFAULT_SEGMENT;

// The API's filters block -> one line naming what was not applied, or "" (e.g. push Explore has no country cut).
export function notAppliedLine(block) {
  const rows = block?.not_applied || [];
  if (!rows.length) return "";
  return rows.map((r) => `${r.filter[0].toUpperCase()}${r.filter.slice(1)} not applied: ${r.reason}.`).join(" ");
}

// Run 5 items 4 + 5 (RUN5_WEB): Explore > Email's sector list IS the one canonical market list (GET
// /web/explore/markets, the list Trending and Mentions use): one option per market, under the market's name and in its
// order, the value its canonical key (the API folds every alias, e.g. lifestyle covers health and fitness). A market
// whose email is not live is listed "coming soon" (disabled). Web push is a channel, never a sector. canon = null (list
// not loaded): the shared names, one option per name (no "Lifestyle & health" twice).
export function emailCanonSectors(canon = null, names = SECTOR_NAMES) {
  if (Array.isArray(canon) && canon.length) {
    const out = [];
    const seen = new Set();
    for (const m of canon) {
      const key = String(m?.key || "").toLowerCase();
      if (!key || key === "web" || seen.has(key)) continue;
      seen.add(key);
      const live = m.email ? !!m.email.live && m.email.status !== "coming_soon" : !!m.live;
      out.push({ key, label: m.label || names[key] || key, soon: !live, keys: [key, ...(m.aliases || []), ...((m.email && m.email.keys) || [])].map((k) => String(k).toLowerCase()) });
    }
    return out;
  }
  const out = [];
  const labels = new Set();
  for (const [key, label] of Object.entries(names)) {
    if (key === "other" || labels.has(label)) continue;
    labels.add(label);
    out.push({ key, label, soon: false, keys: [key, ...Object.entries(SECTOR_ALIASES).filter(([, v]) => v === key).map(([k]) => k)] });
  }
  return out;
}

// The option a sector in the URL belongs to ("health" -> "lifestyle"), so the picker shows the market it opened.
export function emailSectorValue(sector, options = []) {
  const k = String(sector || "all").toLowerCase();
  if (k === "all") return "all";
  const hit = options.find((o) => o.key === k) || options.find((o) => (o.keys || []).includes(k));
  return hit ? hit.key : k;
}
