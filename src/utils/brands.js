// Brand picker data (decision 33, K2): one searchable combobox for every brand picker, grouped by market, filtered
// as you type, never the whole list at a glance. Pure helpers, so `node --test` can import them.
// API: GET /web/brands?with_market=1 -> {data: [{name, market}]}; an older API returns {data: ["name", ...]}, which
// lands in one "Other apps" group.
import { brandSlug } from "../nav.js";

export const OTHER_MARKET = "Other apps";
// Group order in the list (markets the buyers work in first).
export const MARKET_ORDER = ["Shopping & beauty", "Entertainment & video", "Comics & books", "News & weather", "Travel & food", "Finance", "Health & learning", "Tools & AI", "Games", OTHER_MARKET];

export function normaliseBrands(json) {
  const rows = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
  const seen = new Set();
  const out = [];
  for (const r of rows) {
    const name = typeof r === "string" ? r : r?.name;
    if (typeof name !== "string" || !name.trim()) continue;
    const slug = (typeof r === "object" && r?.slug) || brandSlug(name);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    const market = (typeof r === "object" && r?.market) || OTHER_MARKET;
    out.push({ name: name.trim(), slug, market });
  }
  return out;
}

const fold = (s) =>
  String(s || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

// Brands matching `query`, grouped by market: [{market, items: [brand]}]. Names starting with the query come first.
// An empty query returns no groups (the picker then shows recents and a hint, never the full list).
export function filterBrands(brands, query, { perGroup = 8, total = 40, exclude = [] } = {}) {
  const q = fold(query).trim();
  if (!q) return [];
  const skip = new Set(exclude);
  const hits = [];
  for (const b of brands || []) {
    if (skip.has(b.slug)) continue;
    const n = fold(b.name);
    const at = n.indexOf(q);
    if (at < 0) continue;
    const wordStart = at === 0 || /[^a-z0-9]/.test(n[at - 1]);
    hits.push({ b, rank: at === 0 ? 0 : wordStart ? 1 : 2 });
  }
  hits.sort((x, y) => x.rank - y.rank || x.b.name.localeCompare(y.b.name));
  const groups = new Map();
  let n = 0;
  for (const { b } of hits) {
    if (n >= total) break;
    const g = groups.get(b.market) || [];
    if (g.length >= perGroup) continue;
    g.push(b);
    groups.set(b.market, g);
    n += 1;
  }
  const order = (m) => {
    const i = MARKET_ORDER.indexOf(m);
    return i < 0 ? MARKET_ORDER.length - 1 : i;
  };
  return [...groups.entries()].sort((a, b) => order(a[0]) - order(b[0]) || a[0].localeCompare(b[0])).map(([market, items]) => ({ market, items }));
}

export function findBySlug(brands, slug) {
  return (brands || []).find((b) => b.slug === slug) || null;
}

// Recently opened brands (this browser only), newest first, at most 5.
const RECENT_KEY = "nf.recentBrands.v1";
function store() {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}
export function recentBrands() {
  try {
    const v = JSON.parse(store()?.getItem(RECENT_KEY) || "[]");
    return Array.isArray(v) ? v.filter((b) => b && b.slug && b.name).slice(0, 5) : [];
  } catch {
    return [];
  }
}
export function pushRecent(brand) {
  if (!brand?.slug) return;
  const next = [{ name: brand.name, slug: brand.slug, market: brand.market }, ...recentBrands().filter((b) => b.slug !== brand.slug)].slice(0, 5);
  try {
    store()?.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* storage blocked */
  }
}

// One shared fetch per page load.
let cache = null;
export function loadBrands(apiUrl, fetchImpl = globalThis.fetch) {
  if (!cache) {
    cache = fetchImpl(`${apiUrl || ""}/web/brands?with_market=1`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`brands ${r.status}`))))
      .then(normaliseBrands)
      .catch((e) => {
        cache = null;
        throw e;
      });
  }
  return cache;
}
export function _resetBrandsCache() {
  cache = null;
}
