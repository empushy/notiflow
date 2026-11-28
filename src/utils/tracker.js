// Self-serve competitor tracker (/tracker, /tracker/digest). Off unless VITE_FEATURE_TRACKER=1 at build time.
// Access (allowlist of verified emails) and saved picks live in the API: GET /web/tracker/me, PUT /web/tracker/brands,
// both 404 unless the API has TRACKER_ENABLED=1. Push data comes from the same daily snapshot as /this-week
// (useSnapshot in pushSnapshot.js); which brands are offered is decided by the snapshot's "tracker" block.
// See docs/tracker.md.

export const FEATURE_TRACKER = import.meta.env.VITE_FEATURE_TRACKER === "1";
const API_URL = import.meta.env.VITE_NOTIFLOW_API_URL;

// `npm run dev` only (import.meta.env.DEV is false in every build): /tracker?preview=1 skips sign-in and the
// API and keeps picks in this browser, so the layout can be reviewed against the demo snapshot.
export const DEV_PREVIEW =
  import.meta.env.DEV && typeof window !== "undefined" && new URLSearchParams(window.location.search).has("preview");
const PREVIEW_KEY = "tracker-preview-brands";

export const DEFAULT_RULE = { days: 30, min_pushes: 10, min_active_days: 7, max_silent_days: 7 };

// Brands the tracker may offer, in name order (never ranked by volume).
export function trackerBrands(snap) {
  const pages = snap?.brand_pages || {};
  return (snap?.tracker?.brands || []).map((slug) => pages[slug]).filter(Boolean);
}

export function maxBrands(snap) {
  return snap?.tracker?.max_brands || 4;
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
