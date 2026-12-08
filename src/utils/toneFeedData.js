// Tone feed data, fetched once and shared (Kieran, 8 Dec 2026: pill switches must be instant).
// Landing: ONE call, GET /web/tone-feed?months=3, returns all five tabs trimmed to what the landing draws
// ({months, tabs: {tab_key: {"%Y-W%U": {label: {share}}, _examples: {label: [{text, matches}]}, _featured}}}).
// It is kept in memory and in localStorage, so a pill switch or a return visit renders at once; a copy older than
// FRESH_MS is shown and refreshed behind it. If the API has no /web/tone-feed yet, the five per-tab calls
// (/web/emotional-tone-trends) are made in parallel instead and the same shape is built from them.
// /home (NotificationToneCard) needs every label of a tab, so it keeps the per-tab call, cached per tab here.

export const TAB_KEYS = ["emotional_tone", "context_awareness", "behavioral_triggers", "call_to_emotion", "promotions"];
const TAB_NAMES = ["Emotional Tone", "Context Awareness", "Behavioral Triggers", "Call-To-Emotion", "Promotions"];
const STORE_KEY = "nf.toneFeed.v1";
export const FRESH_MS = 15 * 60 * 1000;
const MAX_AGE_MS = 7 * 86400000;

// Pill name -> API tab key (mirrors trend_field in the API).
export function tabKey(name) {
  const t = String(name || "").trim().toLowerCase();
  if (t.startsWith("context")) return "context_awareness";
  if (t.startsWith("behavior")) return "behavioral_triggers";
  if (t.startsWith("call")) return "call_to_emotion";
  if (t.startsWith("promo")) return "promotions";
  return "emotional_tone";
}

let memo = null;        // {at, data}
let inflight = null;

function storage() {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

// The cached feed ({at, data}) if there is one young enough to show, else null. Synchronous: first paint uses it.
export function cachedToneFeed(now = Date.now()) {
  if (memo && now - memo.at < MAX_AGE_MS) return memo;
  try {
    const raw = storage()?.getItem(STORE_KEY);
    const hit = raw ? JSON.parse(raw) : null;
    if (hit?.data?.tabs && now - hit.at < MAX_AGE_MS) {
      memo = hit;
      return hit;
    }
  } catch {
    /* unreadable copy: ignore */
  }
  return null;
}

async function fetchBundle(apiUrl, fetchImpl) {
  const r = await fetchImpl(`${apiUrl}/web/tone-feed?months=3`);
  if (r.ok) {
    const data = await r.json();
    if (data?.tabs) return data;
  }
  // older API: one call per tab, in parallel
  const tabs = {};
  await Promise.all(TAB_KEYS.map(async (key, i) => {
    const res = await fetchImpl(`${apiUrl}/web/emotional-tone-trends?filter=${encodeURIComponent(TAB_NAMES[i])}&months=3`);
    tabs[key] = res.ok ? await res.json() : {};
  }));
  return { months: 3, tabs };
}

// The feed: from memory/localStorage when fresh, else one shared request (concurrent callers share it).
export function loadToneFeed(apiUrl, { fetchImpl = globalThis.fetch, force = false, now = Date.now() } = {}) {
  const hit = cachedToneFeed(now);
  if (hit && !force && now - hit.at < FRESH_MS) return Promise.resolve(hit.data);
  if (!inflight) {
    inflight = fetchBundle(apiUrl, fetchImpl)
      .then((data) => {
        memo = { at: Date.now(), data };
        try {
          storage()?.setItem(STORE_KEY, JSON.stringify(memo));
        } catch {
          /* storage full or blocked: memory copy only */
        }
        return data;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

// Start loading when the browser is idle (no-op when a fresh copy is cached).
export function prefetchToneFeed(apiUrl) {
  if (typeof window === "undefined" || !apiUrl) return;
  const go = () => loadToneFeed(apiUrl).catch(() => {});
  if ("requestIdleCallback" in window) window.requestIdleCallback(go, { timeout: 2000 });
  else setTimeout(go, 200);
}

// /home: one tab with every label (per-tab route), cached in memory for the session.
const tabMemo = new Map();
export function loadToneTab(apiUrl, trendType, { fetchImpl = globalThis.fetch } = {}) {
  const key = tabKey(trendType);
  if (!tabMemo.has(key)) {
    const p = fetchImpl(`${apiUrl}/web/emotional-tone-trends?filter=${encodeURIComponent(trendType)}&months=3`)
      .then((r) => {
        if (!r.ok) throw new Error(`tone feed ${r.status}`);
        return r.json();
      })
      .catch((e) => {
        tabMemo.delete(key);
        throw e;
      });
    tabMemo.set(key, p);
  }
  return tabMemo.get(key);
}

export function _resetToneFeedCache() {
  memo = null;
  inflight = null;
  tabMemo.clear();
}
