// Public sample brand pages (/sample/<market>, audit 2026-12-29 item C1): one fixed, dated snapshot per key market
// (src/data/samples/<market>.json, built by scripts/build_sample_brands.mjs from the public brand breakdown and push list).
// Shares, an index against the brand's own average day and an hour; never push counts, never a brand list.
// The same helpers run in the build script and again at render, so a quote is filtered and masked twice.
// Tested with `node --test src/utils/sampleBrand.test.mjs`.

import { SAMPLE_PAGES_V2 } from "../flags.js";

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
  { key: "experiences", label: "Experiences" },
];
export const SAMPLE_MARKETS = SAMPLE_PAGES_V2 ? [...BASE_MARKETS, ...MORE_MARKETS] : BASE_MARKETS;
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
];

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
  if (!t || isPersonalised(t) || PLACE.test(t)) return null;
  return maskCodes(t);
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

// "2026-12-27T18:05:00Z" -> "Sun 27 Dec, 18:05" (Irish time: equal to UTC from late October to late March; the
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

// Tone teaser (Mei, persona D): the three leading tones, each share to the nearest 5 points ("35%"), like the
// Explore tone preview. Items under 5 points after rounding are dropped.
export function toneTeaser(items, { top = 3 } = {}) {
  return (items || [])
    .map((i) => ({ label: String(i.label || "").trim(), points: Math.round((Number(i.share) * 100) / 5) * 5 }))
    .filter((i) => i.label && i.points >= 5)
    .sort((a, b) => b.points - a.points)
    .slice(0, top);
}

const DAYPART_HOURS = [[0, "Night (0-6)"], [6, "Morning (6-12)"], [12, "Afternoon (12-18)"], [18, "Evening (18-24)"]];
// The day-part an hour falls in, as the email views name it.
export function daypartOf(hour) {
  const h = hour == null || hour === "" ? NaN : Number(hour);
  if (!Number.isFinite(h)) return "";
  let label = DAYPART_HOURS[0][1];
  for (const [lo, l] of DAYPART_HOURS) if (h >= lo) label = l;
  return label;
}
