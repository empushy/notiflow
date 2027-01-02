// Every build-time feature flag, in one place (Vercel env for the web project, read at build time).
// - Launched features (decision 18, 2026-12-08): WATCHLIST and METHODOLOGY are ON unless their VITE_* var is "0" at
//   build time (kill switch: set to 0 in Vercel, then Redeploy).
// - Decision 19 (2026-12-08): the watchlist is the EUR 99 product. TRACKER, TRACKER_EXPORT and COPY_CHECK (the old
//   /tracker pages and their tools) are default OFF again; /tracker and /tracker/digest redirect to /watchlist.
// - 2026-12-19 (Kieran: the brand tracker "should be live in code"): TRACKER is default ON again ("0" = off).
// - 2026-12-19 (Kieran approved: real-data check, switch on what passes): TRACKER_EXPORT and COPY_CHECK passed and are
//   default ON under the tracker ("0" = off). TRACKER_ALERTS failed the alert quality check and stays off; the digest
//   preview, market picker and billing stay default OFF.
// - 2026-12-28: GLANCE, DATA_CARD, WATCHLIST_HIDE_SHORT_BASELINE, EMAIL_SENDERS, COVERAGE_CHECK, CSV_EXPORT, MESSAGE_EXPORT,
//   COMING_UP and WATCHLIST_SALE7D are default ON ("0" = off) after a real-data outward check.
// - 2026-12-29: CAMPAIGN_INSIGHTS, DEMO, PARTNER_KIT, PUSH_PAGES, TRACKER_DIGEST and WEEKLY_BRIEF are default ON ("0" =
//   off): their API data is built, uploaded and checked. MARKET_TRACKER stays off (the page promises a digest email that
//   nothing sends), PUSH_ALERTS and STATE_OF_PUSH stay off until their Vercel function env is set.
// - Every other flag (TRACKER_BILLING, TRACKER_ALERTS, MARKET_TRACKER, PUSH_ALERTS, ...) is on only when its var is exactly "1".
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

// Launched features: unset or empty = on; "0" (or false/off/no) = off. Under node (no import.meta.env) = unset = on.
const OFF_VALUES = new Set(["0", "false", "off", "no"]);
export function onByDefault(read) {
  try {
    const v = read();
    return !OFF_VALUES.has(String(v ?? "").trim().toLowerCase());
  } catch {
    return true;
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
// Run 6 item 14 (RUN6_WEB): one API host everywhere. The Vercel env var still named the Render host on 30 Dec 2026, so
// the site's own calls went to notiflow-api.onrender.com while docs, curl examples, widget.js and CSV links said
// api.notiflow.empushy.com (the same service). That host is mapped to the public one; any other value (a local API)
// is kept, and the Render host stays a hidden fallback only by setting VITE_FEATURE_RUN6_WEB=0.
export const PUBLIC_API_HOST = "https://api.notiflow.empushy.com";
const RENDER_API_HOST = /^https?:\/\/notiflow-api\.onrender\.com\/?$/i;
export function publicApiUrl(raw, run6 = true) {
  const v = String(raw || "").trim();
  return run6 && RENDER_API_HOST.test(v) ? PUBLIC_API_HOST : v;
}
export const API_URL = publicApiUrl(
  str(() => import.meta.env.VITE_NOTIFLOW_API_URL),
  onByDefault(() => import.meta.env.VITE_FEATURE_RUN6_WEB),
);

export const TRACKER = onByDefault(() => import.meta.env.VITE_FEATURE_TRACKER);
export const TRACKER_BILLING = TRACKER && on(() => import.meta.env.VITE_FEATURE_TRACKER_BILLING);
export const TRACKER_ALERTS = TRACKER && on(() => import.meta.env.VITE_FEATURE_TRACKER_ALERTS);
export const MARKET_TRACKER = TRACKER && on(() => import.meta.env.VITE_FEATURE_MARKET_TRACKER);
// /tracker/digest (the weekly email preview): index vs the week before, offer shares, UTC (2026-12-29).
export const TRACKER_DIGEST = TRACKER && onByDefault(() => import.meta.env.VITE_FEATURE_TRACKER_DIGEST);
export const TRACKER_EXPORT = TRACKER && onByDefault(() => import.meta.env.VITE_FEATURE_TRACKER_EXPORT);
export const COPY_CHECK = onByDefault(() => import.meta.env.VITE_FEATURE_COPY_CHECK);
export const WATCHLIST = onByDefault(() => import.meta.env.VITE_FEATURE_WATCHLIST);
export const METHODOLOGY = onByDefault(() => import.meta.env.VITE_FEATURE_METHODOLOGY);
export const PUSH_PAGES = onByDefault(() => import.meta.env.VITE_FEATURE_PUSH_PAGES);
export const PUSH_ALERTS = on(() => import.meta.env.VITE_FEATURE_PUSH_ALERTS);
export const STATE_OF_PUSH = on(() => import.meta.env.VITE_FEATURE_STATE_OF_PUSH);
export const GLANCE = onByDefault(() => import.meta.env.VITE_FEATURE_GLANCE);
export const PARTNER_KIT = onByDefault(() => import.meta.env.VITE_FEATURE_PARTNER_KIT);
export const DEMO = onByDefault(() => import.meta.env.VITE_FEATURE_DEMO);
// Data card (2026-12-20, REQUEST build-missing-features item 5): /data-card draft. Off unless "1"; website push needs Kieran.
export const DATA_CARD = onByDefault(() => import.meta.env.VITE_FEATURE_DATA_CARD);
export const PII_STORAGE_LIVE = on(() => import.meta.env.VITE_PII_STORAGE_LIVE);
// Watchlist brand page: hide the weekly bars while a brand has under 3 baseline weeks (2026-12-10; Kieran decides).
export const WATCHLIST_HIDE_SHORT_BASELINE = onByDefault(() => import.meta.env.VITE_FEATURE_WATCHLIST_HIDE_SHORT_BASELINE);
// Campaign Insights (decision 33, 2026-12-10): hidden until its campaign labels are refreshed on 2026 data. Off: the
// route redirects to /explore and no nav or tab links to it. "1": /campaign-insights works and Explore shows the tab.
export const CAMPAIGN_INSIGHTS = onByDefault(() => import.meta.env.VITE_FEATURE_CAMPAIGN_INSIGHTS);
// Email senders (2026-12-15): the brand newsletters we follow per market (/email-senders). Off unless "1"; the API
// (its own flag + allowlist) decides who sees data.
export const EMAIL_SENDERS = onByDefault(() => import.meta.env.VITE_FEATURE_EMAIL_SENDERS);
// Explore > Email for customers (2026-12-16): send times, offers, subject lines, email tools, Watchlist brand view.
// On since 2026-12-16 (Kieran); "0" switches it off. The API's EMAIL_INSIGHTS_ENABLED decides whether there is data. Signed out sees one headline.
export const EMAIL_INSIGHTS = onByDefault(() => import.meta.env.VITE_FEATURE_EMAIL_INSIGHTS);

// REQUEST-2026-12-20 (built, default OFF; each needs its API flag too):
// - COVERAGE_CHECK: the public "Do you track my rivals?" page /coverage (API COVERAGE_CHECK_ENABLED).
// - CSV_EXPORT: "Download CSV" + column guide on Explore, Explore > Email and Watchlist brand views (client-side,
//   cells exactly as shown; signed out never gets per-brand tables).
// - MESSAGE_EXPORT: the paid message-level CSV link on a Watchlist brand page (API MESSAGE_EXPORT_ENABLED; Kieran decides).
export const COVERAGE_CHECK = onByDefault(() => import.meta.env.VITE_FEATURE_COVERAGE_CHECK);
export const CSV_EXPORT = onByDefault(() => import.meta.env.VITE_FEATURE_CSV_EXPORT);
export const MESSAGE_EXPORT = onByDefault(() => import.meta.env.VITE_FEATURE_MESSAGE_EXPORT);
// Search coverage (audit 2026-12-29, C2): links from Search and brand pickers to /coverage, and "Request this brand"
// on a search miss (POST /web/coverage/request). Needs COVERAGE_CHECK. Default ON ("0" = off).
export const SEARCH_COVERAGE = COVERAGE_CHECK && onByDefault(() => import.meta.env.VITE_FEATURE_SEARCH_COVERAGE);
// Similar-brands cohort (REQUEST-2026-12-29-every-persona-buys B): a rival we do not track gets similar brands we do
// track on /coverage and on a Search miss, and /cohort?q=<rival> shows the cohort's charts (aggregates over 5+ members;
// API COHORT_ENABLED). Needs COVERAGE_CHECK. Default ON ("0" = off).
export const COHORT = COVERAGE_CHECK && onByDefault(() => import.meta.env.VITE_FEATURE_COHORT);
// Coming up (2026-12-20): a card on Watch home and watched brand pages with what brands did at this point last year,
// on this year's calendar (next 4 weeks). Watchlist: the watched brands; free and signed out: a sector view without
// brand names. Off unless "1"; the API's WATCH_COMING_UP_ENABLED decides whether there is data.
export const COMING_UP = WATCHLIST && onByDefault(() => import.meta.env.VITE_FEATURE_COMING_UP);
// Weekly competitor brief (2026-12-20): /watch/brief for Watchlist customers (validated line types only). Off unless
// "1"; the API's WATCH_BRIEF_ENABLED decides whether there is data. No email is sent from here.
export const WEEKLY_BRIEF = WATCHLIST && onByDefault(() => import.meta.env.VITE_FEATURE_WEEKLY_BRIEF);

// Sale in the next 7 days (2026-12-27): one line per Watchlist brand (band + plain-word reasons). Off unless "1";
// the API's WATCHLIST_SALE7D_ENABLED decides whether pages carry it.
export const WATCHLIST_SALE7D = WATCHLIST && onByDefault(() => import.meta.env.VITE_FEATURE_WATCHLIST_SALE7D);

// Email signed out (audit 2026-12-29, C8): one real chart on /explore/email (share of a typical brand's emails by time
// of day, all markets, default look-back). Shows only when the API's public overview carries `dayparts`.
export const EMAIL_PUBLIC_CHART = onByDefault(() => import.meta.env.VITE_FEATURE_EMAIL_PUBLIC_CHART);
// Market pickers (UI/UX audit 2026-12-29, C5 + C10): signed-out market picker on Explore Overview and When, the sector
// switch on /tools/send-times and /tools/calendar, and one market list (utils/marketList.js) with Games and
// Lifestyle & health shown "coming soon". Default ON ("0" = off). The R9 sector-link fix is not behind it.
export const MARKET_PICKERS = onByDefault(() => import.meta.env.VITE_FEATURE_MARKET_PICKERS);
// Sample brand pages (audit 2026-12-29, C1): public /sample/<market> from a fixed, dated snapshot; every sign-up gate
// and the EUR 99 CTAs link to it. Default ON ("0" = off).
export const SAMPLE_BRAND_PAGE = onByDefault(() => import.meta.env.VITE_FEATURE_SAMPLE_BRAND_PAGE);
// Cookie consent banner (audit R7/R8, 2026-12-29; Kieran decides). Off unless "1": analytics load exactly as today.
// "1": GA4 is stripped from index.html at build time and loads only after Accept (src/analytics/consent.js).
export const COOKIE_CONSENT = on(() => import.meta.env.VITE_FEATURE_COOKIE_CONSENT);
// Free tools read the API tagger's own labels (incl. trigger heads v4, PREREG-TRIG-4) instead of rebuilding them from
// span text in lmCore.js (2026-12-31, ML-only rule). Off unless "1": the tools behave exactly as before.
export const TAGGER_API_LABELS = on(() => import.meta.env.VITE_FEATURE_TAGGER_API_LABELS);
// Trending (novelty first) and Mentions (REQUEST-2026-12-30): Explore > Trending / Mentions and the Watchlist cards.
// On by default since 2026-12-30 (Kieran 00:45 "Switch them both on"; "0" = off). The tabs and pages still show only
// once the API serves a build (useTrendLive probes it): before that they are hidden and the routes go to /explore.
export const TRENDING = onByDefault(() => import.meta.env.VITE_FEATURE_TRENDING);
export const MENTIONS = onByDefault(() => import.meta.env.VITE_FEATURE_MENTIONS);
// Mentions v3 fine types (CONTRACT-2026-12-30-mentions-v3; Kieran 2026-12-31 "for anything not deployed, deploy it"):
// the types the API serves as validated (Holiday, Clothing & apparel; groups keyed t3:<type>) show next to the
// existing types with the Inferred chip, on Explore > Mentions, entity pages and the Trends page. Default ON ("0" =
// off: the t3 groups are dropped and the pages read as before). Nothing shows until the API serves a v3 build.
export const MENTIONS_V3 = MENTIONS && onByDefault(() => import.meta.env.VITE_FEATURE_MENTIONS_V3);
// Mentions round 4 (Kieran 2027-01-01 "Improve the models so we can go live with them"): the model mn-type-6 types
// (Countries, Cities, Regions, Apps & platforms, Media outlets, Consumer brands) next to Holiday and Clothing & apparel
// (mn-type-5); the Inferred chip names each group's model, and Consumer brands carries the API's care line. Default ON
// ("0" = off: the mn-type-6 groups are dropped, the pages read as the round 3 deploy).
export const MENTIONS_R4 = MENTIONS_V3 && onByDefault(() => import.meta.env.VITE_FEATURE_MENTIONS_R4);
// Pricing table's Custom/agency column (audit 2026-12-29): held until Kieran approves those prices. Off unless "1".
// 2026-12-29: Kieran approved the Agency / Custom / report prices, so default ON ("0" = off).
export const PRICING_CUSTOM_PLANS = onByDefault(() => import.meta.env.VITE_FEATURE_PRICING_CUSTOM_PLANS);

// Persona re-run 2026-12-29 (REQUEST persona-rerun-fixes + every-persona-buys). Default ON ("0" = off) unless noted:
// - PRICING_BUY_CTAS: a buy button on every plan (Agency and the report are mailto with the plan in the subject) and
//   the "how client workspaces work" note under Agency.
// - SAMPLE_PAGES_V2: more sample markets (news, games, fitness, beauty, experiences), email next to pushes, a Tone
//   teaser and a sample weekly brief.
// - MARKET_TEASERS: signed-out one-chart teaser per market before the free-account wall, the 12-month market trend
//   teaser and country filters on push Explore.
// - MARKET_FALLBACK: thin-history views say "Market view: <market> - <brand> joins as history builds".
// - CUSTOM_DATA_KIT: API and pricing summary plus the sample aggregates CSV under Custom.
// - DATA_LICENCE: the data licence / terms of use page. Default OFF (only "1"): Kieran approves the legal text first.
export const PRICING_BUY_CTAS = onByDefault(() => import.meta.env.VITE_FEATURE_PRICING_BUY_CTAS);
export const SAMPLE_PAGES_V2 = onByDefault(() => import.meta.env.VITE_FEATURE_SAMPLE_PAGES_V2);
export const MARKET_TEASERS = onByDefault(() => import.meta.env.VITE_FEATURE_MARKET_TEASERS);
export const MARKET_FALLBACK = onByDefault(() => import.meta.env.VITE_FEATURE_MARKET_FALLBACK);
export const CUSTOM_DATA_KIT = onByDefault(() => import.meta.env.VITE_FEATURE_CUSTOM_DATA_KIT);
// 2026-12-29 21:21 Kieran approved the final legal text ("push them"): DATA_LICENCE default ON ("0" = off).
export const DATA_LICENCE = onByDefault(() => import.meta.env.VITE_FEATURE_DATA_LICENCE);
// Academic prices (Kieran 2026-12-29 21:23 "Approved"): /academic with the eligibility form. Default ON ("0" = off).
export const ACADEMIC_PRICES = onByDefault(() => import.meta.env.VITE_FEATURE_ACADEMIC_PRICES);
// Persona re-run item 1 (S1): Ctrl+K and Search read /web/coverage/search (the /coverage source), with the local brand
// list as the fallback while the route 404s. Needs SEARCH_COVERAGE. Default ON ("0" = off).
export const COVERAGE_SEARCH = SEARCH_COVERAGE && onByDefault(() => import.meta.env.VITE_FEATURE_COVERAGE_SEARCH);

// Persona run 3 (REQUEST-2026-12-30-persona-run3-fixes), all default ON ("0" = off):
// - SAMPLES_RUN3: brand or market email on each sample (labelled), a real recent weekly brief, fashion / match-3 /
//   retention / gift-box samples, the anonymised white-label PDF sample.
// - BRAND_PREVIEW: a brand page for every tracked brand (email-only and travel too) and a signed-out preview of a
//   brand page (one chart; thin brands show their market view).
// - SIGNED_OUT_PREVIEWS: country filter, 12-month cards and email language views as signed-out teasers.
// - ARCHIVE_VIEW: archive-only brands get an archive view link and the EUR 400 report offer.
// - BULK_COVERAGE: /coverage/bulk, paste up to 25 brands and get a coverage table.
// - ACADEMIC_FORM: the non-commercial research access form on /methodology (no price).
export const SAMPLES_RUN3 = onByDefault(() => import.meta.env.VITE_FEATURE_SAMPLES_RUN3);
export const BRAND_PREVIEW = onByDefault(() => import.meta.env.VITE_FEATURE_BRAND_PREVIEW);
export const SIGNED_OUT_PREVIEWS = onByDefault(() => import.meta.env.VITE_FEATURE_SIGNED_OUT_PREVIEWS);
export const ARCHIVE_VIEW = onByDefault(() => import.meta.env.VITE_FEATURE_ARCHIVE_VIEW);
export const BULK_COVERAGE = onByDefault(() => import.meta.env.VITE_FEATURE_BULK_COVERAGE);
export const ACADEMIC_FORM = onByDefault(() => import.meta.env.VITE_FEATURE_ACADEMIC_FORM);
// Kieran decision A (2026-12-29, REPLY-2026-12-30-run3-api.md): the paid API offers brand-level figures within the data
// rules (GET /bench/v1/brands/<name>, by name only, up to 25 brands per key, 30-day swap lock, sandbox = the sample
// brands, indices and shares only). BRAND_API switches /pricing and /partner/benchmark-api to that wording; "0" = the
// market-level-only wording.
export const BRAND_API = onByDefault(() => import.meta.env.VITE_FEATURE_BRAND_API);
// Persona run 4 (REQUEST-2026-12-30-persona-run4-fixes), all default ON ("0" = off):
// - API_PRICES: the approved API price bands, the Custom range and the 14-day test key line on /pricing and
//   /partner/benchmark-api (growth REPLY-2026-12-30-run4-growth Part 1A, Kieran approved 30 Dec 2026).
// - EMAIL_ADDING: "Email: being added" on /coverage for brands on the email capture list, self-expiring after 30 days.
// - RUN4_WEB: run 4 copy and sample fixes (sample aliases, market email labels, tiles, archive and bulk wording, RTÉ,
//   index scale on preview bars, long-history CSV links, Teaching contents).
export const API_PRICES = onByDefault(() => import.meta.env.VITE_FEATURE_API_PRICES);
export const EMAIL_ADDING = onByDefault(() => import.meta.env.VITE_FEATURE_EMAIL_ADDING);
export const RUN4_WEB = onByDefault(() => import.meta.env.VITE_FEATURE_RUN4_WEB);
// Run 5 (30 Dec 2026), both default ON ("0" = off):
// - EMAIL_LIVE: Kieran "email should be live in API and web app": signed-out market-level email (mix, subjects,
//   FR/ES/IT/BE), email fields in the API docs, one "Email: being added" rule, no stale "coming soon" for email.
// - RUN5_WEB: persona run 5 web items (REQUEST-2026-12-30-persona-run5-fixes): one market list everywhere, Trending and
//   Mentions fixes, redirects, sample and archive fixes, persona copy.
export const EMAIL_LIVE = onByDefault(() => import.meta.env.VITE_FEATURE_EMAIL_LIVE);
export const RUN5_WEB = onByDefault(() => import.meta.env.VITE_FEATURE_RUN5_WEB);
// Trending past weeks (CONTRACT-2026-12-30-trending-weeks, Kieran "see what was trending weeks back"): a week picker on
// /explore/trending (?week= in the URL). Hidden until the API serves weeks_available. Default ON ("0" = off).
export const TRENDING_WEEKS = onByDefault(() => import.meta.env.VITE_FEATURE_TRENDING_WEEKS);
// Persona run 6 (30 Dec 2026, REQUEST-2026-12-30-persona-run6-fixes): one market list on every page, sample tile and
// coverage label from one rule, email date ranges, trending/mentions consistency, copy fixes. Default ON ("0" = off).
export const RUN6_WEB = onByDefault(() => import.meta.env.VITE_FEATURE_RUN6_WEB);
// Checkout path (REQUEST-2026-12-30-pm item 3, revenue blocker): a "Buy" button per paid plan on /pricing, /academic
// and /settings/billing, opening the plan's Stripe Payment Link from VITE_CHECKOUT_URL_<PLAN> (Vercel). An empty value
// shows "Request an invoice" (a pre-filled email the buyer sends). Default ON ("0" = the old email buttons).
export const CHECKOUT = onByDefault(() => import.meta.env.VITE_FEATURE_CHECKOUT);
// Public Payment Link URLs (not secrets: they are the buy pages). Empty = invoice fallback. See utils/checkout.js.
// 2027-01-02: Kieran's live links for watchlist, agency and report are the defaults (no Vercel edit); the env still overrides.
export const CHECKOUT_URLS = Object.freeze({
  watchlist: str(() => import.meta.env.VITE_CHECKOUT_URL_WATCHLIST, "https://buy.stripe.com/aFa14n3pu1749ai15Pc7u03"),
  agency: str(() => import.meta.env.VITE_CHECKOUT_URL_AGENCY, "https://buy.stripe.com/cNi4gz7FK6rofyG4i1c7u04"),
  report: str(() => import.meta.env.VITE_CHECKOUT_URL_REPORT, "https://buy.stripe.com/3cI8wP6BG5nkgCK8yhc7u05"),
  custom: str(() => import.meta.env.VITE_CHECKOUT_URL_CUSTOM),
  api_market: str(() => import.meta.env.VITE_CHECKOUT_URL_API_MARKET),
  api_brands: str(() => import.meta.env.VITE_CHECKOUT_URL_API_BRANDS),
  data_feed: str(() => import.meta.env.VITE_CHECKOUT_URL_DATA_FEED),
  academic_research: str(() => import.meta.env.VITE_CHECKOUT_URL_ACADEMIC_RESEARCH),
  academic_data_cut: str(() => import.meta.env.VITE_CHECKOUT_URL_ACADEMIC_DATA_CUT),
  academic_teaching: str(() => import.meta.env.VITE_CHECKOUT_URL_ACADEMIC_TEACHING),
  academic_department: str(() => import.meta.env.VITE_CHECKOUT_URL_ACADEMIC_DEPARTMENT),
});
// Feature guide (growth docs audit 2026-12-29): /guide, one entry per feature (what, how, why, example), linked from
// the footer, Pricing and Methodology. Default ON ("0" = off).
export const GUIDE = onByDefault(() => import.meta.env.VITE_FEATURE_GUIDE);
// Redesign (REQUEST-2026-12-30-redesign-minimal-cards, dashboard direction + one theme 21:28): the app shell with
// /dashboard, /brands, /brands/<slug>, /industries, /trends, /notifications, and the new website home, /insights and
// /pricing. Default ON since 2026-12-31 (Kieran "Push redesign"; "0" = off, no Vercel edit needed). Old URLs keep
// their pages either way.
export const REDESIGN = onByDefault(() => import.meta.env.VITE_FEATURE_REDESIGN);
// Persona run 7 (31 Dec 2026, REPLY-2026-12-31-persona-run7): redesign shell on phones (drawer, avatar, Sign out),
// shared GET layer (token, in-flight sharing, 429 retry state), Trends filters, star errors, tone held, app links kept
// in the new shell. Default ON ("0" = off).
export const RUN7_WEB = REDESIGN && onByDefault(() => import.meta.env.VITE_FEATURE_RUN7_WEB);
// Tone chips and mixes in the redesign: off until a validated tone model is switched on (tone-1 passed only two
// classes, not deployed). "1" shows them again. Only read while RUN7_WEB is on.
export const TONE_MODEL = on(() => import.meta.env.VITE_FEATURE_TONE_MODEL);
// Outward data contract (REPLY-2027-01-01-data-contract-fix; API twin DATA_CONTRACT_ENABLED): the pages keep only
// validated labels (urgency, social proof, reward; no tone, context or personalised), the Decoder and Grade drop their
// Personalised row, and no copy says how data is captured. Default ON; "0" = the run 8 pages.
export const DATA_CONTRACT = onByDefault(() => import.meta.env.VITE_FEATURE_DATA_CONTRACT);
// Tone held back (run 7 bug 5): the tone mixes and chips come from LLM free-text labels mapped by word lists, not a
// validated model, so they stay hidden while RUN7_WEB is on and TONE_MODEL is not, and always under the data contract
// (TONE_MODEL names no validated tone).
export const TONE_HELD = (RUN7_WEB && !TONE_MODEL) || DATA_CONTRACT;
// Tone per push (Kieran 2027-01-01, tone-3 live): the brand-profile pushes API sends "tone" (urgent, curious or
// informative, a trained model's reading that passed its held-out check) on push cards; they show it with the Inferred
// chip and Methodology gives each tone's accuracy. The tone mixes above stay held (TONE_HELD). Default ON; "0" = off.
export const TONE3 = onByDefault(() => import.meta.env.VITE_FEATURE_TONE3);
// Persona run 7 "strong yes" (Kieran 31 Dec: move the no's and maybe's to strong yes's): plain-words explainer and
// Start free on signed-out app pages, (i) tips, one website header, the push country filter, honest thin-brand and
// not-tracked pages, a11y. Default ON ("0" = the run 7 behaviour). Only read while RUN7_WEB is on.
export const STRONGYES_WEB = RUN7_WEB && onByDefault(() => import.meta.env.VITE_FEATURE_STRONGYES_WEB);
// Agency tools (Priya): client brand sets with a switcher, and an in-app white-label brief to print or save as PDF.
// Default ON; shown only to callers the API reports as Agency (GET /web/watchlist/me plan: "agency"). "0" hides them.
export const AGENCY_UI = STRONGYES_WEB && onByDefault(() => import.meta.env.VITE_FEATURE_AGENCY_UI);
// Web push as a channel, never an industry (REQUEST-2026-12-31-webpush-and-email-countries part 1, Kieran GO 22:58):
// App push / Web push / Email on the home preview, Dashboard, Notifications (browser frame for web push), Brands,
// Industries and Trends; "Web push: being added" where a block is too thin. Default ON; "0" = the strong-yes pages.
export const WEBPUSH_CHANNEL = STRONGYES_WEB && onByDefault(() => import.meta.env.VITE_FEATURE_WEBPUSH_CHANNEL);
// Run 7 gaps (Kieran 31 Dec: "fix the gaps and issues mentioned"): data card rows, /samples index, 44 px targets,
// pricing copy, brand names on agency chips, board rename, year-ago basis. Default ON; "0" = the strong-yes behaviour.
export const GAPS_WEB = STRONGYES_WEB && onByDefault(() => import.meta.env.VITE_FEATURE_GAPS_WEB);
// Data licence v1.2 (run 7 gaps, Dr Byrne): rankings line that matches the Rankings page, plus in-app white-label
// briefs. Its own switch so the legal text can be held alone: VITE_FEATURE_LICENCE_V12=0 keeps v1.1.
// Persona run 8 fixes (REPLY-2027-01-01-persona-run8): /sample pages show no tone or unvalidated trigger/context labels,
// no per-brand pushes-a-day figures or volume ranking, offer copy says it is read by a model, a verify-your-email line
// when a plan waits on email verification, and no "How sure" without figures on Your brands. Default ON; "0" = run 7 gaps.
export const RUN8_WEB = GAPS_WEB && onByDefault(() => import.meta.env.VITE_FEATURE_RUN8_WEB);
// Persona run 9 fixes (REPLY-2027-01-02-persona-run9, Kieran "Fix all!" 2 Jan 2027): web push feed and home preview
// keep to the picked industry, signed-in pages stop repeating failing plan calls, one Watchlist brand limit, no
// withheld-style wording, year-ago lines carry their caveat. Default ON; "0" = the run 8 pages.
export const RUN9_WEB = RUN8_WEB && onByDefault(() => import.meta.env.VITE_FEATURE_RUN9_WEB);
export const LICENCE_V12 = GAPS_WEB && onByDefault(() => import.meta.env.VITE_FEATURE_LICENCE_V12);   // Kieran OK 2 Jan 2027 ("Do 2": Agency B + licence v1.2). Default ON; "0" = v1.1
// Persona run 9 R9-5 + R9-7 (REPLY-2027-01-02-persona-run9; Kieran 2 Jan "Fix all!"): a followed brand thin in the
// 8 weeks shows its last-26-weeks figures (api BRAND_LONG_WINDOW_ENABLED: basis + how sure low), a truly thin one the
// thin-brand line with its latest push (never "too few"), and one "How sure" word per brand from the API. Default ON; "0" = run 8.
export const R9_RIVALS = RUN8_WEB && onByDefault(() => import.meta.env.VITE_FEATURE_R9_RIVALS);
// Persona run 9 R9-3 / R9-4 / R9-9 (Kieran 2 Jan 2027 "Fix all!"): one brand list for Watchlist (stars = Watch rivals =
// tracker picks, limit PLAN_LIMITS.watchlistBrands, the brands over it kept and named), the weekly brief says when the
// first one arrives (and shows the API's provisional first brief), and nothing promises alerts that are not sent (Watch
// alert settings hidden, /alerts lands on the brief, no "Alerts: coming soon"). Default ON; "0" = run 8 behaviour.
export const RUN9_BRIEF = RUN8_WEB && onByDefault(() => import.meta.env.VITE_FEATURE_RUN9_BRIEF);

// Copy check lives under /tracker, so it needs both.
export const TRACKER_COPY_CHECK = TRACKER && COPY_CHECK;

// The launched set (default on); tests check every other flag stays default off.
// 2026-12-28 (Kieran: "for anything switched off, switch it on"): the flags below passed a real-data outward check and are
// default ON ("0" = off). Still off: billing, tracker alerts / digest / market tracker, push pages and alerts, State of
// Push, partner kit, demo, PII_STORAGE_LIVE, Campaign Insights and the weekly brief (see each comment).
export const DEFAULT_ON = [
  "WATCHLIST", "METHODOLOGY", "EMAIL_INSIGHTS", "TRACKER", "TRACKER_EXPORT", "COPY_CHECK", "TRACKER_COPY_CHECK",
  "GLANCE", "DATA_CARD", "WATCHLIST_HIDE_SHORT_BASELINE", "EMAIL_SENDERS", "COVERAGE_CHECK", "CSV_EXPORT",
  "MESSAGE_EXPORT", "COMING_UP", "WATCHLIST_SALE7D",
  "CAMPAIGN_INSIGHTS", "DEMO", "PARTNER_KIT", "PUSH_PAGES", "TRACKER_DIGEST", "WEEKLY_BRIEF",
  "EMAIL_PUBLIC_CHART",
  "MARKET_PICKERS",
  "SEARCH_COVERAGE",
  "SAMPLE_BRAND_PAGE",
  "PRICING_CUSTOM_PLANS",
  "PRICING_BUY_CTAS",
  "SAMPLE_PAGES_V2",
  "MARKET_TEASERS",
  "MARKET_FALLBACK",
  "CUSTOM_DATA_KIT",
  "COVERAGE_SEARCH",
  "COHORT",
  "DATA_LICENCE",
  "LICENCE_V12",
  "ACADEMIC_PRICES",
  "SAMPLES_RUN3",
  "TRENDING",
  "MENTIONS",
  "MENTIONS_V3",
  "MENTIONS_R4",
  "BRAND_PREVIEW",
  "SIGNED_OUT_PREVIEWS",
  "ARCHIVE_VIEW",
  "BULK_COVERAGE",
  "ACADEMIC_FORM",
  "BRAND_API",
  "GUIDE",
  "API_PRICES",
  "EMAIL_ADDING",
  "RUN4_WEB",
  "EMAIL_LIVE",
  "RUN5_WEB",
  "TRENDING_WEEKS",
  "RUN6_WEB",
  "REDESIGN",
  "RUN7_WEB",
  "CHECKOUT",
  "STRONGYES_WEB",
  "AGENCY_UI",
  "WEBPUSH_CHANNEL",
  "GAPS_WEB",
  "RUN8_WEB",
  "DATA_CONTRACT",
  "TONE3",
  "RUN9_WEB",
  "R9_RIVALS",
  "RUN9_BRIEF",
];

export const FLAGS = {
  TRACKER,
  TRACKER_BILLING,
  TRACKER_ALERTS,
  MARKET_TRACKER,
  TRACKER_DIGEST,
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
  WATCHLIST_HIDE_SHORT_BASELINE,
  CAMPAIGN_INSIGHTS,
  EMAIL_SENDERS,
  EMAIL_INSIGHTS,
  COVERAGE_CHECK,
  CSV_EXPORT,
  MESSAGE_EXPORT,
  COMING_UP,
  WEEKLY_BRIEF,
  WATCHLIST_SALE7D,
  EMAIL_PUBLIC_CHART,
  MARKET_PICKERS,
  SEARCH_COVERAGE,
  SAMPLE_BRAND_PAGE,
  COOKIE_CONSENT,
  PRICING_CUSTOM_PLANS,
  PRICING_BUY_CTAS,
  SAMPLE_PAGES_V2,
  MARKET_TEASERS,
  MARKET_FALLBACK,
  CUSTOM_DATA_KIT,
  DATA_LICENCE,
  COVERAGE_SEARCH,
  COHORT,
  ACADEMIC_PRICES,
  SAMPLES_RUN3,
  BRAND_PREVIEW,
  SIGNED_OUT_PREVIEWS,
  ARCHIVE_VIEW,
  BULK_COVERAGE,
  ACADEMIC_FORM,
  BRAND_API,
  TRENDING,
  MENTIONS,
  MENTIONS_V3,
  MENTIONS_R4,
  GUIDE,
  API_PRICES,
  EMAIL_ADDING,
  RUN4_WEB,
  EMAIL_LIVE,
  RUN5_WEB,
  TRENDING_WEEKS,
  REDESIGN,
  RUN6_WEB,
  RUN7_WEB,
  TONE_MODEL,
  CHECKOUT,
  STRONGYES_WEB,
  AGENCY_UI,
  WEBPUSH_CHANNEL,
  GAPS_WEB,
  LICENCE_V12,
  RUN8_WEB,
  DATA_CONTRACT,
  TONE3,
  RUN9_WEB,
  R9_RIVALS,
  RUN9_BRIEF,
};
