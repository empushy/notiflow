// Site-wide constants. One place each, so a change is a one-line switch.

// The one contact address (DECISIONS 2026-12-08 item 5). If hello@ does not receive mail, switch it here only.
export const CONTACT_EMAIL = "hello@empushy.com";
export const CONTACT_MAILTO = `mailto:${CONTACT_EMAIL}`;

// Watchlist checkout (decisions 19 and 20: EUR 99 a month, up to five brands). The www site is unchanged, so the
// buy buttons go straight to the Stripe Payment Link (public URL). Paste Kieran's buy.stripe.com link here; while it
// is empty (or not a buy.stripe.com link) every buy button opens an email to us instead.
export const WATCHLIST_PAYMENT_LINK = "";
export const STRIPE_LINK_RE = /^https:\/\/buy\.stripe\.com\/[A-Za-z0-9_]+$/;
export const WATCHLIST_MAILTO = `${CONTACT_MAILTO}?subject=${encodeURIComponent("Start my Watchlist")}`;
export function watchlistBuyUrl(link = WATCHLIST_PAYMENT_LINK) {
  return STRIPE_LINK_RE.test(String(link || "")) ? link : WATCHLIST_MAILTO;
}
export const WATCHLIST_BUY_URL = watchlistBuyUrl();
// Every other buy/plan link in the app goes to the in-app pricing page (the www /tracker page does not exist);
// only /pricing's own button opens the Payment Link (WATCHLIST_BUY_URL). Old name kept for the existing callers.
export const TRACKER_BUY_URL = "/pricing";
export const WATCHLIST_TERMS_PATH = "/terms/watchlist";

export const SITE_URL = "https://notiflow.empushy.com";
export const DOCS_URL = "https://docs.notiflow.empushy.com";
export const BLOG_URL = "https://blog.empushy.com";

// Approved archive totals (KNOWN A3, DECISIONS "Archive figures"). Fixed values: never read these from the live
// counter (/web/total-stats) and never show a live count next to them. `categories` = app categories, not countries.
// No brand or app total (decision 47, 2026-12-14): the approved scale line is SCALE_LINE.
export const ARCHIVE = Object.freeze({
  pushes: 680147,
  categories: 47,
  label: "archive, Oct 2020 to Apr 2026",
  period: "Oct 2020 to Apr 2026",
  years: "2020–2026",
});

// Display strings for the archive totals ("680,147", "47").
export const ARCHIVE_TEXT = Object.freeze({
  pushes: ARCHIVE.pushes.toLocaleString("en-GB"),
  categories: String(ARCHIVE.categories),
});

// The approved scale line (decision 47): brands are described by category, never counted.
export const SCALE_LINE = "brands across 45+ categories";

// Default page meta (index.html carries the same values for crawlers that do not run JS).
export const DEFAULT_TITLE = "NotiFlow: push notification intelligence";
export const DEFAULT_DESCRIPTION =
  "See what your market pushes, every Monday: volume against a normal week, send hours, offers and themes, with a coverage label on every figure.";
// Placeholder social card (1200x630). Replace public/og/notiflow-og.png with the final design; keep the path.
export const OG_IMAGE = "/og/notiflow-og.png";
