// Public sample brand pages (/sample/<market>, audit 2026-12-29 item C1): one fixed, dated snapshot per key market
// (src/data/samples/<market>.json, built by scripts/build_sample_brands.mjs from the public brand breakdown and push list).
// Shares, an index against the brand's own average day and an hour; never push counts, never a brand list.
// The same helpers run in the build script and again at render, so a quote is filtered and masked twice.
// Tested with `node --test src/utils/sampleBrand.test.mjs`.

import { RUN5_WEB, RUN6_WEB, RUN8_WEB, SAMPLE_PAGES_V2 } from "../flags.js";

// Persona re-run 2026-12-29 (SAMPLE_PAGES_V2): news, games, fitness, beauty and experiences samples join retail and
// short drama; each page also carries the email next to the pushes, a tone teaser and a link to the sample brief.
const BASE_MARKETS = [
  { key: "retail", label: "Retail" },
  { key: "short-drama", label: "Short drama" },
];
const MORE_MARKETS = [
  { key: "beauty", label: "Beauty" },
  { key: "news", label: "News" },
  { key: "games", label: "Games" },
  { key: "fitness", label: "Fitness" },
  // Run 5 (Claire): the tab carries the market's name.
  { key: "experiences", label: RUN5_WEB ? "Travel & experiences" : "Experiences" },
];
export const SAMPLE_MARKETS = SAMPLE_PAGES_V2 ? [...BASE_MARKETS, ...MORE_MARKETS] : BASE_MARKETS;
// Run 4 item 20 (RUN4_WEB): other names for a sample market open it instead of falling back to retail.
export const SAMPLE_ALIASES = {
  drama: "short-drama",
  "short_drama": "short-drama",
  shortdrama: "short-drama",
  entertainment: "short-drama",
  shopping: "retail",
  fashion: "retail",
  health: "fitness",
  lifestyle: "fitness",
  wellness: "fitness",
  travel: "experiences",
  events: "experiences",
  game: "games",
};
export function sampleAlias(market) {
  const k = String(market || "").trim().toLowerCase();
  return SAMPLE_ALIASES[k] || "";
}
export const SAMPLE_BRIEF_PATH = "/sample/brief";
export const SAMPLE_PATH = "/sample/retail";
export const SAMPLE_LINK_TEXT = "See a sample brand page";

// Pushes built from one person's own activity or account (what they watched, saved or left in a basket, their own
// coins or welcome) are never quoted (methodology: "Personalised pushes never shown").
const PERSONAL = [
  /\bfor you\b/i,
  /\bpicked for\b/i,
  /\brecommend/i,
  /\bbased on your\b/i,
  /\bbecause you\b/i,
  /\bcontinue watching\b/i,
  /\bwhere you left off\b/i,
  /\byou haven'?t finished\b/i,
  /\bunfinished\b/i,
  /\bkeep watching\b/i,
  /\byour (saved|wishlist|basket|cart|bag|favourites|favorites|order|check-in|coins?)\b/i,
  /\b(in|from) your (basket|cart|bag|wishlist)\b/i,
  /\byou (viewed|looked at|left)\b/i,
  /\bback in stock\b/i,
  /\bprice drop on\b/i,
  /\bcheck-in\b/i,
  /\byou'?re officially in\b/i,
  /\bwelcome to\b/i,
  // Signed-in audit 2026-12-29 row 1: order/delivery pushes, name slots and other people's posts are personal too.
  /<\s*name\s*>/i,
  /\byour (order|parcel|package|delivery|shipment|items?)\b/i,
  /\b(has|have|was|were|is|are) (been )?(shipped|dispatched|delivered)\b/i,
  /\bout for delivery\b/i,
  /\bshowed up\b/i,
  /\bright on time\b/i,
  /\(\s*\d+\s*pieces?\s*\)/i,
  /\bmy (sons?|daughters?|kids?|child|children|wife|husband|mum|mom|dad|partner)'?s?\b/i,
  // Persona re-run 2026-12-29: fitness pushes built from the person's own activity (progress, streaks, a quiet day).
  /\b\d+\s*\/\s*\d+\s*(days?|steps?|workouts?)\b/i,
  /\byour (steps|goals?|streak|progress|workout plan)\b/i,
  /\bchill day\b/i,
  // Persona run 3: product picks for one shopper (a truncated product name, "running low on inventory") and account
  // state (a gift or free coins waiting) are personal too.
  /\.{4}/,
  /\brunning low on inventory\b/i,
  /\byou have a gift to claim\b/i,
  /\byour free coins\b/i,
];

// Persona run 3: news quotes about crime, courts or a death are left out of the samples (they name private people).
const SENSITIVE = /\b(murder\w*|killer|jailed|convicted|sentenced?|killed|dies|died|death|court|assault(ed)?)\b/i;

// Local-edition quotes that name a city are left out of the samples: the samples speak for the market.
const PLACE = /\bdublin/i;

export function isPersonalised(text) {
  const t = String(text || "");
  return PERSONAL.some((re) => re.test(t));
}

// Voucher and promo codes become {CODE} (methodology: never the code itself). A code is the word after
// code/coupon/voucher written in capitals or digits ("Use code: BHMYSTERY", "USE CODE 15EXTRA").
const CODE_RE = /\b([Cc]ode|CODE|[Cc]oupon|COUPON|[Vv]oucher|VOUCHER)(\s*[:\-\u2013]?\s*)([A-Z0-9][A-Z0-9-]{1,}[A-Z0-9])\b/g;
export function maskCodes(text) {
  return String(text || "").replace(CODE_RE, (_, word, sep) => `${word}${sep}{CODE}`);
}

// Fine to quote: has text and is not personalised. Returns the masked text, or null.
export function quotable(text) {
  const t = String(text || "").replace(/\s+/g, " ").trim();
  if (!t || isPersonalised(t) || PLACE.test(t) || SENSITIVE.test(t)) return null;
  return RUN6_WEB ? tidyPunct(maskCodes(t)) : maskCodes(t);
}

// Records {text, at (ISO)} -> up to `perWeek` quotes per 7-day block ending on `to` (newest block first, newest
// quote first), deduplicated by text, filtered and masked. Spreads the quotes over the whole 4 weeks, and within a
// week picks evenly spaced pushes (not just the newest few, which are often one template).
export function pickPushes(records, { to, weeks = 4, perWeek = 2 } = {}) {
  const end = Date.parse(`${to}T23:59:59Z`);
  const seen = new Set();
  const clean = [];
  for (const r of [...(records || [])].sort((a, b) => Date.parse(b.at) - Date.parse(a.at))) {
    const text = quotable(r.text);
    if (!text) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    clean.push({ at: r.at, text });
  }
  const out = [];
  for (let w = 0; w < weeks; w += 1) {
    const hi = end - w * 7 * 86400000;
    const lo = hi - 7 * 86400000;
    const block = clean.filter((r) => Date.parse(r.at) <= hi && Date.parse(r.at) > lo);
    out.push(...spread(block, perWeek));
  }
  return out;
}

// n items at evenly spaced positions, first included, order kept: spread([a,b,c,d,e], 2) -> [a, c].
export function spread(list, n) {
  if (list.length <= n) return list;
  const step = list.length / n;
  return Array.from({ length: n }, (_, i) => list[Math.floor(i * step)]);
}

// Coverage label from the share of days with a push in the window.
export function coverageLabel(activeDayShare) {
  const s = Number(activeDayShare);
  if (!Number.isFinite(s)) return "Coverage: not graded";
  if (s >= 0.75) return "Coverage: good (pushes on most days of the 4 weeks)";
  if (s >= 0.5) return "Coverage: fair (pushes on at least half the days); read as directional";
  return "Coverage: thin (pushes on fewer than half the days); read as directional";
}

// Persona run 6 items 6, 8, 15 (RUN6_WEB): ONE rule for the first tile and the coverage line of every sample, from the
// same inputs as the coverage page: the timeline's days (a day with index null is a gap in the data, not a quiet day)
// and the brand's tracked-since month (GET /web/coverage/check). Before, the tile said "a push on each of the 28 days"
// (share of the days WITH data) while the label said "fair" and the chart shaded gap days (lookfantastic, The Irish
// Times). The thin rule is the coverage page's: a brand first tracked under PREVIEW_WEEKS weeks before the window's
// last day is a preview until month start + PREVIEW_WEEKS weeks (DramaBox: December 2026 -> 23 Feb 2027).
export const PREVIEW_WEEKS = 12;
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function monthStart(label) {
  const m = String(label || "").trim().match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (!m) return null;
  const i = MONTH_NAMES.findIndex((n) => n.toLowerCase() === m[1].toLowerCase());
  return i < 0 ? null : Date.UTC(Number(m[2]), i, 1);
}
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);

export function previewUntil(sinceLabel, to) {
  const st = monthStart(sinceLabel);
  const end = Date.parse(`${to}T00:00:00Z`);
  if (st == null || !Number.isFinite(end)) return null;
  const until = st + PREVIEW_WEEKS * 7 * 86400000;
  return until > end ? isoDay(until) : null;
}

const GRADE = ["thin", "fair", "good"];
const gradeOf = (s, good, fair) => (s >= good ? 2 : s >= fair ? 1 : 0);

// b: {days [{date, index|null}], active_day_share, since_label}; to: the window's last day (YYYY-MM-DD).
// -> {grade: good|fair|thin|preview|ungraded, label, tile: {value, label}, gaps, preview_until}
export function sampleCoverage(b, to) {
  const days = Array.isArray(b?.days) ? b.days : [];
  const withData = days.filter((d) => d && typeof d.index === "number");
  const gaps = days.length - withData.length;
  const active = withData.length ? withData.filter((d) => d.index > 0).length / withData.length : Number(b?.active_day_share);
  const n = days.length || 28;
  const until = previewUntil(b?.since_label, to);
  let tile;
  if (!Number.isFinite(active)) tile = { value: "–", label: "of days had a push" };
  else if (active >= 1 && !gaps) tile = { value: "Every day", label: `a push on each of the ${n} days` };
  else if (active >= 1) tile = { value: "Every day with data", label: "a push on each day we have data for; shaded days are gaps" };
  else tile = { value: `${Math.round(active * 100)}%`, label: gaps ? "of the days with data had a push; shaded days are gaps" : "of days had a push" };
  if (until)
    return {
      grade: "preview", gaps, preview_until: until, tile,
      label: `Coverage: preview. Tracked since ${b.since_label}, so its own figures are a preview until ${dateText(until)}; read as directional.`,
    };
  if (!Number.isFinite(active)) return { grade: "ungraded", gaps, preview_until: null, tile, label: "Coverage: not graded" };
  // the grade is the lower of: days with data in the window, and days with a push among them
  const g = Math.min(gradeOf(active, 0.75, 0.5), days.length ? gradeOf(withData.length / days.length, 0.95, 0.5) : 2);
  const why = gaps
    ? `${active >= 1 ? "a push on every day with data" : active >= 0.5 ? "pushes on at least half the days with data" : "pushes on fewer than half the days with data"}, with gaps in the data shaded on the timeline`
    : active >= 0.75 ? "pushes on most days of the 4 weeks" : active >= 0.5 ? "pushes on at least half the days" : "pushes on fewer than half the days";
  const label = `Coverage: ${GRADE[g]} (${why})${g < 2 ? "; read as directional" : ""}.`;
  return { grade: GRADE[g], gaps, preview_until: null, tile, label };
}

// Run 6 item 18 (RUN6_WEB): the archive stores title and body joined with ". ", so "Play a game!" + body reads
// "Play a game!. Time to...". No "." after terminal punctuation (same rule as utils/explore cleanJoin).
export function tidyPunct(s) {
  return String(s || "")
    .replace(/([!?…:](?:\s*[\p{Extended_Pictographic}\u{FE0F}\u{200D}])*)\.(?=\s|$)/gu, "$1")
    .replace(/([^.])\.\.(?=\s|$)/g, "$1.");
}

// Run 6 item 19: the tone heading counts the tones listed ("The leading tone", "The two leading tones", ...).
export function toneHeading(n) {
  const w = ["", "", "two", "three", "four", "five"][n] || String(n);
  return n <= 1 ? "The leading tone in the brand's pushes, to the nearest 5 points." : `The ${w} leading tones in the brand's pushes, to the nearest 5 points.`;
}

// Run 6 item 20: the busiest single hour can sit in a smaller day-part (18:00 busiest, evening smallest bar). Say so.
export function busiestHourNote(hour, dayparts) {
  const part = daypartOf(hour);
  const rows = [...(dayparts || [])].filter((d) => d && Number.isFinite(Number(d.share))).sort((x, y) => y.share - x.share);
  if (!part || !rows.length || rows[0].label === part) return "";
  const hh = `${String(hour).padStart(2, "0")}:00`;
  return `${hh} is the single busiest hour; across whole parts of the day, most emails land in the ${rows[0].label.replace(/ \(.*\)$/, "").toLowerCase()}.`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// "2026-12-27" -> "27 Dec 2026"
export function dateText(iso) {
  const [y, m, d] = String(iso || "").split("-").map(Number);
  if (!y || !m || !d) return "";
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export function windowText(to) {
  const d = dateText(to);
  return d ? `4 weeks to ${d}` : "4 weeks";
}

// "2026-12-27T18:05:00Z" -> "Sun 27 Dec, 18:05" in UTC (labelled UTC on the page, 2026-12-29; equal to Irish time from late October to late March; the
// snapshot window sits in winter, so no offset is applied).
export function quoteWhen(iso) {
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return "";
  const hh = String(t.getUTCHours()).padStart(2, "0");
  const mm = String(t.getUTCMinutes()).padStart(2, "0");
  return `${DAYS[t.getUTCDay()]} ${t.getUTCDate()} ${MONTHS[t.getUTCMonth()]}, ${hh}:${mm}`;
}

// Look up the market and brand to show. Unknown market -> null; unknown or missing brand -> the market's first brand.
export function pickSample(data, market, brandSlug) {
  const m = data && data.markets ? data.markets[market] : null;
  if (!m || !Array.isArray(m.brands) || !m.brands.length) return null;
  const brand = m.brands.find((b) => b.slug === brandSlug) || m.brands[0];
  return { market: m, brand };
}

// "The Irish Times" -> "The Irish Times'", "Etsy" -> "Etsy's" (persona item 12).
export function possessive(name) {
  const n = String(name || "").trim();
  return /s$/i.test(n) ? `${n}'` : `${n}'s`;
}

// Offer-mix labels (persona item 11): one name per idea, and each idea in one view only. The API's taxonomies
// overlap ("Promotional Campaign" next to "Promotion"; "Content Update" as both a context and a trigger).
export const LABEL_SYNONYMS = {
  "promotional campaign": "Promotion",
  promotions: "Promotion",
  "promo": "Promotion",
  "discounts": "Discount",
  "content updates": "Content Update",
  "new content": "Content Update",
};
// Where a label that two views share is kept (else: the first view, in TAB_ORDER, that has it).
export const LABEL_HOME = { "content update": "triggers", promotion: "triggers", discount: "types" };
export const TAB_ORDER = ["types", "context", "triggers"];

const labelKey = (l) => String(l || "").trim().toLowerCase();
export function canonicalLabel(label) {
  const k = labelKey(label);
  return LABEL_SYNONYMS[k] || String(label || "").trim();
}

// tabs [{key, label, at_least, items:[{label, share}]}] -> the same views with synonyms merged (the larger share
// kept: shares overlap, so they are never added), each label in one view, top `top` per view, empty views dropped.
export function cleanTabs(tabs, { top = 3 } = {}) {
  const list = (tabs || []).filter((t) => t && Array.isArray(t.items));
  const merged = list.map((t) => {
    const by = new Map();
    for (const i of t.items) {
      const label = canonicalLabel(i.label);
      const k = labelKey(label);
      const prev = by.get(k);
      if (!prev || i.share > prev.share) by.set(k, { label, share: i.share });
    }
    return { ...t, items: [...by.values()].sort((a, b) => b.share - a.share) };
  });
  const order = (k) => {
    const i = TAB_ORDER.indexOf(k);
    return i < 0 ? TAB_ORDER.length : i;
  };
  const home = new Map();
  for (const t of [...merged].sort((a, b) => order(a.key) - order(b.key))) {
    for (const i of t.items) {
      const k = labelKey(i.label);
      if (home.has(k)) continue;
      const pref = LABEL_HOME[k];
      home.set(k, pref && merged.some((x) => x.key === pref && x.items.some((y) => labelKey(y.label) === k)) ? pref : t.key);
    }
  }
  return merged
    .map((t) => ({ ...t, items: t.items.filter((i) => home.get(labelKey(i.label)) === t.key).slice(0, top) }))
    .filter((t) => t.items.length);
}

// Persona run 8 R8-2 (RUN8_WEB): the snapshot's label views (types, context, triggers) and tone come from the old
// label set, which no validated model stands behind; tone has no live model and Promotion, Time-based or Seasonal
// failed or never had validation. The sample shows none of them; the validated triggers (urgency, social proof,
// reward) are named as a Watchlist feature instead. run8 = false keeps the run 7 views.
export const SAMPLE_VALIDATED_TRIGGERS = ["Urgency", "Social proof", "Reward"];
export function sampleLabelViews(b, { run8 = RUN8_WEB, v2 = SAMPLE_PAGES_V2 } = {}) {
  if (run8) return { tabs: [], tone: [] };
  return { tabs: cleanTabs(b?.tabs || []), tone: v2 ? b?.tone || [] : [] };
}

// Tone teaser (Mei, persona D): the three leading tones, each share to the nearest 5 points ("35%"), like the
// Explore tone preview. Items under 5 points after rounding are dropped.
export function toneTeaser(items, { top = 3 } = {}) {
  return (items || [])
    .map((i) => ({ label: String(i.label || "").trim(), points: Math.round((Number(i.share) * 100) / 5) * 5 }))
    .filter((i) => i.label && i.points >= 5)
    .sort((a, b) => b.points - a.points)
    .slice(0, top);
}

// Persona run 3 item 17: the busiest day only when one day stands out. A brand that sends the same every active day
// (Woodoku, Step Counter: one index value) has no busiest day; the old reduce picked the first day (1 Dec).
// Stands out = the highest index is held by one day only and sits at least 25% above the median active day.
export function busiestDay(days) {
  const act = (days || []).filter((d) => d && Number(d.index) > 0);
  if (act.length < 2) return null;
  const sorted = [...act].sort((a, b) => b.index - a.index);
  if (sorted[0].index === sorted[1].index) return null;
  const idx = act.map((d) => d.index).sort((a, b) => a - b);
  const mid = idx.length % 2 ? idx[(idx.length - 1) / 2] : (idx[idx.length / 2 - 1] + idx[idx.length / 2]) / 2;
  return sorted[0].index >= mid * 1.25 ? { date: sorted[0].date, index: sorted[0].index } : null;
}

// The third tile when no day stands out: "Every day" (a push on every day of the window) or "Steady".
export function steadyTile(activeDayShare) {
  return Number(activeDayShare) >= 1
    ? { value: "Every day", label: "a push every day, no single day stands out" }
    : { value: "Steady", label: "no single day stands out" };
}

// Persona run 3 item 7: the email block names whose email it is (growth REPLY-2026-12-30-run3 1.8). The brand's own
// (GET /web/email/sample-brand, ready) -> "<brand> by email"; else its market's (email_market on the market file) ->
// "<market> by email"; else the all-market mix, headed "All markets by email" (never under a brand heading).
export function emailSource(brand, marketFile, meta) {
  if (brand?.email) return { kind: "brand", title: `${brand.name} by email`, data: brand.email };
  const m = marketFile?.email_market;
  if (m && (m.dayparts || []).length)
    return { kind: "market", title: `${marketFile.email_label || marketFile.market_label} by email`, sub: `${possessive(brand?.name)} market, while its own email builds.`, data: m };
  const all = meta?.email_market;
  if (all && (all.dayparts || []).length) return { kind: "all", title: "All markets by email", data: all };
  return null;
}

// "December 2026" -> the label when the brand's record starts within ~3 months of the snapshot's last day (a thin
// history); else "" (an older record that is quiet lately says nothing here: its coverage label already does).
export function recentSince(label, to) {
  const t = Date.parse(`1 ${label || ""}`);
  const end = Date.parse(`${to}T00:00:00Z`);
  return Number.isFinite(t) && Number.isFinite(end) && end - t <= 92 * 86400000 ? label : "";
}

// The email sector each sample market reads (the API's email sector keys).
export const EMAIL_SECTOR = { retail: "retail", beauty: "retail", "short-drama": "streaming", news: "news", games: "games", fitness: "health", experiences: "travel" };

const DAYPART_HOURS = [[0, "Night (0-6)"], [6, "Morning (6-12)"], [12, "Afternoon (12-18)"], [18, "Evening (18-24)"]];
// The day-part an hour falls in, as the email views name it.
export function daypartOf(hour) {
  const h = hour == null || hour === "" ? NaN : Number(hour);
  if (!Number.isFinite(h)) return "";
  let label = DAYPART_HOURS[0][1];
  for (const [lo, l] of DAYPART_HOURS) if (h >= lo) label = l;
  return label;
}

// Run 5 (EMAIL_LIVE; item 14 + api contract s2): email hours are each market's local time, never "UTC". The API's
// timezone_label wins ("Paris time"); a snapshot without one says "each sender's local time".
export function emailTzText(e) {
  const t = String(e?.timezone_label || "").trim();
  const lab = t || "each sender's local time";
  return `Times are ${lab}.`;
}

// Item 14: the sentence follows the bars. "Most" only for a real majority; a tie is named; otherwise "most often".
const partName = (l) => String(l || "").replace(/ \(.*\)$/, "").toLowerCase();
export function emailPeakPhrase(dayparts) {
  const rows = [...(dayparts || [])].filter((d) => d && Number.isFinite(Number(d.share))).sort((x, y) => y.share - x.share);
  if (!rows.length) return "";
  const [a, b] = rows;
  if (b && Math.abs(Number(a.share) - Number(b.share)) < 0.005) return `these emails split evenly between the ${partName(a.label)} and the ${partName(b.label)}`;
  if (Number(a.share) > 0.5) return `most of these emails land in the ${partName(a.label)}`;
  return `these emails land most often in the ${partName(a.label)}`;
}
