// Explore > Email for customers (flag VITE_FEATURE_EMAIL_INSIGHTS, default off; the API's EMAIL_INSIGHTS_ENABLED
// decides whether there is data). One page per view, each saying one thing:
//   /explore/email            the summary: one sentence per view, each linking to its detail page
//   /explore/email/when       send times (weekday x hour, day parts) and cadence bands
//   /explore/email/offers     stated % off, depth bands, "up to" framing (urgency once cleared)
//   /explore/email/subjects   subject length bands and subject features
//   /explore/email/welcome    the first week after sign-up (once cleared)
//   /explore/email/tools      email tools seen on brand websites: vendor families, consent tools
//   /explore/email/brands     your own and followed brands against the market's bands (Watchlist)
//   /explore/email/labels     the labelled views (mail type, tone, persuasion, offers, ...): allowlist until launched
// API: GET /web/email/{overview,mix,subjects,welcome,esp,brand,labels}?sector=&market=&language=&window=&brand= (the
// shared push + email filters, utils/channelFilters.js)
// Shares and bands only: the API sends no counts and this file never derives one. No e-mail text is shown.
// Pure helpers (node --test).
import { RUN4_WEB } from "../flags.js";
import { MARKET_NAMES } from "./emailSenders.js";
import { COUNTRY_NAMES, SHARED_WINDOWS, apiQuery, isDefaultShared, readShared, writeShared } from "./channelFilters.js";
import { roundShares, windowText } from "./metricHeadline.js";
import { getCache } from "./getCache.js";

export const EMAIL_WINDOWS = SHARED_WINDOWS;
export const DEFAULT_WINDOW = "8w";
export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAY_NAMES = { Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday", Sat: "Saturday", Sun: "Sunday" };

// slug -> API view, page title, account need ("free" = signed in, "paid" = Watchlist)
export const EMAIL_VIEWS = [
  { slug: "when", api: "overview", title: "When brands send", need: "public", intro: "The share of a typical brand's emails by time of day and weekday. Pick a send time that matches or avoids the crowd." },
  { slug: "offers", api: "mix", title: "What they offer", need: "free", intro: "How often emails carry a % off, and how deep it goes. See whether your discount stands out." },
  { slug: "subjects", api: "subjects", title: "Subject lines", need: "free", intro: "What a typical subject line looks like here: length, emoji, questions and preheaders." },
  { slug: "welcome", api: "welcome", title: "The first week", need: "free", intro: "What brands send in the first days after a sign-up. Benchmark your welcome series." },
  { slug: "tools", api: "esp", title: "Email tools", need: "free", intro: "Which email platforms brands here send with, as shares." },
  { slug: "brands", api: "brand", title: "Your brands", need: "paid", intro: "The email side of your Watchlist brands: send times, offers and subject lines." },
  { slug: "labels", api: "labels", title: "What they send", need: "labels", intro: "Email themes by week, such as Christmas. See when a theme starts in the inbox." },
];
export const viewBySlug = (slug) => EMAIL_VIEWS.find((v) => v.slug === slug) || null;

// "Your brands come with Watchlist", "The first week comes with Watchlist": the verb agrees with the view names (persona
// re-run 2026-12-29, items 3 and 12). Plural when there are several, or the one name ends in a plural ("Your brands").
export function comeWith(titles = []) {
  const list = titles.filter(Boolean);
  if (list.length !== 1) return "come";
  const last = String(list[0]).trim().split(/\s+/).pop().toLowerCase();
  return /[^s]s$/.test(last) ? "come" : "comes";
}

export const marketName = (m) => (m === "all" ? "All markets" : MARKET_NAMES[m] || COUNTRY_NAMES[m] || m);
export const share = (x) => (x == null ? "–" : `${Math.round(x * 100)}%`);
export const dayName = (d) => DAY_NAMES[d] || d || "–";
export const hourText = (h) => (h == null ? "–" : `${String(h).padStart(2, "0")}:00`);
const lower = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);

// ?sector=&market=FR&language=&window=4w&brand= -> the shared filters; unknown values fall back to the defaults.
export function readEmailFilters(search, markets = ["all"]) {
  return readShared(search, { markets });
}

export const writeEmailFilters = (f) => writeShared(f);

// The signed-out teaser: every filter at its default.
export const isOpenView = (f) => isDefaultShared(f);

// Heat-map colour bin 0..4 for a cell, relative to the busiest cell (one hue, light -> dark).
export function heatBin(value, max) {
  if (!value || !max) return 0;
  const r = value / max;
  return r >= 0.8 ? 4 : r >= 0.55 ? 3 : r >= 0.3 ? 2 : 1;
}

// "31 to 50" -> "31 to 50 characters" (the API names the unit on the first band only).
export function withUnit(band = "") {
  return /^\s*(?:up to\s+|over\s+)?\d+(?:\s*(?:to|-|\u2013)\s*\d+)?\+?\s*$/i.test(band) ? `${band.trim()} characters` : band;
}

export function topShare(rows = []) {
  return rows.reduce((best, r) => (r && r.share != null && (!best || r.share > best.share) ? r : best), null);
}

// One sentence per view: the single message its summary card and detail page lead with. Null when not ready.
export function message(view, d) {
  if (!d || !d.ready) return null;
  switch (view) {
    case "when": {
      const p = d.peak || {};
      if (d.teaser) {
        const bits = [p.weekday && `on ${dayName(p.weekday)}`, p.daypart && `in the ${lower(p.daypart.replace(/ \(.*\)/, ""))}`].filter(Boolean);
        if (bits.length) return `Brand newsletters land most ${bits.join(" and ")}.`;
        return d.cadence?.typical ? `A typical brand sends ${lower(d.cadence.typical)}.` : null;
      }
      // The busiest day, not "most" newsletters (the peak day is often under a fifth of the week).
      if (p.weekday) return `Brand newsletters land most often on ${dayName(p.weekday)}, around ${hourText(p.hour)}.`;
      return d.cadence?.typical ? `A typical brand sends ${lower(d.cadence.typical)}.` : null;
    }
    case "offers": {
      const deep = topShare(d.depth);
      if (deep) return `${share(d.percent_share)} of a typical brand's emails state a % off, most often ${lower(deep.label)}.`;
      return `${share(d.percent_share)} of a typical brand's emails state a % off.`;
    }
    case "subjects": {
      const f = Object.fromEntries((d.features || []).map((x) => [x.key, x.share]));
      return `Most subject lines run ${withUnit(lower(d.typical_length))}; ${share(f.emoji)} carry an emoji.`;
    }
    case "welcome":
      return d.typical_delay ? `The first email usually arrives ${welcomeWhen(d.typical_delay)}.` : null;
    case "labels": {
      const types = (d.sections || []).find((s) => s.key === "types")?.labels?.[0];
      // "Most common" needs the kinds to compete: with one kind shown (the others still being checked) it was false
      // ("Sign-up confirmation is the most common kind", at 0%). Then the page leads with its generic line.
      const shown = (types?.values || []).filter((v) => v && v.share > 0);
      const top = shown.length >= 2 ? topShare(shown) : null;
      return top ? `${top.label} is the most common kind of email a typical brand sends.` : null;
    }
    case "tools": {
      const fam = topShare(d.families);
      return fam
        ? `${fam.label} tools are the most common we see on brand websites.`
        : `We see an email tool on ${share(d.detected_share)} of brand websites.`;
    }
    default:
      return null;
  }
}

function welcomeWhen(band) {
  const b = lower(band);
  if (b.startsWith("under")) return `within ${b.replace("under ", "")}`;
  if (b.startsWith("over")) return `after ${b.replace("over ", "")}`;
  return `within ${b}`;
}

// Watchlist rows: where the brand sits against the market band, in words.
export const POSITION_TEXT = { below: "Below the market", within: "In line with the market", above: "Above the market" };

// Run 3 item 11: answers are shared for a few minutes (utils/getCache: one request in flight per URL and token), so the
// page's overview probe, the "When brands send" card and a return visit do not each wait on the API again. Only the
// browser's own fetch is cached (tests pass their own fetchImpl).
const EMAIL_TTL_MS = 5 * 60 * 1000;
export function fetchEmailView(apiUrl, api, filters = {}, { token, fetchImpl = globalThis.fetch } = {}) {
  const q = apiQuery(filters);
  const url = `${apiUrl}/web/email/${api}${q ? `?${q}` : ""}`;
  const load = () => loadEmailView(url, api, token, fetchImpl);
  if (!(fetchImpl === globalThis.fetch && fetchImpl)) return load();
  // Run 4 item 10 (RUN4_WEB): a signed-out answer is also kept in the browser (localStorage) for up to 12 hours, so a
  // return visit draws "When brands send" at once and refreshes it quietly once it is over 5 minutes old.
  if (RUN4_WEB && !token) {
    const kept = readKept(url);
    if (kept) {
      if (Date.now() - kept.at > EMAIL_TTL_MS) getCache.cached(`email ${url} `, EMAIL_TTL_MS, load).then((b) => keep(url, b), () => {});
      return Promise.resolve(kept.body);
    }
    return getCache.cached(`email ${url} `, EMAIL_TTL_MS, load).then((b) => {
      keep(url, b);
      return b;
    });
  }
  return getCache.cached(`email ${url} ${token || ""}`, EMAIL_TTL_MS, load);
}

const KEEP_MS = 12 * 60 * 60 * 1000;
const KEEP_PREFIX = "nf-email:";
export function readKept(url, now = Date.now(), store = globalThis.localStorage) {
  try {
    const v = JSON.parse(store?.getItem(KEEP_PREFIX + url) || "null");
    return v && v.body && now - v.at < KEEP_MS ? v : null;
  } catch {
    return null;
  }
}
export function keep(url, body, now = Date.now(), store = globalThis.localStorage) {
  try {
    store?.setItem(KEEP_PREFIX + url, JSON.stringify({ at: now, body }));
  } catch {
    // storage full or blocked: the in-memory cache still works
  }
}

async function loadEmailView(url, api, token, fetchImpl) {
  const res = await fetchImpl(url, token ? { headers: { Authorization: `Bearer ${token}` } } : undefined);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(`email ${api} ${res.status}`);
    err.status = res.status;
    err.code = res.status === 401 ? "sign_up" : res.status === 403 ? "upgrade" : res.status === 404 ? "off" : "retry";
    throw err;
  }
  return body;
}

// The email brand filter's hints (channels, 2026-12-20): no text -> the top 8 brands of the market (country),
// sector and kind of sender by their site's public popularity rank, never by how much mail they send; text -> at most
// 8 brands whose name matches. Signed in only (token); rows are {name, slug} for BrandCombobox, no counts.
export async function fetchEmailBrands(apiUrl, filters = {}, { q = "", token, fetchImpl = globalThis.fetch } = {}) {
  if (!token) return [];
  const params = new URLSearchParams(apiQuery({ market: filters.market, sector: filters.sector, segment: filters.segment }));
  if (String(q || "").trim()) params.set("q", String(q).trim());
  const res = await fetchImpl(`${apiUrl}/web/email/brands?${params}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) return [];
  const body = await res.json().catch(() => ({}));
  return (body.brands || []).slice(0, 8).map((b) => ({ name: b.name, slug: b.key, market: "Brands" }));
}

// The one chart signed out (audit 2026-12-29, C8; flag EMAIL_PUBLIC_CHART): a typical brand's emails by time of day,
// all markets, the default look-back, from the public overview's `dayparts` [{label, share}]. Whole % that add up to
// 100. Null unless every part carries a share (the API leaves the field out below its public floor; nothing says why).
export function publicDayparts(d) {
  const parts = Array.isArray(d?.dayparts) ? d.dayparts : [];
  if (parts.length < 2 || !parts.every((p) => p && p.label && Number.isFinite(p.share) && p.share >= 0 && p.share <= 1)) return null;
  const pcts = roundShares(parts.map((p) => p.share));
  return {
    rows: parts.map((p, i) => ({ label: p.label, share: p.share, text: `${pcts[i]}%` })),
    window: windowText({ from: d.from, to: d.to }),
  };
}

// Words this page must never use (capture method; decision 50 / spec section 0). Tested over the page sources.
export const BANNED_WORDS = [/\bphones?\b/i, /\bdevices?\b/i, /emulator/i, /\bPi\b/, /\bpanel\b/i, /monitored/i, /collector/i,
  /\bobserved\b/i, /\bcollection\b/i, /captur/i, /scrap/i, /open rate/i, /click rate/i, /not enough data/i];

// Run 5 (EMAIL_LIVE, Kieran "email should be live in API and web app"): signed out, the market-level offers and
// subject-line teasers (GET /web/email/mix and /subjects at the default look-back, all markets or one of FR / ES / IT /
// BE, CONTRACT-2026-12-30-run5 W1). Each answer is { ok, data } or { code } ("sign_up" 401 keeps the account gate,
// "off" 404 or any other failure hides the block). Pure: the shapes in, the rows to draw out, or null.
const validRows = (rows) =>
  (Array.isArray(rows) ? rows : []).filter((r) => r && r.label && Number.isFinite(r.share) && r.share >= 0 && r.share <= 1);
const validShare = (x) => Number.isFinite(x) && x >= 0 && x <= 1;

export function teaserMixSubjects(mix, subjects) {
  const m = mix && typeof mix === "object" ? mix : null;
  const s = subjects && typeof subjects === "object" ? subjects : null;
  if (!m && !s) return null;
  const offers = m?.ready && validShare(m.percent_share)
    ? { share: m.percent_share, depth: validRows(m.depth), upto: validShare(m.upto_share) ? m.upto_share : null }
    : null;
  const feats = s?.ready ? validRows(s.features) : [];
  const subj = s?.ready && (feats.length || s.typical_length)
    ? { features: feats, length: s.typical_length || "", preheader: validShare(s.preheader_share) ? s.preheader_share : null }
    : null;
  const notReady = !offers && !subj && (m?.ready === false || s?.ready === false);
  if (!offers && !subj && !notReady) return null;
  return { offers, subjects: subj, notReady, window: windowText({ from: (m || s)?.from, to: (m || s)?.to }) };
}

// One line for a teaser: "27% of a typical brand's emails state a % off; most subject lines run 31 to 50 characters."
export function teaserLine(t) {
  if (!t || t.notReady) return null;
  const bits = [];
  if (t.offers) bits.push(`${share(t.offers.share)} of a typical brand's emails state a % off`);
  if (t.subjects?.length) bits.push(`most subject lines run ${withUnit(lower(t.subjects.length))}`);
  if (!bits.length) return null;
  const s = bits.join("; ");
  return `${s.charAt(0).toUpperCase()}${s.slice(1)}.`;
}

export const NOT_READY_LINE = "Not enough brands in this cut yet.";
// Run 6 item 1: a country card whose cell is under the brand floor names the country, never repeats all markets.
export const countryNotReady = (name) => `Not enough for ${name || "this country"} yet.`;

// The public mix + subjects for one cut ({market, sector}); never throws.
export async function fetchPublicMixSubjects(apiUrl, cut = {}, { fetchImpl = globalThis.fetch } = {}) {
  const filters = { market: cut.market || "all", sector: cut.sector || "all", window: DEFAULT_WINDOW };
  const one = (api) => fetchEmailView(apiUrl, api, filters, { fetchImpl }).then((data) => ({ ok: true, data }), (e) => ({ code: e?.code || "retry" }));
  const [mix, subjects] = await Promise.all([one("mix"), one("subjects")]);
  return { mix, subjects, teaser: teaserMixSubjects(mix.data, subjects.data), gated: mix.code === "sign_up" && subjects.code === "sign_up" };
}
