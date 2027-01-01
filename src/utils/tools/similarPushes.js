// Similar pushes for the free tools (decision 30): the API (POST /web/tools/similar) answers with up to 5 real pushes
// that read most like the visitor's, all at least a year old. Asked after the main check; anything but a clean answer
// within SIMILAR_TIMEOUT_MS (error, 404 while switched off, 503 warming, 429, timeout) returns null and the panel stays
// hidden. The API does not store the text.
// Tiers (decision 31): a signed-in visitor's Auth0 token goes in the Authorization header (that request has a CORS
// preflight, so it gets SIGNED_IN_TIMEOUT_MS). The API alone decides the tier from the token and says which one it
// used (`tier`, only while its SIMILAR_TIERS_ENABLED flag is on); the client never asks for one.
// Check (2026-12-10): `market` (a market key) keeps pushes from that market. The API says whether it could
// (`market_applied`: false when it holds no pushes from that market); a clean empty answer for a market is then
// {rows: []}, so the page can offer all markets instead of hiding the panel.
import { API_URL } from "../../flags.js";
import { similarAlso } from "../validatedLabels.js";

export const SIMILAR_TIMEOUT_MS = 2000;
export const SIGNED_IN_TIMEOUT_MS = 4000;
export const MAX_ROWS = 10;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function monthYear(r) {
  return r && r.month >= 1 && r.month <= 12 && r.year ? `${MONTHS[r.month - 1]} ${r.year}` : "";
}

// App icon from the API: only a plain https URL on a Google Play image host, else null (the panel shows an initial).
const ICON_HOST = /^(play-lh\.googleusercontent\.com|lh[0-9]\.googleusercontent\.com|lh[0-9]\.ggpht\.com)$/;
export function safeIcon(u) {
  if (typeof u !== "string" || u.length > 512) return null;
  let url;
  try {
    url = new URL(u);
  } catch {
    return null;
  }
  const plain = url.protocol === "https:" && !url.username && !url.password && !url.port && !url.search && !url.hash;
  return plain && ICON_HOST.test(url.hostname) && /^\/[A-Za-z0-9_\-./=]*$/.test(url.pathname) ? url.href : null;
}

// Keep only well-formed rows, and only the fields the panel shows.
export function cleanResults(d) {
  if (!d || !Array.isArray(d.results)) return null;
  return d.results
    .filter((r) => r && typeof r.brand === "string" && typeof r.text === "string" && (r.text.trim() || (r.title || "").trim()))
    .slice(0, MAX_ROWS)
    .map((r) => ({
      brand: r.brand,
      icon: safeIcon(r.icon),
      title: typeof r.title === "string" ? r.title : "",
      text: r.text,
      when: monthYear(r),
      also: Array.isArray(r.also) ? similarAlso(r.also.filter((x) => typeof x === "string")).slice(0, 4) : [],
    }));
}

// -> {rows, tier, marketApplied} or null. tier: "public" | "free" | "paid" as the API reports it, or null when it reports none.
export async function fetchSimilar(title, body, { base = API_URL, fetchImpl = globalThis.fetch, token = null, timeoutMs, market = null } = {}) {
  if (timeoutMs === undefined) timeoutMs = token ? SIGNED_IN_TIMEOUT_MS : SIMILAR_TIMEOUT_MS;
  const t = String(title || "").trim(), b = String(body || "").trim();
  if (!base || !fetchImpl || (!t && !b)) return null;
  const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => {
      if (ctl) ctl.abort();
      resolve(null);
    }, timeoutMs);
  });
  const ask = (async () => {
    // text/plain keeps an anonymous request simple (no CORS preflight); the API reads the JSON body either way
    const headers = { "Content-Type": "text/plain" };
    if (token) headers.Authorization = `Bearer ${token}`;
    const r = await fetchImpl(`${base}/web/tools/similar`, {
      method: "POST",
      headers,
      body: JSON.stringify({ title: t.slice(0, 300), body: b.slice(0, 300), ...(market ? { market } : {}) }),
      signal: ctl ? ctl.signal : undefined,
    });
    if (!r.ok) return null;
    const d = await r.json();
    const rows = cleanResults(d);
    const tier = ["public", "free", "paid"].includes(d && d.tier) ? d.tier : null;
    const marketApplied = market ? d.market_applied !== false : null;
    if (rows && !rows.length && market && marketApplied) return { rows, tier, marketApplied };
    return rows && rows.length ? { rows, tier, marketApplied } : null;
  })().catch(() => null);
  try {
    return await Promise.race([ask, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
