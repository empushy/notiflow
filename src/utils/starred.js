// Starred brands (GET/POST /web/brands/starred). The API takes the user from the Auth0 access token
// (api rebuild/api-2026-12): send `Authorization: Bearer`, never an email as the identity.
// Decision 37 (2026-12-10): starred brands are the Watch rivals list. Free accounts follow up to `limit` (3) brands;
// paid Watchlist has no limit (limit null). Brands starred above the limit are kept but shown locked. The API answers
// 403 star_limit when a free account adds one past it (saveStarred throws an error with code "star_limit").
// Also the live pushes: GET /web/recent-notifications (public strip) and /web/notifications/starred (signed in).
import { API_URL } from "../flags.js";
import { PLAN_LIMITS } from "../constants.js";
import { getCache } from "./getCache.js";
import { quotable } from "./sampleBrand.js";

// Audit 2026-12-29 signed-in row 12: the first load sometimes answers 403 (the API could not resolve the user from
// the token yet), which read as "No starred brands yet". One retry after a short pause; if that fails too the caller
// shows "Couldn't load your stars" with a Retry button, never the empty state.
export const STARRED_RETRY_MS = 800;
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

export async function fetchStarredInfo(getToken, fetchImpl = globalThis.fetch, { retries = 1, delayMs = STARRED_RETRY_MS, sleep = pause } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      const token = await getToken();
      const res = await fetchImpl(`${API_URL}/web/brands/starred`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      return {
        brands: Array.isArray(json.brands) ? json.brands : [],
        limit: Number.isFinite(json.limit) ? json.limit : json.limit === null ? null : PLAN_LIMITS.freeStars,
        tier: json.tier || "free",
        // Persona run 9 (one brand list): brands kept over the Watchlist limit, named but not watched.
        ...(Array.isArray(json.extra) ? { extra: json.extra.filter((x) => typeof x === "string") } : {}),
      };
    } catch (e) {
      if (attempt >= retries) throw e;
      await sleep(delayMs);
    }
  }
}

// "2 of 3 free stars" for a free account (shown before the cap is hit); null when there is no limit. Persona run 9
// (R9-9): with the one brand list the API gives a Watchlist customer limit 5 and tier "paid": "2 of 5 Watchlist brands".
export function starCountText(list, limit, tier = "free") {
  if (limit == null) return null;
  const n = Math.min((list || []).length, limit);
  return tier === "paid" ? `${n} of ${limit} Watchlist brands` : `${n} of ${limit} free stars`;
}

export async function fetchStarred(getToken) {
  return (await fetchStarredInfo(getToken)).brands;
}

export async function saveStarred(getToken, brands, fetchImpl = globalThis.fetch) {
  const token = await getToken();
  const res = await fetchImpl(`${API_URL}/web/brands/starred`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ brands }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const err = new Error(`HTTP ${res.status}`);
    err.code = body.error || `http_${res.status}`;
    throw err;
  }
  return brands;
}

// Live pushes. Records: {id, brand, text, posted, icon}. `market` (an Explore sector key) keeps that market's brands;
// an API that does not echo the market back (older than the market filter) answers [] so callers fall back.
export async function fetchRecentPushes(limit = 4, fetchImpl = globalThis.fetch, market = "") {
  const q = new URLSearchParams({ limit: String(limit) });
  if (market) q.set("market", market);
  const res = await fetchImpl(`${API_URL}/web/recent-notifications?${q}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  if (market && json.market !== market) return [];
  return cleanFeed(Array.isArray(json.notifications) ? json.notifications : []);
}

// Audit 2026-12-29 R2/R3, web side (the API filters too): the public feed never shows a personalised push
// ("For you", recommendations, baskets) and never a voucher code itself ({CODE}).
// A bare code ("OMIOX10NC": 6+ capitals and digits, both present) is masked too.
const BARE_CODE = /\b(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{6,}\b/g;
// Search results carry title + text/message: drop the push if any part is personal, mask codes in each part.
export function cleanPushes(list, fields = ["title", "text", "message"]) {
  const out = [];
  for (const n of list || []) {
    const parts = fields.filter((f) => typeof n?.[f] === "string" && n[f].trim());
    if (parts.some((f) => quotable(n[f]) === null)) continue;
    const next = { ...n };
    for (const f of parts) next[f] = quotable(n[f]).replace(BARE_CODE, "{CODE}");
    out.push(next);
  }
  return out;
}

export function cleanFeed(list) {
  return cleanPushes(list);
}

// A brand's latest pushes, kept for a minute (Watch remounts the rows on every visit; the strip above polls the newest
// pushes anyway). A test passing fetchImpl always fetches.
export const BRAND_PUSHES_TTL_MS = 60 * 1000;

export async function fetchBrandPushes(getToken, brand, limit = 3, fetchImpl) {
  const token = await getToken();
  const q = new URLSearchParams({ brand, limit: String(limit) });
  const url = `${API_URL}/web/notifications/starred?${q}`;
  const load = async () => {
    const res = await (fetchImpl || globalThis.fetch)(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    return Array.isArray(json.notifications) ? json.notifications : [];
  };
  return fetchImpl ? load() : getCache.cached(`pushes ${url} ${token || ""}`, BRAND_PUSHES_TTL_MS, load);
}

// ---------------------------------------------------------------- pure helpers (node --test)
export const isStarred = (list, name) => (list || []).some((b) => b.toLowerCase() === String(name || "").toLowerCase());

// Star or unstar one brand (new stars go to the end).
export function toggleStar(list, name) {
  const l = list || [];
  return isStarred(l, name) ? l.filter((b) => b.toLowerCase() !== name.toLowerCase()) : [...l, name];
}

// Move the brand at i up (-1) or down (+1).
export function moveStar(list, i, dir) {
  const j = i + dir;
  if (i < 0 || j < 0 || i >= list.length || j >= list.length) return list;
  const out = [...list];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

// Would starring `name` go past the limit? (Unstarring never does; limit null = no limit.)
export const overLimit = (list, name, limit) => limit != null && !isStarred(list, name) && (list || []).length >= limit;

// Watch rows: one per brand, starred first (in the user's order, the first `limit` open, the rest locked), then the
// paid Watchlist pages not starred. A brand both starred and watched shows once, with its Watchlist page.
// starred: [name]; pages: [{slug, name, ...}]; slugOf: name -> slug.
export function watchRows(starred, pages, limit, slugOf) {
  const bySlug = new Map((pages || []).map((p) => [p.slug, p]));
  const seen = new Set();
  const rows = [];
  (starred || []).forEach((name, i) => {
    const slug = slugOf(name);
    if (!slug || seen.has(slug)) return;
    seen.add(slug);
    rows.push({ slug, name, page: bySlug.get(slug) || null, starred: true, locked: limit != null && i >= limit });
  });
  for (const p of pages || []) {
    if (seen.has(p.slug)) continue;
    seen.add(p.slug);
    rows.push({ slug: p.slug, name: p.name, page: p, starred: false, locked: false });
  }
  return rows;
}

// (weeksFromDays removed 2026-12-14: it cut rolling 7-day blocks ending TODAY, so the newest "week" held a part day
// and a brand only days old read "+329%". Starred rows now use GET /web/explore/pace: complete Monday weeks only.)

// "4 min ago", "3 h ago", "yesterday", "5 Dec".
export function ago(posted, now = Date.now()) {
  const t = Date.parse(posted);
  if (!Number.isFinite(t)) return "";
  const m = Math.max(0, Math.round((now - t) / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  if (h < 48) return "yesterday";
  return new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Europe/Dublin" });
}
