// Site-wide constants. One place each, so a change is a one-line switch.

// The one contact address (DECISIONS 2026-12-08 item 5). If hello@ does not receive mail, switch it here only.
export const CONTACT_EMAIL = "hello@empushy.com";
export const CONTACT_MAILTO = `mailto:${CONTACT_EMAIL}`;

// Watchlist checkout (decisions 19 and 20: EUR 99 a month, up to five brands). The www site is unchanged, so the
// buy buttons go straight to the Stripe Payment Link (public URL). Paste Kieran's buy.stripe.com link here; while it
// is empty (or not a buy.stripe.com link) every buy button opens an email to us instead.
export const WATCHLIST_PAYMENT_LINK = "https://buy.stripe.com/aFa14n3pu1749ai15Pc7u03";  // Kieran 2027-01-02
export const STRIPE_LINK_RE = /^https:\/\/buy\.stripe\.com\/[A-Za-z0-9_]+$/;
// Growth copy (audit 2026-12-29 R5): ask for the brands up front so coverage is checked before the payment link.
export const WATCHLIST_MAILTO_BODY = "The brands I want to follow (up to five):\n1.\n2.\n3.\n4.\n5.\n\nCompany:";
export const WATCHLIST_MAILTO = `${CONTACT_MAILTO}?subject=${encodeURIComponent("Start Watchlist")}&body=${encodeURIComponent(WATCHLIST_MAILTO_BODY)}`;
export function watchlistBuyUrl(link = WATCHLIST_PAYMENT_LINK) {
  return STRIPE_LINK_RE.test(String(link || "")) ? link : WATCHLIST_MAILTO;
}
export const WATCHLIST_BUY_URL = watchlistBuyUrl();
// Every other buy/plan link in the app goes to the in-app pricing page (the www /tracker page does not exist);
// only /pricing's own button opens the Payment Link (WATCHLIST_BUY_URL). Old name kept for the existing callers.
export const TRACKER_BUY_URL = "/pricing";
export const WATCHLIST_TERMS_PATH = "/terms/watchlist";

// One set of plan limits for every surface (audit 2026-12-29 signed-in row 6). The API enforces the same numbers:
// routes/web.py FREE_STAR_LIMIT (3), services/explore.py COMPARE_FREE / COMPARE_PAID (2 / 6), services/watchlist.py
// MAX_BRANDS (5). Copy reads these, never a literal.
export const PLAN_LIMITS = Object.freeze({ freeStars: 3, freeCompare: 2, watchlistBrands: 5, watchlistCompare: 6 });
const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
export const numberWord = (n) => NUMBER_WORDS[n] ?? String(n);
// Published legal pages (UX round 2, 2026-12-19). /terms lists them; /privacy opens the privacy policy.
export const TERMS_PATH = "/terms";
export const PRIVACY_PATH = "/privacy";
export const PRIVACY_POLICY_URL = "https://www.empushy.com/privacy-policy";
export const COOKIE_POLICY_URL = "https://www.empushy.com/cookie-policy";

export const SITE_URL = "https://notiflow.empushy.com";
export const DOCS_URL = "https://docs.notiflow.empushy.com";
export const BLOG_URL = "https://blog.empushy.com";

// The archive (KNOWN A3, DECISIONS "Archive figures"). Never read totals from the live counter (/web/total-stats)
// and never show a live or exact count. Decision 47 (2026-12-14): no brand or app total, and the archive totals are
// shown only as rounded floors (ARCHIVE_TEXT). `categories` = app categories, not countries.
export const ARCHIVE = Object.freeze({
  label: "archive, Oct 2020 to Apr 2026",
  period: "Oct 2020 to Apr 2026",
  years: "2020–2026",
});

// The one source of the archive totals as shown: rounded floors, never exact (decision 47, 2026-12-14).
export const ARCHIVE_TEXT = Object.freeze({
  pushes: "650k+",
  categories: "45+",
});

// The approved scale lines (decision 47): brands are described by category, never counted.
export const SCALE_LINE = `brands across ${ARCHIVE_TEXT.categories} categories`;
// Audit 2026-12-29 R1 (decision 47): the outward size line carries no number at all.
export const ARCHIVE_SCALE_LINE = "Real pushes from real brands, since 2020";
// Home already says "since 2020" in its eyebrow, so it uses this one.
export const HOME_SCALE_LINE = "Real pushes from real brands, not mock-ups";

// Default page meta (index.html carries the same values for crawlers that do not run JS).
export const DEFAULT_TITLE = "NotiFlow: push and email intelligence";
export const DEFAULT_DESCRIPTION =
  "See what your market sends by push and email, every Monday: volume against a normal week, send hours, offers and themes, with a coverage label on every figure.";
// Placeholder social card (1200x630). Replace public/og/notiflow-og.png with the final design; keep the path.
export const OG_IMAGE = "/og/notiflow-og.png";
