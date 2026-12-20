// Channel is the dashboard's top-level switch (2026-12-20: web push and email are channels in their own right,
// as distinct as mobile push): Mobile push / Web push / Email, plus "All push" where it makes sense (push Explore's
// default, which is every push as before). Pure (node --test).
//   push Explore  ?channel=mobile|web (absent = all push); the API reads the same parameter (/web/explore/*)
//   Email         its own pages (/explore/email), so the switch links there and back
// Web push is the push market key WEB_MARKET, so Web push pins the market there and Mobile push leaves it out.
// A filter a channel cannot cut is shown disabled with one line of why (CHANNEL_WHY), never an empty view.

export const WEB_MARKET = "web";
export const CHANNELS = [
  { key: "all", label: "All push" },
  { key: "mobile", label: "Mobile push" },
  { key: "web", label: "Web push" },
  { key: "email", label: "Email" },
];
export const PUSH_CHANNELS = ["all", "mobile", "web"];
export const channelLabel = (k) => (CHANNELS.find((c) => c.key === k) || CHANNELS[0]).label;

// Why a control is off for a channel (tooltips on the disabled chips).
export const CHANNEL_WHY = {
  webMarket: "Web push covers every site together; it has no sector split yet.",
  pushCountry: "Push figures are not split by country or language yet. Email has both.",
};

export function readChannel(search = "", pathname = "") {
  if (String(pathname || "").startsWith("/explore/email")) return "email";
  const c = (new URLSearchParams(search || "").get("channel") || "").trim().toLowerCase();
  return PUSH_CHANNELS.includes(c) ? c : "all";
}

// The push markets a channel lists: Web push is one market; Mobile push is every market but that one.
export function channelMarkets(markets = [], channel = "all") {
  if (channel === "web") return markets.filter((m) => m.key === WEB_MARKET);
  if (channel === "mobile") return markets.filter((m) => m.key !== WEB_MARKET);
  return markets;
}

// The market a channel allows (Web push: always the web market; Mobile push: never it).
export function marketFor(channel, market) {
  if (channel === "web") return WEB_MARKET;
  if (channel === "mobile" && market === WEB_MARKET) return "all";
  return market || "all";
}

// Where the switch goes. Push channels keep the push filters that still apply (window, compare; the market unless the
// channel changes it); Email keeps the window. pathname: the current push tab (Overview, When, Tone, Rankings).
const PUSH_TABS = ["/explore", "/explore/when", "/explore/tone", "/explore/rankings"];
export function channelHref(channel, search = "", pathname = "/explore") {
  const q = new URLSearchParams(search || "");
  const window = q.get("window");
  if (channel === "email") {
    const out = new URLSearchParams();
    if (window) out.set("window", window);
    const s = out.toString();
    return `/explore/email${s ? `?${s}` : ""}`;
  }
  const out = new URLSearchParams();
  // an email country (?market=FR) is not a push market; push's old ?market=<sector key> still is
  const raw = q.get("sector") || (/^[A-Z]{2}$/.test(q.get("market") || "") ? "" : q.get("market")) || "all";
  const market = marketFor(channel, raw.toLowerCase());
  if (channel !== "all") out.set("channel", channel);
  if (market !== "all" && channel !== "web") out.set("sector", market);
  if (window) out.set("window", window);
  if (q.get("compare") === "off") out.set("compare", "off");
  const base = PUSH_TABS.includes(pathname) ? pathname : "/explore";
  const s = out.toString();
  return `${base}${s ? `?${s}` : ""}`;
}

// The one "not applied" line for the channel, from the API's filters block ("" when the view is the channel's own).
export function channelNote(block) {
  const row = (block?.not_applied || []).find((r) => r.filter === "channel");
  if (!row) return "";
  return `${row.reason.charAt(0).toUpperCase()}${row.reason.slice(1)}.`;
}
