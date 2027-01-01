// Free vs Watchlist vs Custom on /pricing (UX audit 2026-12-29 C3 + C8). One table, kept here so copy can be swapped
// in one place. Every line follows what the app and API actually gate today, so the table never overpromises:
//   Free account   Explore Overview + When (open signed out); Tone, Rankings, Compare and Search with an account,
//                  rankings top 3, compare 2 brands, tone top families (components/explore/BrandSections + Sections);
//                  any brand's page (rhythm + top labels, pages/watch/Watch); star 3 brands (utils/starred limit 3);
//                  Explore > Email market views need "public"/"free" (utils/emailDash EMAIL_VIEWS).
//   Watchlist      five watched brands in full (changes, offers, send hours, full labels); rankings top 10 + CSV,
//                  compare up to 6, all tone families + weekly trend; no star limit; Email "Your brands" (need
//                  "paid"); weekly brief (/watch/brief). Sale notices are not live: "Coming soon" only (R4).
//   Custom         more than five brands, the data itself, paid API access: by email, no published price.
// CSV (audit 2026-12-29 row 20): free downloads a top-3 CSV of what it sees; Watchlist the full CSV (CSV_TIERS).
import { API_PRICES, BRAND_API, RUN5_WEB, RUN6_WEB, GAPS_WEB } from "../flags.js";

export const CSV_TIERS = "Free: top-3 CSV. Watchlist: full CSV.";
// Pure data (node --test reads it; src/pricingTable.test.mjs). Pricing.jsx renders these strings, so the same
// no-sale-notice-promise guard as Pricing.jsx applies to this file (see the test).

export const PLAN_COLUMNS = [
  { key: "free", name: "Free account", price: "€0", per: "no card needed" },
  { key: "watchlist", name: "Watchlist", price: "€99", per: "a month", featured: true },
  { key: "agency", name: "Agency", price: "€249", per: "a month" },
];
// Prices approved by Kieran 2026-12-29: Agency EUR 249 a month, Custom from EUR 500 a month, report EUR 400 one-off.
// Run 4 (API_PRICES, growth REPLY-2026-12-30-run4-growth A2, Kieran approved 30 Dec 2026): the Custom range.
export const CUSTOM_LINE = API_PRICES
  ? "from €500 a month, usually €500–€1,500, set by the number of brands and how often you refresh."
  : "from €500 a month: more brands, the data itself or paid API access.";
// The four API and data bands under the Custom data line, and the same bands on /partner/benchmark-api (A2, A4).
export const API_PRICE_BANDS = [
  ["Test key", "free for 14 days. Market endpoints and the sample brands."],
  ["Market API", "€500 a month. Every market, country and channel, full look-back, CSV feed."],
  ["Market API + 25 brands", "€1,500 a month. Look brands up by name; swap any brand after 30 days."],
  ["Data feed", "from €2,500 a month. Bulk weekly delivery and more brands."],
];
// Marco (persona run 5, RUN5_WEB): a stated reply time for test-key requests.
export const TEST_KEY_REPLY = "We reply within one working day.";
// Run 6 item 9: ONE key path everywhere (API docs, /guide, /pricing, /partner/benchmark-api). Every key is made at
// Settings > API keys; the benchmark endpoints are switched on for that same key by email (api app/services/bench_spec.py
// KEY_PATH says the same). Before: the docs said Settings > API keys, the guide "email us", pricing "ask for a test key".
export const API_KEY_PATH = "Make your key at Settings > API keys (free account), then email us from your work address: we switch on a free 14-day test on that key (market endpoints and the sample brands).";
export const API_KEY_STEPS = ["Make your key at Settings > API keys (free account).", "Email us from your work address with your account email.", "We switch on a free 14-day test on that same key: market endpoints and the sample brands."];
export const API_PRICE_LINE = "Test key: free for 14 days. Market API: €500 a month. Market API + 25 brands: €1,500 a month. Data feed: from €2,500 a month.";
export const REPORT_LINE =
  "€400 one-off: five brands, the last 12 weeks, as a PDF. Credited in full against your first two Watchlist months if you start within 30 days.";

// [row label, free, watchlist, custom]. "" = not included.
export const PLAN_ROWS = [
  ["Brands you follow", "Star up to 3 brands", "Up to five brands in full", "Five brands for each of up to five clients"],
  [
    "Brand pages",
    "Any brand's rhythm and top labels",
    "Changes, offers, send hours and a campaign timeline for your brands",
    "As Watchlist",
  ],
  [
    "Explore markets",
    "When brands push, the top 3 of each ranking (with a top-3 CSV), the main tones, compare 2 brands, search pushes",
    // Run 7 gaps (GAPS_WEB): "Full rankings" read as rankings by sending volume, which the licence forbids.
    GAPS_WEB
      ? "Rankings of the brands we track to the top 10, with the full CSV; every tone and its weekly trend; compare up to 6 brands"
      : "Full rankings with the full CSV, every tone and its weekly trend, compare up to 6 brands",
    "As Watchlist",
  ],
  [
    "Email",
    // Run 7 gaps (decision 50: email copy is never shown): patterns only, never the subject lines themselves.
    GAPS_WEB
      ? "Included: market send times, offers and subject-line patterns (length, emoji, questions)"
      : "Included: market send times, offers and subject lines",
    "Included, plus your brands' emails against their market",
    "Included",
  ],
  ["Weekly brief", "", "A weekly brief on your brands", "As Watchlist"],
  ["Sale notices", "", "Coming soon", "Coming soon"],
];

// The columns shown: Agency only when PRICING_CUSTOM_PLANS is on (default on since Kieran approved the prices,
// 2026-12-29; "0" hides it). Rows left with no cell in the shown columns are dropped.
export function shownPlans(showCustom = false, columns = PLAN_COLUMNS, rows = PLAN_ROWS) {
  const keep = columns.map((c, i) => (showCustom || c.key !== "agency" ? i : -1)).filter((i) => i >= 0);
  const cols = keep.map((i) => columns[i]);
  const rws = rows.map((r) => [r[0], ...keep.map((i) => r[i + 1])]).filter((r) => r.slice(1).some(Boolean));
  return { columns: cols, rows: rws };
}

// Persona re-run 2026-12-29 (item 2, PRICING_BUY_CTAS): one button per plan. Agency, the report and Custom open an
// email with the plan in the subject (growth REPLY-2026-12-29-persona-growth 1.1) until Kieran approves a Payment
// Link per plan. Watchlist keeps its own button (constants.js WATCHLIST_BUY_URL).
export const PLAN_MAIL = {
  agency: {
    label: "Email us about Agency",
    subject: "NotiFlow Agency, €249 a month",
    body: "Agency name:\nYour clients (up to five) and the five brands for each:\n\nWe check we cover them and send you a payment link.",
  },
  report: {
    label: "Order the €400 report",
    subject: "NotiFlow competitor report, €400",
    body: "Your five brands:\nMarket and countries:\nDate you need it by:\n\nWe confirm coverage within one working day and send a payment link.",
  },
  custom: {
    label: "Email us about Custom",
    subject: "NotiFlow Custom, from €500 a month",
    body: "What you need (more brands, the data, or API access):\n\nWe reply within one working day.",
  },
};

// suffix (run 3 item 16): added to the subject, e.g. ": Homescapes (archive)".
export function planMailto(key, email, suffix = "") {
  const m = PLAN_MAIL[key];
  if (!m) return "";
  return `mailto:${email}?subject=${encodeURIComponent(m.subject + (suffix || ""))}&body=${encodeURIComponent(m.body)}`;
}

// Under the Agency column (growth 1.2). The app has no per-client workspace switcher today, so the note says we set
// a Watchlist login up for each client (growth's own fallback wording). The white-label PDF line commits Kieran to
// one PDF per client per month on request: Kieran approves it with the push order.
export const AGENCY_NOTES = [
  {
    q: "How do client workspaces work?",
    a: "We set up a Watchlist login for each client, up to five, each following five brands, with its own brand pages, weekly brief and CSV export. You see them all from one email. Tell us your clients and their brands when you start; to swap a client, email us.",
  },
  {
    q: "White-label and export",
    a: "Every chart exports as CSV. Each month you can have a PDF brief per client with your logo and no NotiFlow branding; we make it for you on request. Coverage labels stay on every figure, so your clients see how far to trust each one.",
    // Persona run 3 (Priya, SAMPLES_RUN3): the anonymised sample (growth REPLY-2026-12-30-run3 1.6).
    link: { href: "/samples/notiflow-sample-brief.pdf", text: "See a sample white-label brief (PDF)", note: "Anonymised: rivals shown as Rival A to E. Yours carries your logo and your client's rivals." },
  },
];
// The anonymised white-label brief (public/samples, built by scripts/build_white_label_pdf.mjs).
export const WHITE_LABEL_PDF = "/samples/notiflow-sample-brief.pdf";

// Under Custom (growth 1.3, CUSTOM_DATA_KIT): what the API and data deal is, the docs and the sample aggregates CSV
// (public/samples/notiflow-sample-aggregates.csv, built by scripts/build_sample_csv.mjs: indices and shares only).
// Run 3 item 9 (growth REPLY-2026-12-30-run3-growth 1.2): one scope sentence, shared with the API page
// (pages/partner/BenchmarkDocs.jsx). Kieran decision A (2026-12-29, flag BRAND_API): paid keys add brand-level
// figures, looked up by name (GET /bench/v1/brands/<name>), up to 25 brands per key, a brand swappable after 30 days,
// indices and shares only; test keys read the sample brands. Off: the market-level-only wording of run 3.
export const API_SCOPE_LINES = {
  brand: "Market figures by market, country and channel, plus brand figures on paid keys: look a brand up by name, up to 25 brands per key, each swappable after 30 days. Indices and shares only.",
  market: "Market-level figures only: by market, country and channel. Brand detail stays in the app and in reports.",
};
export const CUSTOM_DATA_LINES = {
  brand: "Market and brand figures as JSON through the API or as a CSV feed: markets by country and channel, brands by name, up to 25 per key. Indices and shares only. Test against the sample dataset first.",
  market: "Market-level figures by market, country and channel, as JSON through the API or as a CSV feed. Brand detail stays in the app and in reports. Test against the sample dataset first.",
};
// Marco (run 3): how to try the API before buying. No price and no free-key promise until Kieran approves growth 2.3.
export const SANDBOX_LINES = API_PRICES
  ? {
      // run 4 A3 (approved)
      brand: "Want to try the API first? A free test key reads the market endpoints and the sample brands for 14 days.",
      market: "Want to try the API first? A free test key reads the market endpoints for 14 days.",
    }
  : {
      brand: "Want to try the API first? A test key reads the market endpoints and the sample brands.",
      market: "Want to try the API first? Ask for a test key on the market endpoints.",
    };
const SCOPE = BRAND_API ? "brand" : "market";
export const API_SCOPE_LINE = API_SCOPE_LINES[SCOPE];
export const CUSTOM_DATA_LINE = CUSTOM_DATA_LINES[SCOPE];
export const SANDBOX_LINE = SANDBOX_LINES[SCOPE];
export const SAMPLE_CSV_PATH = "/samples/notiflow-sample-aggregates.csv";
// Run 4 item 17 (RUN4_WEB): the long-history weekly market index, public on the API (GET /web/explore/history.csv,
// api c9362b8): October 2020 to now, archive and live eras labelled, gaps marked, indices only.
export const HISTORY_CSV_URL = "https://api.notiflow.empushy.com/web/explore/history.csv?market=all";
// Persona run 4 item 17: the long-history market CSV (2020 on, archive / panel_2025 / live eras, indices only)
// and the README that documents both files.
export const HISTORY_CSV_PATH = "/samples/notiflow-market-history.csv";
// The sample dataset's README (columns, units, licence and citation), public/samples/README.txt.
export const SAMPLE_README_PATH = "/samples/README.txt";

// Academic plans (Kieran 2026-12-29 21:23 "Approved"; ACADEMIC_PRICES). Conditions: data licence section 9.
// Run 4 (Dr Byrne, RUN4_WEB; growth REPLY-2026-12-30-run4-growth B2, source: the teaching offer Kieran approved 3 Dec).
// The Teaching price line is unchanged until Kieran settles free-through-2026/27 vs EUR 390.
export const TEACHING_INTRO = "For digital and CRM marketing modules. Real push notifications, turned into material you can teach from.";
export const TEACHING_CONTENTS = [
  ["Cases.", "Ready-to-teach cases on real retail seasons, starting with \"Black Friday on the lock screen\". Real example pushes, charts on timing, offers and copy, and a confidence interval on every headline. Some headlines fail the test, which is the point. New cases as we release them."],
  ["A class dataset each term.", "Daily market-level shares, indices and medians. No brands, no message text, no personal data. Opens in Excel, R or Python."],
  // Run 5 item 20 (RUN5_WEB): the real coverage, from the Methodology eras (archive benchmark Jan 2025 to Apr 2026, a
  // marked gap, live since mid-October 2026; the early archive has no usable clock times).
  // Run 6 item 23 (Dr Byrne): the withheld weeks 26 Jan to 8 Feb 2026 are named in the coverage statement.
  ["A dataset cut for your module.", RUN6_WEB
    ? "One market of your choice (a country cut where the data allows): daily figures for January 2025 to April 2026 and from mid-October 2026 on, with the gap between them marked. The weeks of 26 Jan to 8 Feb 2026 are withheld, and short gaps in September to October 2025 are marked. The early archive (October 2020 to October 2024, no clock times) on request."
    : RUN5_WEB
    ? "One market of your choice (a country cut where the data allows): daily figures for January 2025 to April 2026 and from mid-October 2026 on, with the gap between them marked. The early archive (October 2020 to October 2024, no clock times) on request."
    : "One market and country of your choice, daily figures, 2023 to now."],
  ["Teaching notes.", "A 60-minute session plan, learning outcomes, model answers and an optional dataset exercise, kept up to date."],
  ["Dissertation data.", "Aggregate datasets for your MSc students, on request."],
  ["A guest session.", "45 minutes online with your class, once a year."],
];
export const TEACHING_FREE_LINE = "The first case and its dataset are free for any class.";

export const ACADEMIC_PLANS = [
  { name: "Thesis (Masters or PhD)", price: "Free", per: "for 6 months, renewable once", line: "On a university email." },
  { name: "Research Watchlist", price: "€490", per: "a year", line: "One named non-commercial project, full CSV exports." },
  { name: "Research data cut", price: "€250", per: "per paper", line: API_PRICES
      ? "A frozen cut of the figures for one paper, with its own DOI. Aggregated cuts can be made public with your paper, under embargo until it is out."
      : "A frozen cut of the figures for one paper, kept for replication." },
  { name: "Teaching", price: "€390", per: "per module-year", line: GAPS_WEB ? "Or €1,200 per department a year." : "Or €1,200 per department." },
];
export const ACADEMIC_TERMS_PATH = "/terms/data#section-9";
export const API_DOCS_PATH = "/partner/benchmark-api";

// Each column as {..column, items: [[label, value], ...]} for the stacked phone layout (empty cells dropped).
export function planCards(columns = PLAN_COLUMNS, rows = PLAN_ROWS) {
  return columns.map((c, i) => ({ ...c, items: rows.filter((r) => r[i + 1]).map((r) => [r[0], r[i + 1]]) }));
}
