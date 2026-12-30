// Dashboard structure B, "Watch · Explore · Check" (decision 33, 2026-12-10). Pure, so `node --test` can import it.
// - Main nav: these three sections only, on every page (desktop sidebar or header row, mobile bottom tab bar).
// - Account menu: plan, keys, settings, plus Pricing and the free tools so both stay reachable on mobile.
// - Each section has one purpose line (shown under its H1) and a next step (shown at the end of the page).

export const MAIN_NAV = [
  {
    to: "/watch",
    label: "Watch",
    match: ["/watch", "/tracker"],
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

// Account menu (signed in). Every row is a link except sign out; the menu never grows past the viewport.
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
  { to: "/explore", label: "Overview", end: true, filters: true, hint: "Every market, and what changed" },
  { to: "/explore/when", label: "When they push", filters: true, hint: "Busiest hours and days" },
  { to: "/explore/tone", label: "Tone", filters: true, account: "tone", hint: "How pushes sound" },
  { to: "/explore/rankings", label: "Rankings", filters: true, account: "rankings", hint: "Top brands in each market" },
  { to: "/explore/compare", label: "Compare brands", account: "compare", hint: "Brands side by side" },
  { to: "/explore/search", label: "Search pushes", account: "search", hint: "Any push, word for word" },
  { to: "/campaign-insights", label: "Campaigns", flag: "CAMPAIGN_INSIGHTS", hint: "Campaign types by week" },
  { to: "/explore/email", label: "Email", flag: "EMAIL_INSIGHTS", hint: "Brand newsletters by market" },
  { to: "/explore/trending", label: "Trending", flag: "TRENDING", hint: "New in brand messages, then what is rising" },
  { to: "/explore/mentions", label: "Mentions", flag: "MENTIONS", hint: "Who and what brands name" },
];

export function exploreTabs(flags = {}) {
  return EXPLORE_TABS.filter((t) => !t.flag || flags[t.flag] === true);
}

// The Explore filters that travel with a link to another filtered Explore page (UX audit 2026-12-18: the signed-in
// sidebar dropped them, so a market picked on When was lost on Tone). Only these keys; anything else stays behind.
export const KEPT_FILTERS = ["sector", "market", "language", "window", "compare", "brand"];

export function withKeptFilters(to, search = "", filters = false) {
  if (!filters) return to;
  const q = new URLSearchParams(search || "");
  const kept = new URLSearchParams([...q].filter(([k]) => KEPT_FILTERS.includes(k))).toString();
  return kept ? `${to}?${kept}` : to;
}

// The signed-in sidebar. Kieran 2026-12-15 ("the menu on the left is terrible"): one line per page with an icon, three
// quiet group labels (Watch, Explore, Tools), the hint only as a tooltip, and the account (plan, keys, settings,
// pricing, sign out) in one menu at the foot of the sidebar instead of a fourth group plus a header menu.
// The mobile tab bar and the signed-out header keep the three sections (MAIN_NAV); Explore's in-page tabs read the
// same EXPLORE_TABS. `match`: extra path prefixes that make the row current (a brand page lights "Brands").
// `icon`: a key into SIDEBAR_ICONS (components/layout/navIcons.jsx); nav.js stays free of JSX for `node --test`.
const EXPLORE_ICONS = {
  "/explore": "overview",
  "/explore/when": "when",
  "/explore/tone": "tone",
  "/explore/rankings": "rankings",
  "/explore/compare": "compare",
  "/explore/search": "search",
  "/campaign-insights": "campaigns",
  "/explore/email": "email",
  "/explore/trending": "trending",
  "/explore/mentions": "mentions",
};

export function navGroups(flags = {}) {
  return [
    {
      label: "Watch",
      items: [
        { to: "/watch", label: "This week", hint: "Your market and starred brands", end: true, icon: "week" },
        { to: "/watch/brands", label: "Brands", hint: "Any brand's rhythm and pushes", match: ["/watch/"], icon: "brands" },
        ...(flags.TRACKER === true
          ? [{ to: "/tracker", label: "Watchlist", hint: "Up to five brands, day by day", match: ["/tracker/"], icon: "tracker" }]
          : []),
      ],
    },
    {
      label: "Explore",
      items: exploreTabs(flags).map(({ to, label, hint, end, account, filters }) => ({ to, label, hint, end, account, filters, icon: EXPLORE_ICONS[to] })),
    },
    {
      label: "Tools",
      items: [
        { to: "/check", label: "Check a push", hint: "Free: cut-offs, grade, emoji", match: ["/tools/"], icon: "check" },
        ...(flags.EMAIL_SENDERS === true
          ? [{ to: "/email-senders", label: "Email senders", hint: "Newsletters we follow for you", icon: "senders" }]
          : []),
      ],
    },
  ];
}

// Pages that live in the account menu at the foot of the sidebar (its button shows as current there).
export function isAccountPath(pathname = "") {
  const p = String(pathname || "").split("?")[0];
  return accountNav({}).some((i) => i.to !== "/check" && (p === i.to || p.startsWith(`${i.to}/`))) || p.startsWith("/settings/");
}

// The one current row for a path: an exact match wins, then the longest `match` prefix, then a sub-path of a row.
export function activeNavItem(groups, pathname = "") {
  const p = String(pathname || "").split("?")[0].replace(/\/+$/, "") || "/";
  const items = groups.flatMap((g) => g.items);
  const exact = items.find((i) => i.to === p);
  if (exact) return exact.to;
  let best = null;
  let len = 0;
  for (const i of items) {
    for (const m of [...(i.match || []), ...(i.end ? [] : [`${i.to}/`])]) {
      if (p.startsWith(m) && m.length > len) {
        best = i.to;
        len = m.length;
      }
    }
  }
  return best;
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
