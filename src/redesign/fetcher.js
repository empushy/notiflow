// Shared GET layer for the redesign (persona run 7, bug 3). Pure apart from `fetch`, so `node --test` can drive it.
// - One request per (path, signed in?) at a time: components asking for the same path share the in-flight promise
//   (an industry page asked for markets, meta, overview and when several times each).
// - A short memory cache (CACHE_MS) so moving between pages does not refetch what was just shown.
// - A 429 is never data: the layer waits for Retry-After (capped) and tries again, then fails with status 429 so the
//   page shows a "busy, retrying" state instead of "nothing matches" or "how sure: low".
// - A 404 with a JSON body is an answer (coverage "found: false", industry "still building"), as before.

export const CACHE_MS = 60_000;
export const MAX_WAIT_S = 20;
export const RETRIES_429 = 2;

const inflight = new Map();
const cache = new Map();

export function cacheKey(path, signedIn) {
  return `${signedIn ? "u" : "p"}|${path}`;
}

// Retry-After in seconds (header or the API's {retry_after}), 1..MAX_WAIT_S; default 3.
export function retryAfterS(headerValue, body) {
  const raw = Number(headerValue ?? body?.retry_after);
  if (!Number.isFinite(raw) || raw <= 0) return 3;
  return Math.min(MAX_WAIT_S, Math.max(1, Math.ceil(raw)));
}

export class HttpError extends Error {
  constructor(status, retryAfter = null, body = null) {
    super(`HTTP ${status}`);
    this.status = status;
    this.retryAfter = retryAfter;
    this.body = body;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function once(url, headers, fetchImpl) {
  const r = await fetchImpl(url, { headers });
  if (r.status === 404) {
    const body = await r.json().catch(() => null);
    if (body && typeof body === "object") return { ok: true, data: body };
    throw new HttpError(404);
  }
  if (r.status === 429) {
    const body = await r.json().catch(() => null);
    return { ok: false, limited: true, wait: retryAfterS(r.headers?.get?.("Retry-After"), body) };
  }
  if (!r.ok) {
    const body = await r.json().catch(() => null);
    throw new HttpError(r.status, null, body);
  }
  return { ok: true, data: await r.json() };
}

// GET base+path as JSON. token: Bearer token or "". Shares in-flight calls and caches answers for CACHE_MS.
export function getJSON(base, path, { token = "", fetchImpl = globalThis.fetch, now = Date.now, wait = sleep, fresh = false } = {}) {
  const key = cacheKey(path, !!token);
  const hit = cache.get(key);
  if (!fresh && hit && now() - hit.at < CACHE_MS) return Promise.resolve(hit.data);
  if (inflight.has(key)) return inflight.get(key);
  const headers = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const p = (async () => {
    let last = 3;
    for (let i = 0; i <= RETRIES_429; i++) {
      const res = await once(`${base}${path}`, headers, fetchImpl);
      if (res.ok) {
        cache.set(key, { at: now(), data: res.data });
        if (cache.size > 300) cache.delete(cache.keys().next().value);
        return res.data;
      }
      last = res.wait;
      if (i < RETRIES_429) await wait(res.wait * 1000);
    }
    throw new HttpError(429, last);
  })().finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

export function clearCache() {
  cache.clear();
  inflight.clear();
}

// What a failed load should say. Never a data statement.
export function errorText(error) {
  if (!error) return "";
  if (error.status === 429) return "NotiFlow is busy right now. Trying again shortly.";
  if (error.status === 401 || error.status === 403) return "Sign in to see this.";
  return "This part couldn\u2019t load.";
}
