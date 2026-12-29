// Brand tracker (/tracker). On by default since 2026-12-19; VITE_FEATURE_TRACKER=0 at build time turns it off.
// Everything comes from the API, which serves it only to paying users (Watchlist customers, a tracker subscription or
// the tracker allowlist; free accounts get 403):
//   GET /web/tracker/me            access + saved picks
//   PUT /web/tracker/brands        save picks (max 4)
//   GET /web/tracker/catalogue?q=  typeahead: at most 8 brands that can be picked (never the whole list)
//   GET /web/tracker/data          the user's own picks, as indices and shares (no push counts)
// All 404 if the API has TRACKER_ENABLED=0. No tracker data is in any public file. See docs/tracker.md.
import { useEffect, useState } from "react";
import { trackerView } from "./trackerDigest.js";
import { PLAN_LIMITS } from "../constants.js";

import { API_URL, IS_DEV, TRACKER as FEATURE_TRACKER, TRACKER_ALERTS as FEATURE_TRACKER_ALERTS } from "../flags.js";
import { PaidPlanError, paywallFrom } from "./paywall.js";

export { FEATURE_TRACKER, FEATURE_TRACKER_ALERTS };

// `npm run dev` only (import.meta.env.DEV is false in every build): /tracker?preview=1 skips sign-in and the
// API and keeps picks in this browser, so the layout can be reviewed against synthetic demo data.
export const DEV_PREVIEW =
  IS_DEV && typeof window !== "undefined" && new URLSearchParams(window.location.search).has("preview");
const PREVIEW_KEY = "tracker-preview-brands";

export const DEFAULT_RULE = { days: 30, min_pushes: 10, min_active_days: 7, max_silent_days: 7 };

const DEMO_DATA_URL = "/data/tracker-data.sample.json"; // synthetic, dev preview only

// Brands the tracker may offer ({slug, name, category}), in name order (never ranked by volume).
export function trackerBrands(data) {
  return [...(data?.tracker?.brands || [])].sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
}

// The API's own cap wins (it refuses more); the fallback is the one Watchlist limit (constants PLAN_LIMITS).
export function maxBrands(snap) {
  return snap?.tracker?.max_brands || PLAN_LIMITS.watchlistBrands;
}

// Picker typeahead (decision 47): the API answers at most 8 names for the typed text, never a total.
export async function searchTrackerBrands(text, fetchImpl = fetch) {
  if (DEV_PREVIEW) {
    const res = await fetchImpl(DEMO_DATA_URL, { cache: "no-cache" });
    const doc = res.ok ? await res.json() : {};
    const q = String(text || "").toLowerCase();
    return Object.values(doc.brands || {})
      .filter((p) => p.name.toLowerCase().includes(q))
      .slice(0, 8)
      .map((p) => ({ slug: p.slug, name: p.name, market: p.category }));
  }
  const res = await fetchImpl(`${API_URL}/web/tracker/catalogue?q=${encodeURIComponent(text)}`);
  if (!res.ok) return [];
  const body = await res.json();
  return (body.brands || []).map((b) => ({ slug: b.slug, name: b.name, market: b.category }));
}

// The served page shape (API app/services/tracker_outward.py), rebuilt from a raw page for the dev preview only:
// indices and shares, never push counts.
export function outwardPage(p = {}) {
  const perDay = (p.per_day || []).map((v) => (typeof v === "number" ? v : 0));
  const total = perDay.reduce((a, v) => a + v, 0);
  const mean = perDay.length ? total / perDay.length : 0;
  const hours = p.hours || [];
  const hTotal = hours.reduce((a, v) => a + v, 0);
  const week = perDay.slice(-7).reduce((a, v) => a + v, 0);
  const prev = perDay.length >= 14 ? perDay.slice(-14, -7).reduce((a, v) => a + v, 0) : 0;
  const o = p.offers || {};
  const share = (n) => (total ? Math.round((n / total) * 1000) / 1000 : 0);
  return {
    name: p.name,
    slug: p.slug,
    category: p.category,
    days: p.days || [],
    busiest_hours: p.busiest_hours || [],
    last_push: p.last_push,
    per_day_index: perDay.map((v) => (mean ? Math.round((100 * v) / mean) : 0)),
    active_share: perDay.length ? Math.round((perDay.filter((v) => v > 0).length / perDay.length) * 100) / 100 : 0,
    week_change: prev ? Math.round((week / prev) * 100) / 100 : null,
    hour_shares: hours.length === 24 ? hours.map((v) => (hTotal ? Math.round((v / hTotal) * 1000) / 1000 : 0)) : undefined,
    offers: {
      pct_off_share: share(o.with_pct_off || 0),
      free_delivery_share: share(o.free_delivery || 0),
      promo_code_share: share(o.promo_code || 0),
      max_pct_off: o.max_pct_off ?? null,
      common_pct_off: (o.top_pct_off || []).map((x) => x.pct),
    },
    recent: (p.recent || []).map(({ when, at, title, body }) => ({ when, at, title, body })),
  };
}

export function ruleText(rule = DEFAULT_RULE) {
  return `${rule.min_pushes}+ pushes in the last ${rule.days} days, on at least ${rule.min_active_days} different days, with one in the last ${rule.max_silent_days} days`;
}

export function categoryText(snap) {
  const cats = (snap?.tracker?.categories || []).map((c) => c.toLowerCase());
  if (!cats.length) return "retail apps";
  if (cats.length === 1) return `${cats[0]} apps`;
  return `${cats.slice(0, -1).join(", ")} and ${cats[cats.length - 1]} apps`;
}

async function call(getToken, path, init = {}) {
  const token = await getToken();
  const res = await fetch(`${API_URL}/web/tracker${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers || {}) },
  });
  let body = {};
  try {
    body = await res.json();
  } catch {
    body = {};
  }
  // A 402 paid-plan answer carries an upgrade link: surface it instead of a generic error (utils/paywall.js).
  const paywall = paywallFrom(res.status, body);
  if (paywall) throw new PaidPlanError(paywall);
  return { status: res.status, body };
}

// -> { access: bool, brands: [slug], reason?, email? }
export async function fetchTrackerMe(getToken) {
  if (DEV_PREVIEW) {
    // ?preview=slug1,slug2 seeds the picks (for screenshots); ?preview=1 uses what this browser saved.
    const seed = new URLSearchParams(window.location.search).get("preview");
    if (seed && seed !== "1") return { access: true, brands: seed.split(","), email: "preview@localhost" };
    let brands = [];
    try {
      brands = JSON.parse(window.localStorage.getItem(PREVIEW_KEY) || "[]");
    } catch {
      brands = [];
    }
    return { access: true, brands, email: "preview@localhost" };
  }
  const { status, body } = await call(getToken, "/me");
  if (status === 200) return body;
  if (status === 403) return { access: false, reason: body.reason, email: body.email };
  if (status === 404) return { access: false, reason: "disabled" };
  throw new Error(`HTTP ${status}`);
}

// -> GET /web/tracker/data body: { data_to, caveat, demo, tracker: {brands (own picks), categories, max_brands}, brand_pages }
export async function fetchTrackerData(getToken, picks) {
  if (DEV_PREVIEW) {
    const res = await fetch(DEMO_DATA_URL, { cache: "no-cache" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const view = trackerView(await res.json(), picks);
    const pages = Object.fromEntries(Object.entries(view.brand_pages).map(([s, p]) => [s, outwardPage(p)]));
    return { ...view, brand_pages: pages };
  }
  const { status, body } = await call(getToken, "/data");
  if (status !== 200) throw new Error(body.error || `HTTP ${status}`);
  return body;
}

// Loads the tracker data once access is confirmed, and again whenever the saved picks change.
export function useTrackerData(getToken, me) {
  const [state, setState] = useState({ data: null, error: null });
  const key = me?.access ? (me.brands || []).join(",") : null;
  useEffect(() => {
    if (key === null) return undefined;
    let alive = true;
    fetchTrackerData(getToken, key ? key.split(",") : [])
      .then((data) => alive && setState({ data, error: null }))
      .catch((error) => alive && setState((s) => ({ data: s.data, error })));
    return () => {
      alive = false;
    };
  }, [key, getToken]);
  return state;
}

// Cadence alerts (GET /web/tracker/alerts): changes in how each picked brand sends, judged against its own
// previous 28 days. Off unless VITE_FEATURE_TRACKER_ALERTS=1 here and TRACKER_ALERTS_ENABLED=1 on the API.
// The API orders them by the user's pick order, then type; never by size. Shown as the API words them.
export const NO_ALERTS_TEXT = "No changes in how these brands send this week.";

function previewAlerts(picks) {
  // Invented example for the dev preview only (demo brands, made-up numbers).
  const slug = picks[0];
  if (!slug) return { alerts: [], brands: [], caveat: "" };
  const name = slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  return {
    brands: picks,
    caveat: "Counts are pushes tracked by NotiFlow. Brands segment and personalise sends, so treat volumes as directional, not a brand's total output.",
    alerts: [
      {
        alert_id: "preview00001",
        brand: name,
        brand_slug: slug,
        type: "volume_up",
        confidence: "medium",
        detected_at: "2026-11-27T06:00:00+00:00",
        headline: `${name} is sending more since Mon 23 Nov: about 2.1x its usual daily rate (2.5 a day, usually 1.2).`,
        data_quality: { label: "partial", skewed: true, line: "Coverage: partial, skewed (Shopping & beauty, preview data)" },
      },
    ],
  };
}

// -> { alerts: [...], brands: [slug], caveat } (alerts already in the API's order)
export async function fetchTrackerAlerts(getToken, picks) {
  if (DEV_PREVIEW) return previewAlerts(picks);
  const { status, body } = await call(getToken, "/alerts");
  if (status === 404) return null; // alerts switched off on the API
  if (status !== 200) throw new Error(body.error || `HTTP ${status}`);
  return body;
}

export function useTrackerAlerts(getToken, me) {
  const [state, setState] = useState({ data: null, error: null });
  const key = FEATURE_TRACKER_ALERTS && me?.access ? (me.brands || []).join(",") : null;
  useEffect(() => {
    if (!key) return undefined;
    let alive = true;
    fetchTrackerAlerts(getToken, key.split(","))
      .then((data) => alive && setState({ data, error: null }))
      .catch((error) => alive && setState({ data: null, error }));
    return () => {
      alive = false;
    };
  }, [key, getToken]);
  return state;
}

export async function saveTrackerBrands(getToken, brands) {
  if (DEV_PREVIEW) {
    try {
      window.localStorage.setItem(PREVIEW_KEY, JSON.stringify(brands));
    } catch {
      /* preview only */
    }
    return { brands };
  }
  const { status, body } = await call(getToken, "/brands", { method: "PUT", body: JSON.stringify({ brands }) });
  if (status !== 200) throw new Error(body.error || `HTTP ${status}`);
  return body;
}
