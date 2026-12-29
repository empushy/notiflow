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
export const CSV_TIERS = "Free: top-3 CSV. Watchlist: full CSV.";
// Pure data (node --test reads it; src/pricingTable.test.mjs). Pricing.jsx renders these strings, so the same
// no-sale-notice-promise guard as Pricing.jsx applies to this file (see the test).

export const PLAN_COLUMNS = [
  { key: "free", name: "Free account", price: "€0", per: "no card needed" },
  { key: "watchlist", name: "Watchlist", price: "€99", per: "a month", featured: true },
  { key: "agency", name: "Agency", price: "€249", per: "a month" },
];
// Prices approved by Kieran 2026-12-29: Agency EUR 249 a month, Custom from EUR 500 a month, report EUR 400 one-off.
export const CUSTOM_LINE = "from €500 a month: more brands, the data itself or paid API access.";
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
    "Full rankings with the full CSV, every tone and its weekly trend, compare up to 6 brands",
    "As Watchlist",
  ],
  [
    "Email",
    "Included: market send times, offers and subject lines",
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

// Each column as {..column, items: [[label, value], ...]} for the stacked phone layout (empty cells dropped).
export function planCards(columns = PLAN_COLUMNS, rows = PLAN_ROWS) {
  return columns.map((c, i) => ({ ...c, items: rows.filter((r) => r[i + 1]).map((r) => [r[0], r[i + 1]]) }));
}
