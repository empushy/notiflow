// Web push as a channel, never an industry (REQUEST-2026-12-31-webpush-and-email-countries part 1; WEBPUSH_CHANNEL).
// Pure helpers so `node --test` can import them. Outward channels are App push, Web push and Email; web push on a
// desktop or a phone is all "Web push" (never part of App push, no desktop split). Shares only, never counts.

export const CHANNELS = [
  { key: "mobile", label: "App push" },
  { key: "web", label: "Web push" },
  { key: "email", label: "Email" },
];
export const CHANNEL_NAME = { all: "All channels", mobile: "App push", web: "Web push", email: "Email" };
export const BEING_ADDED = "Web push: being added";
export const BEING_ASSIGNED = "Industry: being assigned";

// A channel key from a URL value (?channel=web); anything else is App push (the default view).
export function channelOf(v) {
  return v === "web" || v === "email" ? v : "mobile";
}

// The industry shown for a brand row: an app's industry from the list, a web push site's assigned industry, and
// "Industry: being assigned" when a site (or any brand) has none yet. Never "Web push" as an industry.
export function industryText(b, industries = [], hit = null) {
  if (!b) return "";
  if (b.market === "web") return BEING_ASSIGNED; // an old API answer: web was a market
  const fromList = industries.find((m) => m.key === b.market)?.label;
  if (fromList) return fromList;
  if (b.channel === "web") return b.industry_label || BEING_ASSIGNED;
  const h = hit?.market?.key === "web" ? null : hit?.market?.label;
  return h || (b.market ? b.market : "");
}

// The channels a brand row is on: "mobile" | "web" from the typeahead, plus coverage channels (mobile_push, web_push,
// email) when known.
export function brandChannels(b, hit = null) {
  const out = new Set();
  if (b?.channel === "web" || b?.market === "web") out.add("web");
  else if (b?.channel === "mobile") out.add("mobile");
  for (const c of hit?.channels || []) {
    const k = c?.channel === "mobile_push" ? "mobile" : c?.channel === "web_push" ? "web" : c?.channel === "email" ? "email" : null;
    if (k) out.add(k);
  }
  return CHANNELS.map((c) => c.key).filter((k) => out.has(k));
}

export function inChannel(b, channel, hit = null) {
  if (!channel || channel === "all") return true;
  return brandChannels(b, hit).includes(channel);
}

// One industry's push channels side by side (GET /web/webpush/industry/<key>): rows of {key, label, mobile, web}
// for the figures both channels carry; a channel that is being added gives null figures and its line.
const FIG_ROWS = [
  ["offer", "With an offer"],
  ["emoji", "With an emoji"],
  ["question", "Ask a question"],
  ["overnight", "Sent overnight"],
];
export function splitRows(body) {
  const by = Object.fromEntries((body?.channels || []).map((c) => [c.channel, c]));
  const live = (c) => c && c.state === "live" && c.figures;
  return {
    mobile: { live: !!live(by.mobile), line: by.mobile?.line || "" },
    web: { live: !!live(by.web), line: by.web?.line || BEING_ADDED },
    rows: FIG_ROWS.map(([key, label]) => ({
      key,
      label,
      mobile: live(by.mobile) ? by.mobile.figures[key] ?? null : null,
      web: live(by.web) ? by.web.figures[key] ?? null : null,
    })),
  };
}

// App push and web push latest lists merged newest first (no channel chosen on Notifications): each list keeps at
// most `per` rows so one channel never fills the page.
export function mergeLatest(app = [], web = [], per = 12) {
  const t = (n) => Date.parse(n?.sent_at || n?.posted || "") || 0;
  return [...app.slice(0, per).map((n) => ({ ...n, channel: n.channel || "mobile" })), ...web.slice(0, per)].sort((a, b) => t(b) - t(a));
}

// The site's address as a browser shows it ("tmz.com"), from a web push row.
export function siteOf(n) {
  const s = String(n?.site || n?.brand || "").trim().toLowerCase();
  return s.replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
}
