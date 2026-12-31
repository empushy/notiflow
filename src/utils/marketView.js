// Thin history -> market view (every-persona A, 2026-12-29; flag MARKET_FALLBACK) and possessive brand names (persona
// re-run item 12). Pure (node --test src/utils/marketView.test.mjs).
//
// A brand with under 12 weeks of history (or too sparse a window, utils/pace.js isSparseWindow) shows its own short
// window AND its market's figures, labelled
//   "Market view: News & weather · The Irish Times joins as history builds (since Dec 2026)"
// never an empty or "not enough data" state where a market view exists. Coverage and search say
//   "Tracked · thin history (since Dec 2026) · market view used until 23 Mar 2027".
// The API may send `thin`, `since` (YYYY-MM or YYYY-MM-DD) and `market_view_until` (YYYY-MM-DD); when it does not, the
// "since" month of the brand's earliest channel decides, against the date the figures run to.

export const THIN_WEEKS = 12;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY = 86400000;

// "The Irish Times" -> "The Irish Times'", "Etsy" -> "Etsy's". Names ending in s (or an s sound we cannot hear, kept
// simple: the letter) take the apostrophe alone.
export function possessive(name) {
  const n = String(name || "").trim();
  if (!n) return "";
  return /s$/i.test(n) ? `${n}'` : `${n}'s`;
}

// Run 5 item 19: a brand's name from its page slug, shown while the archive page loads (never the raw slug).
// Known names first (mixed case, accents, brands whose slug drops a word), then each word capitalised.
export const SLUG_NAMES = {
  strava: "Strava", myfitnesspal: "MyFitnessPal", homescapes: "Homescapes", gardenscapes: "Gardenscapes",
  "the-irish-times": "The Irish Times", "rte-news": "RTÉ News", rte: "RTÉ", asos: "ASOS", shein: "SHEIN",
  lookfantastic: "lookfantastic", dramabox: "DramaBox", reelshort: "ReelShort", getyourguide: "GetYourGuide",
  tiktok: "TikTok", youtube: "YouTube", ebay: "eBay", "f1-clash": "F1 Clash",
  "candy-crush-saga": "Candy Crush Saga", "royal-match": "Royal Match", "nike-run-club": "Nike Run Club",
};
const SMALL = new Set(["and", "of", "the", "for", "in", "on", "by", "to"]);
export function slugName(slug) {
  const k = String(slug || "").trim().toLowerCase();
  if (!k) return "";
  if (SLUG_NAMES[k]) return SLUG_NAMES[k];
  return k
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((w, i) => (i > 0 && SMALL.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

// Run 5 item 17: tracked fitness and workout apps on push (live /web/coverage/search, 30 Dec 2026), linked from a
// fitness archive page while the fitness cohort has no members. Names only.
export const TRACKED_FITNESS = [
  { name: "Fitness Coach", slug: "fitness-coach" },
  { name: "Female Workout", slug: "female-workout" },
  { name: "Step Counter", slug: "step-counter-pedometer" },
];

// "2026-12" or "2026-12-14" -> epoch ms of that day (the 1st when only a month), or NaN.
function parseDay(s) {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(String(s || ""));
  if (!m) return NaN;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3] || 1));
}

// "2026-12" -> "Dec 2026"
export function monthText(s) {
  const t = parseDay(s);
  if (!Number.isFinite(t)) return "";
  const d = new Date(t);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

// epoch ms or ISO -> "23 Mar 2027"
export function dayText(t) {
  const ms = typeof t === "number" ? t : parseDay(t);
  if (!Number.isFinite(ms)) return "";
  const d = new Date(ms);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

// The earliest "since" (YYYY-MM) over a coverage answer's channels, or "".
export function earliestSince(channels = []) {
  const all = (channels || []).map((c) => c?.since).filter((s) => Number.isFinite(parseDay(s)));
  return all.sort()[0] || "";
}

// {thin, since, until}: whether a brand's history is thin on `asOf` (YYYY-MM-DD; default today, UTC) and the day its
// own figures take over (since + 12 weeks). API fields win when present.
export function historyState({ thin, since, market_view_until: apiUntil } = {}, asOf = null) {
  const start = parseDay(since);
  const now = asOf ? parseDay(asOf) : Date.now();
  const until = apiUntil && Number.isFinite(parseDay(apiUntil)) ? parseDay(apiUntil) : Number.isFinite(start) ? start + THIN_WEEKS * 7 * DAY : NaN;
  const isThin = typeof thin === "boolean" ? thin : Number.isFinite(until) && now < until;
  return { thin: isThin, since: since || "", until: Number.isFinite(until) ? until : null };
}

// The label over a thin brand's charts. market: the market's name ("News & weather"); brand: the brand's name.
export function marketViewLabel({ market, brand, since } = {}) {
  const m = String(market || "").trim() || "its market";
  const b = String(brand || "").trim() || "This brand";
  const when = monthText(since);
  return `Market view: ${m} \u00b7 ${b} joins as history builds${when ? ` (since ${when})` : ""}`;
}

// The coverage / search line for a thin brand, or "" when its history is long enough.
export function thinCoverageLine(state) {
  if (!state?.thin) return "";
  const parts = ["Tracked", `thin history${monthText(state.since) ? ` (since ${monthText(state.since)})` : ""}`];
  if (state.until) parts.push(`market view used until ${dayText(state.until)}`);
  return parts.join(" \u00b7 ");
}

// The /coverage line for a tracked brand: the API's history.line when it sends one (REPLY-2026-12-29-persona-api
// field contract), else the thin line worked out from its channels' months; "" for a brand with enough history.
export function coverageHistoryLine(brand, asOf = null) {
  const h = brand?.history;
  if (h && typeof h.line === "string") return h.thin_history ? h.line : "";
  const since = brand?.since || earliestSince(brand?.channels);
  return since ? thinCoverageLine(historyState({ since }, asOf)) : "";
}

// The label over a brand view that uses market figures (/web/explore/brand, a Compare row, a Watchlist page): the
// API's market_view.line when it sends one; else, when the brand's own figures are withheld or its history is thin,
// our own wording. "" for a brand on its own figures.
export function brandMarketLine(d) {
  if (!d) return "";
  if (d.market_view && typeof d.market_view.line === "string") return d.market_view.line;
  const own = d.figures_source ? d.figures_source === "brand" : !(d.figures?.withheld || d.history?.thin_history);
  if (own) return "";
  const m = d.market?.key === "all" ? "All markets" : d.market?.label || "";
  return marketViewLabel({ market: m, brand: d.brand?.name, since: d.history?.since });
}

// ------------------------------------------------------------------ market teasers (MARKET_TEASERS)
// The public overview's per-market card ({key, label, weekly_index, emoji, offer, peak_hour}) for a market key or a
// market name ("News & weather", the brand lookup's label). `names(key)` gives the list's name for a key.
export function findMarketCard(overview, market, names = (k) => k) {
  const want = String(market || "").trim().toLowerCase();
  if (!want || want === "all") return null;
  const rows = Array.isArray(overview?.markets) ? overview.markets : [];
  return (
    rows.find((m) => String(m?.key || "").toLowerCase() === want) ||
    rows.find((m) => String(m?.label || "").toLowerCase() === want || String(names(m?.key) || "").toLowerCase() === want) ||
    null
  );
}

// "What changed" for one market from its weekly index (100 = the market's usual week, per app, full weeks): the
// latest full week against the usual week, in words. "" when the change is small (under 10%) or there is no line.
export function weekChangeLine(card, label) {
  const rows = (card?.weekly_index || []).filter((r) => Number.isFinite(r?.index));
  if (!rows.length) return "";
  const last = rows[rows.length - 1];
  const d = Math.round(last.index - 100);
  if (Math.abs(d) < 10) return "";
  const noun = String(label || "").toLowerCase();
  const wk = dayText(last.week).replace(/ \d{4}$/, "");
  return `The average ${noun} app sent ${Math.abs(d)}% ${d > 0 ? "more" : "fewer"} pushes in the week of ${wk} than in its usual week.`;
}

// The 12-month teaser's line: rows [{week | month, index}] from the API (`trend_52w` on a market card, or the
// overview's `trend`), at least 26 points; null otherwise (the teaser is then left out, nothing said).
// Run 3 item 20: withheld weeks stay in, with index null, so the chart draws a labelled break (gapRuns), never a line
// straight across missing months. Still needs 26+ weeks with a figure.
export function longTrend(rows) {
  const all = (rows || []).filter((r) => r && (r.week || r.month));
  const ok = all.filter((r) => Number.isFinite(r.index));
  if (ok.length < 26) return null;
  const first = all.indexOf(ok[0]);
  const last = all.lastIndexOf(ok[ok.length - 1]);
  return fillWeeks(all.slice(first, last + 1).map((r) => ({ week: r.week || r.month, index: Number.isFinite(r.index) ? r.index : null })));
}

// Run 4 item 18: weeks the API leaves out altogether (the x axis jumped from 9 Nov to 21 Dec) come back as gap weeks
// (index null), so the axis keeps one tick per week and the gap is drawn as a labelled "No data" band. Weekly ISO
// dates only; monthly rows are returned as they are.
export function fillWeeks(rows) {
  const day = (w) => Date.parse(`${String(w).slice(0, 10)}T00:00:00Z`);
  if (!rows || rows.length < 2 || !rows.every((r) => /^\d{4}-\d{2}-\d{2}/.test(String(r.week)))) return rows;
  const out = [rows[0]];
  for (let i = 1; i < rows.length; i += 1) {
    let t = day(out[out.length - 1].week) + 7 * 86400000;
    const next = day(rows[i].week);
    for (let n = 0; t < next - 86400000 && n < 60; n += 1, t += 7 * 86400000) out.push({ week: new Date(t).toISOString().slice(0, 10), index: null });
    out.push(rows[i]);
  }
  return out;
}

// Runs of weeks with no figure: [{from, to}] (week keys), for a shaded "No data" band.
export function gapRuns(rows) {
  const out = [];
  let start = null;
  (rows || []).forEach((r, i) => {
    const gap = r.index == null;
    if (gap && start == null) start = i;
    if ((!gap || i === rows.length - 1) && start != null) {
      const end = gap ? i : i - 1;
      // the band spans the break in the line: from the last week with a figure to the next one
      out.push({ from: (rows[start - 1] || rows[start]).week, to: (rows[end + 1] || rows[end]).week });
      start = null;
    }
  });
  return out;
}

// Run 4 item 18: a 12-month axis gets one tick per month (the first week of each month), "Nov" or "Jan 2027", so
// sparse week labels ("9 Nov", then "21 Dec") no longer read as a jump.
const TICK_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function monthTicks(rows) {
  const out = [];
  let prev = "";
  for (const r of rows || []) {
    const ym = String(r.week).slice(0, 7);
    if (ym !== prev) out.push(r.week);
    prev = ym;
  }
  return out;
}
// Run 6 item 16 (Dr Byrne): even steps. One tick per month, or every second month when more than `max` months show,
// on even calendar steps (Jan, Mar, May ... for two-monthly), each drawn (recharts interval 0), so none is dropped
// unevenly by the label-collision rule.
export function evenMonthTicks(rows, max = 7) {
  const months = monthTicks(rows);
  if (months.length <= max) return months;
  const step = months.length <= 2 * max ? 2 : Math.ceil(months.length / max);
  return months.filter((w) => (Number(String(w).slice(5, 7)) - 1) % step === 0);
}
export function monthTick(week) {
  const [y, m] = String(week).split("-").map(Number);
  if (!y || !m) return String(week);
  return m === 1 ? `Jan ${y}` : TICK_MONTHS[m - 1];
}

// Run 3 item 19: an index axis never goes below 0 (10 points of headroom either side, floored at 0).
// Run 4 item 18 (`zero`): the axis starts at 0, so a dip does not read as a collapse.
export function indexDomain(rows, { zero = false } = {}) {
  const v = (rows || []).map((r) => r?.index).filter(Number.isFinite);
  if (!v.length) return [0, 200];
  const top = Math.max(110, Math.ceil((Math.max(...v) + 10) / 10) * 10);
  if (zero) return [0, top];
  return [Math.max(0, Math.floor((Math.min(...v) - 10) / 10) * 10), Math.ceil((Math.max(...v) + 10) / 10) * 10];
}

// The last week with a figure (aria labels).
export const lastIndex = (rows) => [...(rows || [])].reverse().find((r) => Number.isFinite(r?.index))?.index;
