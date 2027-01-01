// Check page markets (2026-12-10): which market a pasted push is compared with, and that market's baseline.
// - GET  /web/tools/check/baselines: per-market baselines (shares, percentiles, hours; no counts) built offline from
//   the Explore aggregates. Thin markets come back as thin: true and are compared with all markets instead.
// - POST /web/tools/check/market {title, body}: the API's guess (market key or null when it is not sure). The text
//   is not stored. Anything but a clean answer in time returns null: the page then keeps All markets.
// The choice lives in the URL (?market=) and in localStorage (STORE_KEY); a stored or linked choice beats the guess.
// Without the baselines (API off or down) the page falls back to the bundled retail benchmark, labelled as such.
import { API_URL } from "../../flags.js";
import { personalisedShown } from "../validatedLabels.js";

export const ALL = "all";
export const ALL_LABEL = "All markets";
export const STORE_KEY = "nf.check.market";
export const BASELINE_TIMEOUT_MS = 5000;
export const GUESS_TIMEOUT_MS = 2500;
const KEY_RE = /^[a-z]{2,20}$/;

async function getJson(url, init, { fetchImpl, timeoutMs }) {
  const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => {
      if (ctl) ctl.abort();
      resolve(null);
    }, timeoutMs);
  });
  const ask = (async () => {
    const r = await fetchImpl(url, { ...init, signal: ctl ? ctl.signal : undefined });
    if (!r.ok) return null;
    return r.json();
  })().catch(() => null);
  try {
    return await Promise.race([ask, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

const num = (x) => typeof x === "number" && Number.isFinite(x);

function cleanBaseline(b) {
  if (!b || !b.chars || !Array.isArray(b.chars.percentiles) || b.chars.percentiles.length !== 101) return null;
  if (!b.chars.percentiles.every(num)) return null;
  const share = {};
  ["emoji", "offer", "pct", "up_to", "code", "question", ...(personalisedShown() ? ["personalised"] : [])].forEach((k) => {
    share[k] = b.share && num(b.share[k]) ? b.share[k] : null;
  });
  const emoji = {};
  Object.entries(b.emoji || {}).forEach(([k, v]) => {
    if (typeof k === "string" && k.length <= 8 && num(v)) emoji[k] = v;
  });
  const hours = Array.isArray(b.hours) && b.hours.length === 24 && b.hours.every(num) ? b.hours : null;
  return {
    percentiles: b.chars.percentiles,
    typical: num(b.chars.typical) ? b.chars.typical : null,
    share,
    emoji,
    hours,
    busiest: num(b.busiest_hour) ? b.busiest_hour : null,
    busiestHolds: !!b.busiest_holds,
    hoursWindow: b.hours_window === "8w" ? "8w" : "year",
  };
}

// The API answer -> {markets: [{key, label, thin}], all, by: {key: baseline}, period, dataTo} or null.
export function cleanBaselines(d) {
  if (!d || !Array.isArray(d.markets)) return null;
  const all = cleanBaseline(d.all);
  if (!all) return null;
  const by = {};
  const markets = [];
  d.markets.forEach((m) => {
    if (!m || !KEY_RE.test(m.key || "") || typeof m.label !== "string" || m.key === ALL) return;
    const b = m.thin ? null : cleanBaseline((d.by_market || {})[m.key]);
    markets.push({ key: m.key, label: m.label, thin: !b });
    if (b) by[m.key] = b;
  });
  const p = d.period || {};
  return { markets, all, by, period: { from: p.from || null, to: p.to || null }, dataTo: d.data_to || null };
}

export async function fetchBaselines({ base = API_URL, fetchImpl = globalThis.fetch, timeoutMs = BASELINE_TIMEOUT_MS } = {}) {
  if (!base || !fetchImpl) return null;
  return cleanBaselines(await getJson(`${base}/web/tools/check/baselines`, { method: "GET" }, { fetchImpl, timeoutMs }));
}

// -> {market: key|null, confidence, suggestions: [key]} or null
export async function guessMarket(title, body, { base = API_URL, fetchImpl = globalThis.fetch, timeoutMs = GUESS_TIMEOUT_MS } = {}) {
  const t = String(title || "").trim(), b = String(body || "").trim();
  if (!base || !fetchImpl || (!t && !b)) return null;
  const d = await getJson(
    `${base}/web/tools/check/market`,
    // text/plain keeps it a simple request (no CORS preflight); the API reads the JSON body either way
    { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ title: t.slice(0, 300), body: b.slice(0, 300) }) },
    { fetchImpl, timeoutMs },
  );
  if (!d || typeof d !== "object") return null;
  const market = KEY_RE.test(d.market || "") ? d.market : null;
  const suggestions = Array.isArray(d.suggestions) ? d.suggestions.map((s) => s && s.key).filter((k) => KEY_RE.test(k || "")).slice(0, 3) : [];
  return { market, confidence: d.confidence === "high" && market ? "high" : "low", suggestions };
}

// ---- the choice: URL (?market=) > stored > the guess (when sure) > All markets ------------------------------
export function validKey(k, markets) {
  return k === ALL || (markets || []).some((m) => m.key === k);
}

export function readStored(storage = typeof window !== "undefined" ? window.localStorage : null) {
  try {
    return storage ? storage.getItem(STORE_KEY) : null;
  } catch {
    return null;
  }
}

export function writeStored(key, storage = typeof window !== "undefined" ? window.localStorage : null) {
  try {
    if (storage) storage.setItem(STORE_KEY, key);
  } catch {
    /* private mode: the URL still holds it */
  }
}

// -> {key, why}: why = "choice" (URL or stored), "guess" (the API was sure) or "unsure" (All markets, ask to pick).
export function pickMarket({ urlKey, storedKey, guess, markets }) {
  if (urlKey && validKey(urlKey, markets)) return { key: urlKey, why: "choice" };
  if (storedKey && validKey(storedKey, markets)) return { key: storedKey, why: "choice" };
  if (guess && guess.market && guess.confidence === "high" && validKey(guess.market, markets)) return { key: guess.market, why: "guess" };
  return { key: ALL, why: "unsure" };
}

// ---- a baseline -> the benchmark shape gradeCore reads ----------------------------------------------------
// cdf_le[c] = share of pushes with at most c characters, read off the p0..p100 table (linear between points).
export function cdfFromPercentiles(P, cap = 400) {
  const out = new Array(cap + 1);
  for (let c = 0; c <= cap; c++) {
    if (c < P[0]) out[c] = 0;
    else if (c >= P[100]) out[c] = 1;
    else {
      let q = 0;
      while (q < 100 && P[q + 1] <= c) q++;
      const span = P[q + 1] - P[q];
      out[c] = Math.min(1, (q + (span > 0 ? (c - P[q]) / span : 0)) / 100);
    }
  }
  return out;
}

export function labelOf(key, markets) {
  if (key === ALL) return ALL_LABEL;
  const m = (markets || []).find((x) => x.key === key);
  return m ? m.label : ALL_LABEL;
}

// -> {B, used, thin, label}. B is what grade() reads; `used` is the market really compared with (all for thin ones).
// re: the regexes from the bundled benchmark file (the same counting rules on every page).
export function marketBench(S, key, re, period) {
  const thin = key !== ALL && !S.by[key];
  const used = thin ? ALL : key;
  const b = used === ALL ? S.all : S.by[used];
  const label = labelOf(used, S.markets);
  const where = used === ALL ? "apps in every market" : `apps in ${label}`;
  const P = b.percentiles;
  const pct = {};
  [10, 50, 90].forEach((q) => (pct[`p${q}`] = P[q]));
  return {
    used,
    thin,
    label,
    B: {
      market: used,
      what: `pushes from ${where}`,
      typicalPush: `a typical push from ${where}`,
      period,
      caveat: "",
      chars: { percentiles: pct, cdf_le: cdfFromPercentiles(P) },
      share: {
        emoji: b.share.emoji,
        discount_named: b.share.pct,
        up_to: b.share.up_to,
        personalised: null, // another definition than the one the page reads: shown without a share
        offer: b.share.offer,
        question: b.share.question,
      },
      hours: b.hours,
      busiest: b.busiest,
      busiestHolds: b.busiestHolds,
      emoji: b.emoji,
      re,
    },
  };
}
