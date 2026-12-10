// Starred brands (GET/POST /web/brands/starred). The API takes the user from the Auth0 access token
// (api rebuild/api-2026-12): send `Authorization: Bearer`, never an email as the identity.
// Decision 37 (2026-12-10): starred brands are the Watch rivals list. Free accounts follow up to `limit` (3) brands;
// paid Watchlist has no limit (limit null). Brands starred above the limit are kept but shown locked. The API answers
// 403 star_limit when a free account adds one past it (saveStarred throws an error with code "star_limit").
// Also the live pushes: GET /web/recent-notifications (public strip) and /web/notifications/starred (signed in).
import { API_URL } from "../flags.js";

export async function fetchStarredInfo(getToken, fetchImpl = globalThis.fetch) {
  const token = await getToken();
  const res = await fetchImpl(`${API_URL}/web/brands/starred`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  return {
    brands: Array.isArray(json.brands) ? json.brands : [],
    limit: Number.isFinite(json.limit) ? json.limit : json.limit === null ? null : 3,
    tier: json.tier || "free",
  };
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

// Live pushes. Records: {id, brand, text, posted, icon}.
export async function fetchRecentPushes(limit = 4, fetchImpl = globalThis.fetch) {
  const res = await fetchImpl(`${API_URL}/web/recent-notifications?limit=${limit}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  return Array.isArray(json.notifications) ? json.notifications : [];
}

export async function fetchBrandPushes(getToken, brand, limit = 3, fetchImpl = globalThis.fetch) {
  const token = await getToken();
  const q = new URLSearchParams({ brand, limit: String(limit) });
  const res = await fetchImpl(`${API_URL}/web/notifications/starred?${q}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  return Array.isArray(json.notifications) ? json.notifications : [];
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

// Four weekly bars from a daily index (average day = 100): each week's mean, oldest first. Incomplete leading days
// are dropped so every bar is a full week.
export function weeksFromDays(days, n = 4) {
  const vals = (days || []).map((d) => (Number.isFinite(d?.index) ? d.index : 0));
  const weeks = [];
  for (let end = vals.length; end - 7 >= 0 && weeks.length < n; end -= 7) {
    const w = vals.slice(end - 7, end);
    weeks.unshift({ index: Math.round(w.reduce((a, b) => a + b, 0) / 7) });
  }
  return weeks;
}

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
