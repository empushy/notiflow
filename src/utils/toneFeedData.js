// Tone feed data, fetched once and shared (Kieran, 8 Dec 2026: pill switches must be instant).
// Landing: ONE call, GET /web/tone-feed?months=3, returns all five tabs trimmed to what the landing draws
// ({months, tabs: {tab_key: {"%Y-W%U": {label: {share}}, _examples: {label: [{text, matches}]}, _featured}}}).
// It is kept in memory and in localStorage, so a pill switch or a return visit renders at once; a copy older than
// FRESH_MS is shown and refreshed behind it. A 503 "warming" answer is retried after Retry-After (fetchWarm). Only
// if the API has no /web/tone-feed (404) are the five per-tab calls made in parallel instead. A failed load is
// never cached.
// Explore > Tone (ToneExplorer) needs every label of a tab, so it keeps the per-tab call, cached per tab here.

import { weekStart } from "./tonePeriod.js";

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

// While the API has nothing cached yet it answers 503 {"error": "warming"} with Retry-After (it never makes a
// request wait for the computation). Retry a few times, then give up (the caller shows its empty/error state and
// nothing is cached).
export const WARM_TRIES = 8;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function fetchWarm(url, fetchImpl, { tries = WARM_TRIES, delayMs } = {}) {
  for (let i = 0; ; i++) {
    const r = await fetchImpl(url);
    if (r.status !== 503 || i >= tries - 1) return r;
    const after = Number(r.headers?.get?.("Retry-After")) || 5;
    await sleep(delayMs ?? Math.min(after, 10) * 1000);
  }
}

async function fetchBundle(apiUrl, fetchImpl, opts) {
  const r = await fetchWarm(`${apiUrl}/web/tone-feed?months=3`, fetchImpl, opts);
  if (r.ok) {
    const data = await r.json();
    if (data?.tabs) return data;
  }
  if (r.status !== 404) throw new Error(`tone feed ${r.status}`);
  // older API without /web/tone-feed: one call per tab, in parallel
  const tabs = {};
  await Promise.all(TAB_KEYS.map(async (key, i) => {
    const res = await fetchWarm(`${apiUrl}/web/emotional-tone-trends?filter=${encodeURIComponent(TAB_NAMES[i])}&months=3`, fetchImpl, opts);
    if (!res.ok) throw new Error(`tone feed ${res.status}`);
    tabs[key] = await res.json();
  }));
  return { months: 3, tabs };
}

// The feed: from memory/localStorage when fresh, else one shared request (concurrent callers share it).
export function loadToneFeed(apiUrl, { fetchImpl = globalThis.fetch, force = false, now = Date.now(), delayMs } = {}) {
  const hit = cachedToneFeed(now);
  if (hit && !force && now - hit.at < FRESH_MS) return Promise.resolve(hit.data);
  if (!inflight) {
    inflight = fetchBundle(apiUrl, fetchImpl, { delayMs })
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

// True when the answer has at least one complete week with labels (the chart never draws the current, partial week).
// Right after an API restart the tone builder can serve a partial first build: newest weeks only, sometimes just
// this week. Such an answer is shown but never cached, so the next load asks again.
export function hasCompleteWeek(trends, today = new Date()) {
  const day = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const thisWeek = day - today.getUTCDay() * 86400000;           // Sunday, like %U
  return Object.entries(trends || {}).some(([w, v]) => {
    const d = weekStart(w);
    return d && d.getTime() < thisWeek && v && Object.keys(v).length > 0;
  });
}

// Explore > Tone: one tab with every label (per-tab route), cached in memory for the session once complete.
const tabMemo = new Map();
export function loadToneTab(apiUrl, trendType, { fetchImpl = globalThis.fetch, delayMs, today } = {}) {
  const key = tabKey(trendType);
  if (!tabMemo.has(key)) {
    const p = fetchWarm(`${apiUrl}/web/emotional-tone-trends?filter=${encodeURIComponent(trendType)}&months=3`, fetchImpl, { delayMs })
      .then((r) => {
        if (!r.ok) throw new Error(`tone feed ${r.status}`);
        return r.json();
      })
      .then((data) => {
        if (!hasCompleteWeek(data, today || new Date())) tabMemo.delete(key);
        return data;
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
