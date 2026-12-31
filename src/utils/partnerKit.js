// Vendor partner kit (benchmark API docs + widget demo). Off unless VITE_FEATURE_PARTNER_KIT=1 at build time.
// The widget demo iframe needs the API's /partner/v1 routes (PARTNER_WIDGET_ENABLED on the API) and a public widget id.
import { API_URL as ENV_API_URL, PUBLIC_API_HOST, RUN6_WEB } from "../flags.js";

export { PARTNER_KIT as FEATURE_PARTNER_KIT } from "../flags.js";
export const API_URL = ENV_API_URL || PUBLIC_API_HOST;
export const WIDGET_ID = import.meta.env.VITE_PARTNER_WIDGET_ID || "demo";

// Same wording as the API's sandbox definitions (api app/services/bench_tiers.py METRIC_COPY). Keep in step.
export const METRICS = [
  {
    key: "cadence",
    // Run 6 item 13: one definition. Cells are an index; what you send is pushes per active day.
    unit: RUN6_WEB ? "index (100 = the median app across all markets)" : "pushes per app per day",
    definition: RUN6_WEB
      ? "Pushes per app per active day, worked out for each app first, then served as an index: 100 = the median app across all markets in the window. The market's median app and middle half of apps (p25-p75) are on that index."
      : "Pushes per app per active day, worked out for each app first; then the median app and the middle half of apps (p25-p75) in the market.",
    yours: RUN6_WEB
      ? "Your customer's pushes divided by the days it sent at least one push, over the same window (for example 1.4). Send that number as value: /compare answers value_index and the widget draws it on the same index."
      : "Your customer's pushes divided by the days it sent at least one push, over the same window.",
  },
  {
    key: "send_hour",
    unit: "hour of day (UTC)",
    definition: "Each app's median send hour in UTC; then the median app and the middle half of apps.",
    yours: "The median send hour of your customer's pushes, converted to UTC, as a decimal hour (19.5 = 19:30).",
  },
  {
    key: "length",
    unit: "characters",
    definition:
      "Each app's median push length in characters, title and message together; then the median app and the middle half of apps.",
    yours: "The median character count of title plus message across your customer's pushes.",
  },
  {
    key: "emoji_share",
    unit: "share of an app's pushes",
    definition: "Share of each app's pushes with at least one emoji; then the median app and the middle half of apps.",
    yours: "Pushes with an emoji divided by all pushes, as a share between 0 and 1.",
  },
  {
    key: "templated_share",
    unit: "share of an app's pushes",
    definition:
      "Share of each app's pushes that reuse one of its own templates; then the median app and the middle half of apps.",
    yours: "Pushes sent from a reusable template divided by all pushes, as a share between 0 and 1.",
  },
  {
    key: "quiet_share",
    unit: "share of an app's pushes",
    definition:
      "Share of each app's pushes landing between 23:00 and 06:59 UTC; then the median app and the middle half of apps.",
    yours: "Pushes landing 23:00-06:59 UTC divided by all pushes, as a share between 0 and 1.",
  },
  {
    key: "offer_depth",
    unit: "% off named",
    definition: "The % off named in the market's discount pushes, pooled across apps: median and middle half.",
    yours: "The median % off your customer names in its discount pushes (API only, not in the widget).",
  },
];

export const WINDOWS = [
  ["28d", "the last 28 complete days of live data (default)"],
  ["live", "live data since 17 Oct 2026"],
  ["2025-26", "archive, Jan 2025 - Apr 2026"],
  ["2020-24", "archive, Oct 2020 - Oct 2024"],
];

export const MARKETS = [
  ["retail", "Shopping & beauty"],
  ["games", "Games"],
  ["news", "News & weather"],
  ["streaming", "Entertainment & video"],
  ["lifestyle", "Lifestyle & health"],
  ["sports", "Sport"],
  ["finance", "Finance"],
  ["travel", "Travel & experiences"],
  ["books", "Books & comics"],
  ["all", "All markets"],
];

export function widgetSrc({ market = "retail", metric = "cadence", value = "", label = "Your app", theme = "light" } = {}) {
  const q = new URLSearchParams({ wid: WIDGET_ID, market, metric, value: String(value), label, theme });
  return `${API_URL}/partner/v1/widget?${q.toString()}`;
}
