// Dashboard structure B, "Watch · Explore · Check" (decision 33, 2026-12-10). Pure, so `node --test` can import it.
// - Main nav: these three sections only, on every page (desktop sidebar or header row, mobile bottom tab bar).
// - Account menu: plan, keys, settings, plus Pricing and the free tools so both stay reachable on mobile.
// - Each section has one purpose line (shown under its H1) and a next step (shown at the end of the page).

export const MAIN_NAV = [
  {
    to: "/watch",
    label: "Watch",
    match: ["/watch"],
    purpose: "What your rivals sent this week, each against its own usual week.",
  },
  {
    to: "/explore",
    label: "Explore",
    match: ["/explore", "/campaign-insights"],
    purpose: "Send times, tone and the pushes themselves, so you know the baseline before you judge a rival.",
  },
  {
    to: "/check",
    label: "Check",
    match: ["/check", "/tools"],
    purpose: "Paste one push: see where phones cut it off, how it compares with pushes in your market, its emoji and similar pushes. Free, no sign-up.",
  },
];

// Account menu (signed in). Every row is a link except log out; the menu never grows past the viewport.
export const ACCOUNT_NAV = [
  { to: "/settings/billing", label: "Plan & billing" },
  { to: "/settings/api-keys", label: "API keys" },
  { to: "/settings/account", label: "Account settings" },
  { to: "/pricing", label: "Pricing" },
  { to: "/check", label: "Free tools" },
  { to: "/methodology", label: "How the data is built", flag: "METHODOLOGY" },
];

export function accountNav(flags = {}) {
  return ACCOUNT_NAV.filter((it) => !it.flag || flags[it.flag] !== false);
}

// The main-nav section a path belongs to (null for settings, pricing and other pages).
export function sectionOf(pathname = "") {
  const p = String(pathname || "").split("?")[0];
  return MAIN_NAV.find((s) => s.match.some((m) => p === m || p.startsWith(`${m}/`))) || null;
}

// Explore's tabs. Campaigns is listed only when its flag is on (labels refreshed). `account`: signed-out visitors
// see the tab locked with a sign-up sheet (decision 36: Overview and When are the public part).
export const EXPLORE_TABS = [
  { to: "/explore", label: "Overview", end: true, filters: true },
  { to: "/explore/when", label: "When", filters: true },
  { to: "/explore/tone", label: "Tone", filters: true, account: "tone" },
  { to: "/explore/rankings", label: "Rankings", filters: true, account: "rankings" },
  { to: "/explore/compare", label: "Compare brands", account: "compare" },
  { to: "/explore/search", label: "Search pushes", account: "search" },
  { to: "/campaign-insights", label: "Campaigns", flag: "CAMPAIGN_INSIGHTS" },
];

export function exploreTabs(flags = {}) {
  return EXPLORE_TABS.filter((t) => !t.flag || flags[t.flag] === true);
}

// URL slug for a brand name ("Harbour & Pine" -> "harbour-and-pine"), the same rule the watchlist builder uses.
export function brandSlug(name = "") {
  return String(name)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// Each free tool's next step (K4: the tools link to each other). Every tool also links to Watch and to all checks.
const TOOL_NEXT = {
  "/tools/decoder": { to: "/tools/grade", label: "grade it against retail pushes" },
  "/tools/preview": { to: "/tools/grade", label: "grade it against retail pushes" },
  "/tools/grade": { to: "/tools/preview", label: "see where phones cut it off" },
  "/tools/emoji": { to: "/tools/grade", label: "grade the whole push" },
  "/tools/send-times": { to: "/tools/calendar", label: "when retail moments start" },
  "/tools/calendar": { to: "/tools/send-times", label: "the best hours to send" },
  "/tools/glance": { to: "/tools/preview", label: "see where phones cut it off" },
};
export function toolNext(pathname = "") {
  return TOOL_NEXT[String(pathname).replace(/\/+$/, "")] || null;
}

// Old URLs -> their new homes (query strings are kept by the redirect component).
export const MOVED = [
  { from: "/home", to: "/watch" },
  { from: "/watchlist", to: "/watch" },
  { from: "/brand-insights", to: "/watch/brands" },
  { from: "/brand_insights", to: "/watch/brands" },
  { from: "/search", to: "/explore/search" },
  { from: "/tools", to: "/check" },
];

// /watchlist/:slug -> /watch/:slug; /brand-insights?brand=X -> /watch/<slug of X>.
export function movedTarget(pathname, search = "") {
  const params = new URLSearchParams(search || "");
  const wl = /^\/watchlist\/([^/]+)\/?$/.exec(pathname || "");
  if (wl) return `/watch/${wl[1]}`;
  if (pathname === "/brand-insights" || pathname === "/brand_insights") {
    const b = params.get("brand");
    return b ? `/watch/${brandSlug(b)}` : "/watch/brands";
  }
  const hit = MOVED.find((m) => m.from === pathname);
  if (!hit) return null;
  const q = String(search || "").replace(/^\?/, "");
  return q ? `${hit.to}?${q}` : hit.to;
}
