// Every number shown on the public site comes from here: the archive counter (/web/total-stats) or,
// behind a feature flag, the live push snapshot (see src/utils/pushSnapshot.js).
//
// Archive = pushes NotiFlow recorded from Oct 2020 to Apr 2026 (archive CSV 2020-10-24..2024-10-08 plus
// MongoDB 2025-01-27..2026-04-24). Newest total_stats snapshot, 2026-05-01: 680,147 pushes, 1,170 brands,
// 47 app categories (total_markets is android_apps.genre.nunique(), not countries). Used as the fallback when the counter can't be reached.

export const ARCHIVE_PERIOD = "Oct 2020 to Apr 2026";
export const ARCHIVE_YEARS = "2020–2026";

export const ARCHIVE_FALLBACK = {
  total_notifications: 680147,
  total_brands: 1170,
  total_markets: 47,
};

export const STANDARD_LINE =
  "NotiFlow tracks the push notifications retail apps send to their opted-in customers.";

export const COUNTS_CAVEAT =
  "Counts are pushes observed by NotiFlow. Brands segment and personalise sends, so treat volumes as directional, not a brand's total output.";

// Round down so a label never overstates the counter: 680,147 -> "680k+", 1,170 -> "1,100+".
export function archiveLabels(stats) {
  const pushes = Number(stats?.total_notifications) || ARCHIVE_FALLBACK.total_notifications;
  const brands = Number(stats?.total_brands) || ARCHIVE_FALLBACK.total_brands;
  const markets = Number(stats?.total_markets) || ARCHIVE_FALLBACK.total_markets;
  return {
    pushes: pushes >= 10000 ? `${Math.floor(pushes / 10000) * 10}k+` : pushes.toLocaleString("en-GB"),
    brands: brands >= 100 ? `${(Math.floor(brands / 100) * 100).toLocaleString("en-GB")}+` : String(brands),
    markets: String(markets),
  };
}
