// Similar pushes for the free tools (decision 30): the API (POST /web/tools/similar) answers with up to 5 real pushes
// that read most like the visitor's, all at least a year old. Asked after the main check; anything but a clean answer
// within SIMILAR_TIMEOUT_MS (error, 404 while switched off, 503 warming, 429, timeout) returns null and the panel stays
// hidden. The API does not store the text.
import { API_URL } from "../../flags.js";

export const SIMILAR_TIMEOUT_MS = 2000;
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
    .slice(0, 5)
    .map((r) => ({
      brand: r.brand,
      icon: safeIcon(r.icon),
      title: typeof r.title === "string" ? r.title : "",
      text: r.text,
      when: monthYear(r),
      also: Array.isArray(r.also) ? r.also.filter((x) => typeof x === "string").slice(0, 4) : [],
    }));
}

// Watchlist hook (decision 30, not built): the API decides the age rule per request (tools_similar.min_age_days_for).
export async function fetchSimilar(title, body, { base = API_URL, fetchImpl = globalThis.fetch, timeoutMs = SIMILAR_TIMEOUT_MS } = {}) {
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
    // text/plain keeps this a simple request (no CORS preflight); the API reads the JSON body either way
    const r = await fetchImpl(`${base}/web/tools/similar`, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({ title: t.slice(0, 300), body: b.slice(0, 300) }),
      signal: ctl ? ctl.signal : undefined,
    });
    if (!r.ok) return null;
    const rows = cleanResults(await r.json());
    return rows && rows.length ? rows : null;
  })().catch(() => null);
  try {
    return await Promise.race([ask, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
