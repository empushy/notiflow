// The one route table. Every page is lazy-loaded (its own chunk); App.jsx renders the table inside one Suspense.
// Fields:
//   path    react-router path
//   load    () => import(...) of the page module; `pick` names a named export (default: default)
//   flag    false hides the route (flags.js). Omit for always-on routes.
//   auth    true wraps the page in ProtectedRoute (sign-in, keeps ?next=)
//   preview true lets `npm run dev` open it signed out with ?preview=1 (synthetic data, never in a build)
//   muted   true mutes the emoji background on this route (data and app pages)
// Settings pages live under /settings (ProtectedRoute + Outlet in App.jsx): see SETTINGS_ROUTES.
// Note: flagged-off pages still emit a chunk in dist/ (not loaded, but fetchable). The repo is public anyway.
import { lazy } from "react";
import {
  DATA_CARD,
  DEMO,
  GLANCE,
  METHODOLOGY,
  PARTNER_KIT,
  PUSH_ALERTS,
  PUSH_PAGES,
  STATE_OF_PUSH,
  TRACKER,
  TRACKER_BILLING,
  TRACKER_COPY_CHECK,
  TRACKER_DIGEST,
  WATCHLIST,
  CAMPAIGN_INSIGHTS,
  EMAIL_SENDERS,
  EMAIL_INSIGHTS,
  COVERAGE_CHECK,
  BULK_COVERAGE,
  COHORT,
  WEEKLY_BRIEF,
  SAMPLE_BRAND_PAGE,
  DATA_LICENCE,
  GAPS_WEB,
  ACADEMIC_PRICES,
  BRAND_PREVIEW,
  ARCHIVE_VIEW,
  TRENDING,
  MENTIONS,
  GUIDE,
  RUN5_WEB,
  REDESIGN,
  AGENCY_UI,
  RUN9_BRIEF,
} from "./flags.js";

const page = (load, pick) => lazy(pick ? () => load().then((m) => ({ default: m[pick] })) : load);

// Redesign (VITE_FEATURE_REDESIGN=1 only): new pages on new paths; every old URL keeps its page.
const REDESIGN_ROUTES = REDESIGN
  ? [
      { path: "/dashboard", muted: true, Page: page(() => import("./redesign/pages/Dashboard")) },
      { path: "/brands", muted: true, Page: page(() => import("./redesign/pages/Brands")) },
      { path: "/brands/:slug", muted: true, Page: page(() => import("./redesign/pages/BrandProfile")) },
      { path: "/industries", muted: true, Page: page(() => import("./redesign/pages/Industries")) },
      { path: "/industries/:key", muted: true, Page: page(() => import("./redesign/pages/Industries")) },
      { path: "/trends", muted: true, Page: page(() => import("./redesign/pages/Trends")) },
      { path: "/notifications", muted: true, Page: page(() => import("./redesign/pages/Notifications")) },
      { path: "/moments", muted: true, Page: page(() => import("./redesign/pages/Moments")) },
      { path: "/moments/:key", muted: true, Page: page(() => import("./redesign/pages/Moments")) },
      { path: "/", Page: page(() => import("./redesign/pages/WebHome")) },
      { path: "/insights", Page: page(() => import("./redesign/pages/Insights")) },
      { path: "/pricing", Page: page(() => import("./redesign/pages/Pricing")) },
      // Agency tools (AGENCY_UI, run 7 Priya): client watchlists and the white-label client brief.
      { path: "/clients", flag: AGENCY_UI, muted: true, Page: page(() => import("./redesign/pages/Clients")) },
      { path: "/clients/brief", flag: AGENCY_UI, muted: true, Page: page(() => import("./redesign/pages/ClientBrief")) },
    ]
  : [];

export const ROUTES = [
  ...REDESIGN_ROUTES,
  // Public
  // "/": the landing (what NotiFlow is, four ways in) for signed-out visitors, /watch when signed in
  // (Kieran, 2026-12-10, after decision 33).
  // With REDESIGN on, "/" is the new website home (REDESIGN_ROUTES); the old landing stays the default.
  { path: "/", flag: !REDESIGN, Page: page(() => import("./pages/Dashboard")) },
  { path: "/auth", Page: page(() => import("./pages/Auth")) },
  { path: "/about", Page: page(() => import("./pages/About")) },
  { path: "/newsletter", Page: page(() => import("./pages/Newsletter")) },
  { path: "/terms/watchlist", Page: page(() => import("./pages/WatchlistTerms")) },
  // Terms of use + data licence (persona re-run 2026-12-29 item 13): off until Kieran approves the legal text.
  { path: "/terms/use", flag: DATA_LICENCE, Page: page(() => import("./pages/LegalText"), "TermsOfUse") },
  { path: "/terms/data", flag: DATA_LICENCE, Page: page(() => import("./pages/LegalText"), "DataLicence") },
  // Academic and research plans (Kieran 2026-12-29 21:23): prices + eligibility form.
  { path: "/academic", flag: ACADEMIC_PRICES, Page: page(() => import("./pages/Academic")) },
  // /terms lists the published legal pages, /privacy opens the privacy policy on empushy.com (UX round 2, 2026-12-19).
  { path: "/terms", Page: page(() => import("./pages/Legal"), "Terms") },
  { path: "/privacy", Page: page(() => import("./pages/Legal"), "Privacy") },
  // /pricing: the paid tracker page when in-app billing is on, otherwise the page that hands off to www /tracker.
  { path: "/pricing", flag: TRACKER_BILLING && !REDESIGN, muted: true, Page: page(() => import("./pages/TrackerPricing")) },
  { path: "/pricing", flag: !TRACKER_BILLING && !REDESIGN, Page: page(() => import("./pages/Pricing")) },
  { path: "/methodology", flag: METHODOLOGY, muted: true, Page: page(() => import("./pages/Methodology")) },
  // Feature guide (growth docs audit 2026-12-29): what each feature is, how to use it, why, one example.
  { path: "/guide", flag: GUIDE, muted: true, Page: page(() => import("./pages/Guide")) },
  { path: "/data-card", flag: DATA_CARD, muted: true, Page: page(() => import("./pages/DataCard")) },

  // Free tools (public, no sign-in)
  { path: "/tools/decoder", muted: true, Page: page(() => import("./pages/tools/Decoder")) },
  { path: "/tools/preview", muted: true, Page: page(() => import("./pages/tools/Preview")) },
  { path: "/tools/grade", muted: true, Page: page(() => import("./pages/tools/Grade")) },
  { path: "/tools/send-times", muted: true, Page: page(() => import("./pages/tools/SendTimes")) },
  { path: "/tools/calendar", muted: true, Page: page(() => import("./pages/tools/RetailCalendar")) },
  { path: "/tools/emoji", muted: true, Page: page(() => import("./pages/tools/EmojiCheck")) },
  { path: "/tools/glance", flag: GLANCE, muted: true, Page: page(() => import("./pages/tools/Glance")) },

  // Flag-gated public pages (off at launch)
  { path: "/this-week", flag: PUSH_PAGES, Page: page(() => import("./pages/push/ThisWeek")) },
  // Run 5 item 9 (RUN5_WEB): /brand/:slug moved to /watch/:slug (PARAM_REDIRECTS); the old retail-only page is retired.
  { path: "/brand/:slug", flag: PUSH_PAGES && !RUN5_WEB, Page: page(() => import("./pages/push/BrandPushes")) },
  { path: "/alerts", flag: PUSH_ALERTS, Page: page(() => import("./pages/push/Alerts")) },
  { path: "/state-of-push", flag: STATE_OF_PUSH, muted: true, Page: page(() => import("./pages/StateOfPush")) },
  { path: "/partner/benchmark-api", flag: PARTNER_KIT, muted: true, Page: page(() => import("./pages/partner/BenchmarkDocs")) },
  { path: "/demo", flag: DEMO, muted: true, Page: page(() => import("./pages/demo/Demo")) },
  // Public sample brand page per key market (audit 2026-12-29, C1): a fixed, dated snapshot; gates and CTAs link here.
  { path: "/sample/:market", flag: SAMPLE_BRAND_PAGE, muted: true, Page: page(() => import("./pages/sample/SampleBrand")) },
  // Run 7 gaps: /samples lists the sample files in public/samples/ (it was a 404).
  { path: "/samples", flag: GAPS_WEB, muted: true, Page: page(() => import("./pages/sample/SampleFiles")) },

  // Brand tracker (on since 2026-12-19, Kieran; VITE_FEATURE_TRACKER=0 turns it off). Paying users; the page handles
  // sign-in itself: signed-out visitors see a gate that keeps their place. The digest preview stays off (its own flag).
  { path: "/tracker", flag: TRACKER, muted: true, Page: page(() => import("./pages/push/Tracker")) },
  { path: "/tracker/digest", flag: TRACKER_DIGEST, muted: true, Page: page(() => import("./pages/push/TrackerDigest")) },
  { path: "/tracker/copy-check", flag: TRACKER_COPY_CHECK, muted: true, Page: page(() => import("./pages/tracker/CopyCheckPage")) },

  // Structure B, Watch · Explore · Check (decision 33, 2026-12-10). Watch, Explore and Check are public (signed-out
  // visitors see what each does); the brand pages and Search need a free account.
  { path: "/watch", preview: true, muted: true, Page: page(() => import("./pages/watch/Watch"), "WatchHome") },
  { path: "/watch/brands", auth: true, muted: true, Page: page(() => import("./pages/watch/Watch"), "WatchBrands") },
  // Weekly competitor brief (off unless VITE_FEATURE_WEEKLY_BRIEF=1): Watchlist customers; before /watch/:slug.
  { path: "/watch/brief", flag: WEEKLY_BRIEF, auth: true, muted: true, Page: page(() => import("./pages/watch/Brief")) },
  // Run 3 (BRAND_PREVIEW): signed out, a brand page is a preview with the free-account step (the page handles it).
  { path: "/watch/:slug", auth: !BRAND_PREVIEW, preview: true, muted: true, Page: page(() => import("./pages/watch/Watch"), "WatchBrand") },
  // Run 3 item 16: how an archive-only brand pushed then, plus the EUR 400 report on its archive.
  { path: "/archive/:slug", flag: ARCHIVE_VIEW, muted: true, Page: page(() => import("./pages/ArchiveView")) },
  { path: "/explore", muted: true, Page: page(() => import("./pages/explore/Explore"), "ExploreOverview") },
  { path: "/explore/when", muted: true, Page: page(() => import("./pages/explore/Explore"), "ExploreWhen") },
  { path: "/explore/tone", muted: true, Page: page(() => import("./pages/explore/Explore"), "ExploreTone") },
  { path: "/explore/rankings", muted: true, Page: page(() => import("./pages/explore/Explore"), "ExploreRankings") },
  { path: "/explore/compare", muted: true, Page: page(() => import("./pages/explore/Explore"), "ExploreCompare") },
  { path: "/explore/search", muted: true, Page: page(() => import("./pages/explore/Explore"), "ExploreSearch") },
  // Explore > Email (2026-12-16): signed out sees one headline, each view is free with an account, "Your brands" is
  // Watchlist (the page asks the API, which decides). Off unless VITE_FEATURE_EMAIL_INSIGHTS=1.
  { path: "/explore/email", flag: EMAIL_INSIGHTS, muted: true, Page: page(() => import("./pages/explore/ExploreEmail")) },
  { path: "/explore/email/:view", flag: EMAIL_INSIGHTS, muted: true, Page: page(() => import("./pages/explore/ExploreEmail")) },
  // Trending terms and Mentions (REQUEST-2026-12-30): off unless VITE_FEATURE_TRENDING / VITE_FEATURE_MENTIONS = "1".
  { path: "/explore/trending", flag: TRENDING, muted: true, Page: page(() => import("./pages/explore/ExploreTrending"), "TrendingPage") },
  { path: "/explore/trending/:id", flag: TRENDING, muted: true, Page: page(() => import("./pages/explore/ExploreTrending"), "TrendingTermPage") },
  { path: "/explore/mentions", flag: MENTIONS, muted: true, Page: page(() => import("./pages/explore/ExploreTrending"), "MentionsPage") },
  { path: "/explore/mentions/:id", flag: MENTIONS, muted: true, Page: page(() => import("./pages/explore/ExploreTrending"), "MentionsEntityPage") },
  { path: "/check", muted: true, Page: page(() => import("./pages/check/Check")) },
  // "Do you track my rivals?" (REQUEST-2026-12-20 item 3); off unless VITE_FEATURE_COVERAGE_CHECK=1
  // Bulk coverage check (persona run 3, Priya): paste up to 25 brands, one row each.
  { path: "/coverage/bulk", flag: COVERAGE_CHECK && BULK_COVERAGE, muted: true, Page: page(() => import("./pages/BulkCoverage")) },
  { path: "/coverage", flag: COVERAGE_CHECK, muted: true, Page: page(() => import("./pages/Coverage")) },
  // Similar-brands cohort for a rival we don't track (REQUEST-2026-12-29 B); public, editing needs a free account.
  { path: "/cohort", flag: COHORT, muted: true, Page: page(() => import("./pages/Cohort")) },
  // Campaign Insights: hidden until its labels are refreshed (decision 33). Kept behind VITE_FEATURE_CAMPAIGN_INSIGHTS;
  // with the flag off the URL lands on Explore (REDIRECTS).
  { path: "/campaign-insights", flag: CAMPAIGN_INSIGHTS, auth: true, muted: true, Page: page(() => import("./pages/CampaignInsights")) },
  // Email senders (2026-12-15): allowlisted accounts add brand newsletters per market; off unless VITE_FEATURE_EMAIL_SENDERS=1.
  { path: "/email-senders", flag: EMAIL_SENDERS, auth: true, muted: true, Page: page(() => import("./pages/EmailSenders")) },
].filter((r) => r.flag !== false);

// Children of /settings (all signed in).
export const SETTINGS_ROUTES = [
  { path: "account", Page: page(() => import("./pages/settings/Account")) },
  { path: "api-keys", Page: page(() => import("./pages/settings/ApiKeys")) },
  { path: "billing", Page: page(() => import("./pages/settings/Billing")) },
];

// Old URLs kept as redirects.
export const REDIRECTS = [
  { from: "/settings/plans", to: "/settings/billing" },
  { from: "/signin", to: "/auth" },
  { from: "/signup", to: "/auth" },
  { from: "/account", to: "/settings/account" }, // audit 2026-12-29 row 25: /account was a 404
  // Persona run 9 R9-4: alerts are not sent (the alert models failed their checks), so /alerts (a 404, linked from the
  // Stripe product text) lands on the weekly brief, which is what the plan delivers.
  ...(RUN9_BRIEF && !PUSH_ALERTS ? [{ from: "/alerts", to: "/watch/brief" }] : []),
  // Run 5 item 9: the licence's short URLs (both spellings) land on the data licence.
  ...(RUN5_WEB ? ["/licence", "/license"].map((from) => ({ from, to: DATA_LICENCE ? "/terms/data" : "/terms" })) : []),
  ...(SAMPLE_BRAND_PAGE ? [{ from: "/sample", to: "/sample/retail" }] : []),
  { from: "/campaign_insights", to: CAMPAIGN_INSIGHTS ? "/campaign-insights" : "/explore" },
  ...(CAMPAIGN_INSIGHTS ? [] : [{ from: "/campaign-insights", to: "/explore" }]),
  // Decision 19 (2026-12-08): with the tracker off, its URLs (nav, emails, bookmarks) land on Watch.
  ...(TRACKER
    ? [
        ...(TRACKER_DIGEST ? [] : [{ from: "/tracker/digest", to: "/tracker" }]),
        ...(TRACKER_COPY_CHECK ? [] : [{ from: "/tracker/copy-check", to: "/tracker" }]),
      ]
    : ["/tracker", "/tracker/digest", "/tracker/copy-check"].map((from) => ({ from, to: WATCHLIST ? "/watch" : "/pricing" }))),
];

// Redirects that keep a path parameter: App.jsx renders <Navigate> to to(params). Run 5 item 9: /brand/<slug> ->
// /watch/<slug> (the old page said "Brand pages cover retail brands"; /watch covers every market).
export const PARAM_REDIRECTS = RUN5_WEB ? [{ from: "/brand/:slug", to: ({ slug }) => `/watch/${encodeURIComponent(slug || "")}` }] : [];

// Moved in decision 33 (structure B). These keep the query string and map params (App.jsx renders <Moved />, which
// asks nav.js movedTarget): /home, /watchlist(/:slug), /brand-insights(?brand=), /search(?q=), /tools.
export const MOVED_ROUTES = ["/home", "/watchlist", "/watchlist/:slug", "/brand-insights", "/brand_insights", "/search", "/tools"];

// Background muted on these prefixes (data and app pages). Derived from the table plus /settings.
export const MUTED_PREFIXES = ["/settings", ...new Set(ROUTES.filter((r) => r.muted).map((r) => r.path.split("/:")[0]))];
