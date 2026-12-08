// Every build-time feature flag, in one place. A flag is on only when its VITE_* var is exactly "1" at build time
// (Vercel env for the web project). Launch set (DECISIONS 2026-12-08): TRACKER, WATCHLIST, TRACKER_EXPORT,
// COPY_CHECK and METHODOLOGY on; TRACKER_BILLING, MARKET_TRACKER, the rest off.
//
// Rules for this file:
// - Read each var by its full name (import.meta.env.VITE_X). Never read the bare import.meta.env object: Vite then
//   inlines EVERY VITE_* value into the public bundle.
// - Each read is wrapped so `node --test` can import this file (import.meta.env exists only under Vite).
// - Flags that need another flag are written as `A && ...`, so pages only check one name.
// - The utils re-export these under their old FEATURE_* names; new code imports from here.

function on(read) {
  try {
    return read() === "1";
  } catch {
    return false;
  }
}

function str(read, fallback = "") {
  try {
    return read() || fallback;
  } catch {
    return fallback;
  }
}

// True under `npm run dev` only (false in every build and under node).
export const IS_DEV = (() => {
  try {
    return import.meta.env.DEV === true;
  } catch {
    return false;
  }
})();

// Public API base URL (not a secret). Empty under node.
export const API_URL = str(() => import.meta.env.VITE_NOTIFLOW_API_URL);

export const TRACKER = on(() => import.meta.env.VITE_FEATURE_TRACKER);
export const TRACKER_BILLING = TRACKER && on(() => import.meta.env.VITE_FEATURE_TRACKER_BILLING);
export const TRACKER_ALERTS = TRACKER && on(() => import.meta.env.VITE_FEATURE_TRACKER_ALERTS);
export const MARKET_TRACKER = TRACKER && on(() => import.meta.env.VITE_FEATURE_MARKET_TRACKER);
export const TRACKER_EXPORT = on(() => import.meta.env.VITE_FEATURE_TRACKER_EXPORT);
export const COPY_CHECK = on(() => import.meta.env.VITE_FEATURE_COPY_CHECK);
export const WATCHLIST = on(() => import.meta.env.VITE_FEATURE_WATCHLIST);
export const METHODOLOGY = on(() => import.meta.env.VITE_FEATURE_METHODOLOGY);
export const PUSH_PAGES = on(() => import.meta.env.VITE_FEATURE_PUSH_PAGES);
export const PUSH_ALERTS = on(() => import.meta.env.VITE_FEATURE_PUSH_ALERTS);
export const STATE_OF_PUSH = on(() => import.meta.env.VITE_FEATURE_STATE_OF_PUSH);
export const GLANCE = on(() => import.meta.env.VITE_FEATURE_GLANCE);
export const PARTNER_KIT = on(() => import.meta.env.VITE_FEATURE_PARTNER_KIT);
export const DEMO = on(() => import.meta.env.VITE_FEATURE_DEMO);
export const PII_STORAGE_LIVE = on(() => import.meta.env.VITE_PII_STORAGE_LIVE);

// Copy check lives under /tracker, so it needs both.
export const TRACKER_COPY_CHECK = TRACKER && COPY_CHECK;

export const FLAGS = {
  TRACKER,
  TRACKER_BILLING,
  TRACKER_ALERTS,
  MARKET_TRACKER,
  TRACKER_EXPORT,
  COPY_CHECK,
  TRACKER_COPY_CHECK,
  WATCHLIST,
  METHODOLOGY,
  PUSH_PAGES,
  PUSH_ALERTS,
  STATE_OF_PUSH,
  GLANCE,
  PARTNER_KIT,
  DEMO,
  PII_STORAGE_LIVE,
};
