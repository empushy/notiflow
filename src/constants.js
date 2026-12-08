// Site-wide constants. One place each, so a change is a one-line switch.

// The one contact address (DECISIONS 2026-12-08 item 5). If hello@ does not receive mail, switch it here only.
export const CONTACT_EMAIL = "hello@empushy.com";
export const CONTACT_MAILTO = `mailto:${CONTACT_EMAIL}`;

// The single checkout for the EUR 99 per-market tracker (www Payment Link flow). Used while in-app billing
// (flags.TRACKER_BILLING) is off.
export const TRACKER_BUY_URL = "https://www.empushy.com/tracker";

export const SITE_URL = "https://notiflow.empushy.com";
export const DOCS_URL = "https://docs.notiflow.empushy.com";
export const BLOG_URL = "https://blog.empushy.com";

// Approved archive totals (KNOWN A3, DECISIONS "Archive figures"). Fixed values: never read these from the live
// counter (/web/total-stats) and never show a live count next to them. `categories` = app categories, not countries.
export const ARCHIVE = Object.freeze({
  pushes: 680147,
  brands: 1170,
  categories: 47,
  label: "archive, Oct 2020 to Apr 2026",
  period: "Oct 2020 to Apr 2026",
  years: "2020–2026",
});

// Display strings for the archive totals ("680,147", "1,170", "47").
export const ARCHIVE_TEXT = Object.freeze({
  pushes: ARCHIVE.pushes.toLocaleString("en-GB"),
  brands: ARCHIVE.brands.toLocaleString("en-GB"),
  categories: String(ARCHIVE.categories),
});

// Default page meta (index.html carries the same values for crawlers that do not run JS).
export const DEFAULT_TITLE = "NotiFlow: push notification intelligence";
export const DEFAULT_DESCRIPTION =
  "See what your market pushes, every Monday: volume against a normal week, send hours, offers and themes, with a coverage label on every figure. Market tracker €99 a month.";
// Placeholder social card (1200x630). Replace public/og/notiflow-og.png with the final design; keep the path.
export const OG_IMAGE = "/og/notiflow-og.png";
