// Redesign helpers (REQUEST-2026-12-30-redesign-minimal-cards, dashboard direction). Pure, so `node --test` can import
// them. Data rules: shares, indices and hours only; never a count, a total or how many brands we follow (decision 47).
// Words: "industry" (not market/sector), "vs usual" (not index), "How sure we are" (not coverage).
import { DATA_CONTRACT, RUN9_WEB } from "../flags.js";
import { VALIDATED_TRIGGERS } from "../utils/validatedLabels.js";

const MINUS = "\u2212";

// Persona run 9 (R9-6): a web push row shown under an industry must carry that industry (the API's `industry` on each
// row). A site still being assigned, or placed elsewhere, never leads another industry's feed. k "all" keeps every row.
export function webInIndustry(rows, k, on = RUN9_WEB) {
  if (!on || !k || k === "all") return rows || [];
  return (rows || []).filter((n) => n && n.industry === k);
}

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
// The live heatmap ramp (one theme, 21:28): pink-50 .. pink-700.
export const HEAT_RAMP = ["#FFF4F8", "#FDD9E7", "#FBB4CF", "#F98EB7", "#F53F85", "#D10B57"];

// 0.3422 -> "34%"; null -> "–"
export function pct(share, digits = 0) {
  if (share == null || !Number.isFinite(Number(share))) return "\u2013";
  return `${(Number(share) * 100).toFixed(digits)}%`;
}

// 12 -> "+12%", -8 -> "−8%", 0 -> "0%"
export function signed(n, unit = "%") {
  if (!Number.isFinite(n)) return "\u2013";
  if (n > 0) return `+${n}${unit}`;
  if (n < 0) return `${MINUS}${Math.abs(n)}${unit}`;
  return `0${unit}`;
}

// Points between two shares: (0.34, 0.15) -> "+19 pts"
export function ptsDelta(now, before) {
  if (now == null || before == null) return "";
  const d = Math.round((Number(now) - Number(before)) * 100);
  if (d === 0) return "same as last year";
  return `${d > 0 ? "+" : MINUS}${Math.abs(d)} pt${Math.abs(d) === 1 ? "" : "s"} vs last year`;
}

// An index (100 = the usual week) as a whole-% change: 118 -> 18
export function vsUsual(index) {
  if (index == null || !Number.isFinite(Number(index))) return null;
  return Math.round(Number(index) - 100);
}

// One status word for a change against the usual week (whole %). Steady within ±10 (the pace rule), Busier up to
// +25, Louder above; Quieter below −10. `isNew`: the brand's history is still building.
export function statusWord(change, { isNew = false } = {}) {
  if (isNew) return "New";
  if (change == null || !Number.isFinite(change)) return "";
  if (change > 25) return "Louder";
  if (change > 10) return "Busier";
  if (change < -10) return "Quieter";
  return "Steady";
}

// Chip colours per status (template green/red 700-800 for up/down, gold tint for New, slate for Steady).
export const STATUS_TONE = {
  Louder: "bg-green-50 text-green-800 border-green-200",
  Busier: "bg-green-50 text-green-800 border-green-200",
  Quieter: "bg-red-50 text-red-800 border-red-200",
  Steady: "bg-slate-100 text-slate-700 border-slate-200",
  New: "bg-amber-50 text-amber-900 border-amber-200",
  Rising: "bg-green-50 text-green-800 border-green-200",
  Peaked: "bg-slate-100 text-slate-700 border-slate-200",
  Seasonal: "bg-pink-50 text-pink-800 border-pink-200",
};

// The latest complete point of a weekly index series [{week, index}] (gaps carry no index).
export function latestIndex(rows) {
  const ok = (rows || []).filter((r) => Number.isFinite(r?.index));
  return ok.length ? ok[ok.length - 1] : null;
}

// SVG paths for a sparkline. Values may hold nulls (gaps): the line skips them.
export function sparkPath(values, w = 120, h = 36, pad = 3) {
  const vals = (values || []).map((v) => (Number.isFinite(v) ? Number(v) : null));
  const ok = vals.filter((v) => v != null);
  if (ok.length < 2) return { line: "", area: "", last: null };
  const mn = Math.min(...ok), mx = Math.max(...ok), r = mx - mn || 1;
  const step = vals.length > 1 ? w / (vals.length - 1) : w;
  const pts = vals.map((v, i) => (v == null ? null : [+(i * step).toFixed(1), +(h - pad - ((v - mn) / r) * (h - 2 * pad)).toFixed(1)]));
  let line = "";
  let pen = false;
  for (const p of pts) {
    if (!p) {
      pen = false;
      continue;
    }
    line += `${pen ? "L" : "M"}${p[0]} ${p[1]} `;
    pen = true;
  }
  const real = pts.filter(Boolean);
  const first = real[0], last = real[real.length - 1];
  const area = `${line}L${last[0]} ${h} L${first[0]} ${h} Z`;
  return { line: line.trim(), area, last };
}

// A 7×24 share grid (Mon..Sun × 0..23) as ramp levels 0..5, relative to the busiest cell. Empty cells stay 0.
export function heatLevels(heat) {
  const rows = Array.isArray(heat) ? heat : [];
  const mx = Math.max(0, ...rows.flat().filter((v) => Number.isFinite(v)));
  return rows.map((r) =>
    (r || []).map((v) => {
      if (!mx || !Number.isFinite(v) || v <= 0) return 0;
      return Math.max(1, Math.min(5, Math.ceil((v / mx) * 5)));
    }),
  );
}

// 19 -> "19:00"; the busiest-hour band "19:00–20:00"
export function hourText(h) {
  return Number.isFinite(h) ? `${String(h).padStart(2, "0")}:00` : "\u2013";
}
export function hourBand(h) {
  return Number.isFinite(h) ? `${hourText(h)}\u2013${hourText((h + 1) % 24)}` : "\u2013";
}
// The API's weekday: 0 = Monday.
export function dayName(d, long = false) {
  const L = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  return Number.isInteger(d) && d >= 0 && d < 7 ? (long ? L[d] : DAYS[d]) : "";
}

// The hourly curve from a 7×24 share grid: each hour's share of the week (sums the weekdays).
export function hourCurve(heat) {
  const rows = Array.isArray(heat) ? heat : [];
  const out = Array.from({ length: 24 }, (_, h) => rows.reduce((s, r) => s + (Number(r?.[h]) || 0), 0));
  const tot = out.reduce((a, b) => a + b, 0);
  return tot ? out.map((v) => v / tot) : out;
}

// A brand's daily index (100 = its average day) as weekly means, oldest first (the last, partial week included).
export function weeklyFromDays(days) {
  const out = [];
  let cur = null;
  for (const d of days || []) {
    const t = Date.parse(`${d.date}T00:00:00Z`);
    if (!Number.isFinite(t) || !Number.isFinite(d.index)) continue;
    const dow = (new Date(t).getUTCDay() + 6) % 7;
    const monday = new Date(t - dow * 86400000).toISOString().slice(0, 10);
    if (!cur || cur.week !== monday) {
      cur = { week: monday, sum: 0, n: 0 };
      out.push(cur);
    }
    cur.sum += d.index;
    cur.n += 1;
  }
  return out.map((w) => ({ week: w.week, index: Math.round(w.sum / w.n) }));
}

const OFFER_KIND = { bogo: "Buy one, get one", flat: "Money off", percentage: "Discount" };
function offerWords(t) {
  const w = String(t || "").replace(/\s+/g, " ").trim();
  if (!w) return "";
  return w.length > 40 ? w.slice(0, 39).trimEnd() + "\u2026" : w.charAt(0).toUpperCase() + w.slice(1);
}

// Signed-out industry page: the brands A to Z grid when the API has brands, else the sign-in box. Never both.
export function publicBrandsView({ loading, count }) {
  if (loading) return "loading";
  return count > 0 ? "grid" : "locked";
}

// Live bug 2026-12-31 (a): the KPI tiles read the industry build (/web/redesign/industry/<key>) while the summary
// finding next to them reads the explore build (/web/explore/overview). On 31 Dec the industry route still served
// its bundled snapshot (an older window), so the tile said 34% (+19 pts) beside a finding of 38% (vs 14%). The
// industry figures are used only when they come from the same window as the explore build (same data_to) and agree
// with its offer and emoji shares to the whole point shown; otherwise the tiles use the explore figures, without a
// year-ago delta, so one page never shows two numbers for one measure.
// Run 7 (bug 14, the 38 vs 34 root cause): the build's 8-week tile was one pooled share over brands with 10+ pushes,
// while its weekly series averaged brands with 3+ pushes each week. The API (RUN7_ENABLED) now serves the tile as the
// mean of the weeks it serves (`window.basis: "mean_of_weeks"`), so tile, sparkline and weekly chart agree; such a
// window is used as it is (the explore overview still pools, so it is not compared).
export function sameWindowKpis(K, market, dataTo) {
  if (!K?.window) return null;
  if (dataTo && K.window.to && K.window.to !== dataTo) return null;
  if (K.window.basis === "mean_of_weeks") return K;
  for (const k of ["offer", "emoji"]) {
    const a = K.window[k], b = market?.[k];
    if (Number.isFinite(a) && Number.isFinite(b) && Math.round(a * 100) !== Math.round(b * 100)) return null;
  }
  return K;
}

// Live bug 2026-12-31 (b): /industries/<key> for a key with no live figures. "ok" = an industry with figures;
// "building" = a market on the one list that has no live push figures yet (travel, finance); "unknown" = no such
// industry; "loading" until the markets list arrives.
export function industryState(key, list, all, loading) {
  if (loading) return "loading";
  if ((list || []).some((m) => m.key === key)) return "ok";
  return (all || []).some((m) => m.key === key) ? "building" : "unknown";
}

// Triggers of the push tagger that passed a check against hand-labelled pushes (tagger v3 held-out 300 and the
// 10 Dec top-up: urgency, social proof, reward). Seasonal: the trained trigger head v4 passed PREREG-TRIG-4 on a fresh
// sender x week held-out (1 Jan 2027: P .91 [.81,.96], R .49, 117 gold, kappa .99); the API serves it only while its
// v4 head is on (PUSH_TRIGGERS_V4, on by default) and its head file says PASS. Curiosity (v4: no calls) and
// personalised (v4: P .67) still fail, so with `validated` those are not shown (run 7 bug 5; coordinator 31 Dec).
// The list itself lives in utils/validatedLabels.js (outward data contract, one list for every page).
export { VALIDATED_TRIGGERS };
export function validatedTriggers(rows) {
  return (rows || []).filter((r) => r && VALIDATED_TRIGGERS.includes(r.key));
}
// Seasonal (v4 head): right about 8 in 10 times it calls a push seasonal (population P .82; retail in sale season
// about 8 in 10, REPLY-2027-01-01-seasonal-v4) and it misses some. Not a floor: generic sale pushes can overstate retail.
export const SEASONAL_NOTE = "Seasonal: the model is right about 8 in 10 times it calls a push seasonal, and it misses some.";
export function triggerNotes(rows) {
  return (rows || []).some((r) => r?.key === "seasonal") ? SEASONAL_NOTE : "";
}

// Summary findings beside the KPI tiles: when the tiles are the mean of the weeks (run 7), the build's pooled
// offer / emoji sentences would show a second figure for the same measure, so they give way to the tiles; tone
// sentences go while tone is held.
export function findingsBeside(finds, K, { toneHeld = false } = {}) {
  const mean = K?.window?.basis === "mean_of_weeks";
  return (finds || []).filter((f) => !(mean && (f.kind === "offers" || f.kind === "wording")) && !(toneHeld && f.kind === "tone"));
}

// How sure, from the data only (never from whether a call succeeded): three quarters of a year of weekly points -> high (run 7 bug 16: 27 of 52 was "high"), 8+ -> medium.
export function sureFromWeeks(weeks) {
  const n = (weeks || []).filter((w) => Number.isFinite(w?.index)).length;
  if (n >= 39) return "high";
  return n >= 8 ? "medium" : "low";
}

// Push tagger labels (POST /web/tools/tag, the deployed model) -> the card's Offer and Trigger rows. Inferred.
export function tagRows(labels, { validated = false, contract = DATA_CONTRACT } = {}) {
  if (!labels || typeof labels !== "object") return null;
  validated = validated || contract;          // outward data contract: validated triggers only, whatever the caller
  // offer_type is the string "none" when the model finds no offer, so it never counts as an offer on its own.
  // With an offer but no % named: the offer's own words (offer_text, from the model's discount span) or its kind.
  let offer = "None";
  if (labels.headline_pct) offer = `${labels.up_to ? "Up to " : ""}${labels.headline_pct}% off`;
  else if (labels.free_shipping) offer = "Free delivery";
  else if (labels.promo_code) offer = "Code";
  else if (labels.discount) offer = offerWords(labels.offer_text) || OFFER_KIND[labels.offer_type] || "Discount";
  const TRIG = [["urgency", "Urgency"], ["curiosity", "Curiosity"], ["social_proof", "Social proof"], ["reward", "Reward"], ["personalised", "Personal"]];
  const trig = TRIG.filter(([k]) => labels[k] && (!validated || VALIDATED_TRIGGERS.includes(k))).map(([, l]) => l);
  // With `validated`, Seasonal only when the API says the v4 head read it (labels.trigger_models.seasonal; env
  // PUSH_TRIGGERS_V4=seasonal on Render): the v3 regex-guarded seasonal label never shows as validated.
  const seasonalOk = !validated || (VALIDATED_TRIGGERS.includes("seasonal") && Boolean(labels.trigger_models?.seasonal));
  if (seasonalOk && Array.isArray(labels.seasonal) && labels.seasonal.length) trig.push("Seasonal");
  return { offer, trigger: trig.length ? trig.slice(0, 2).join(", ") : "None" };
}

// A trend's growth against its usual share (growth_index, 100 = usual): 185 -> "+85%", 1381 -> "13.8×".
// New terms (the novelty list) have none.
export function growthText(item) {
  const g = Number(item?.growth_index);
  if (item?.growth_index == null || !Number.isFinite(g) || g <= 0) return item?.status === "new" ? "New" : "\u2013";
  if (g >= 200) return `${(g / 100).toFixed(1)}\u00d7`;
  return signed(Math.round(g - 100));
}

// The novelty list ("never seen before") shows only once its detector is validated: the API marks builds that are not
// yet validated `draft: true`.
export function noveltyReady(body) {
  return !!body && body.draft === false && Array.isArray(body.items) && body.items.length > 0;
}

// "2026-12-21" -> "21 Dec"
export function shortDate(iso) {
  const t = Date.parse(`${String(iso || "").slice(0, 10)}T00:00:00Z`);
  return Number.isFinite(t) ? new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "";
}

// "2026-12-30T21:24:42Z" -> "21:24" (UTC, as the API's data days)
export function timeOf(iso) {
  const t = Date.parse(iso || "");
  return Number.isFinite(t) ? new Date(t).toISOString().slice(11, 16) : "";
}

// Confidence tier in plain words from a brand's history block (coverage API): thin -> low, comparisons later than
// a year back -> medium, else high. Never a count.
export function sureWord(history) {
  if (!history) return "";
  if (history.thin_history || history.preview) return "low";
  const from = Date.parse(`${history.comparisons_from || ""}T00:00:00Z`);
  if (!Number.isFinite(from)) return "medium";
  return Date.now() - from > 365 * 86400000 ? "high" : "medium";
}

// A URL slug from a brand name: "Brown Thomas" -> "brown-thomas"
export function slugOf(name) {
  return String(name || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// The leading tone family of a {family: share} mix, as its label from /web/explore/meta families.
export function mainTone(tone, families = []) {
  if (!tone || typeof tone !== "object") return "";
  const keys = Object.keys(tone).filter((k) => Number.isFinite(tone[k]));
  if (!keys.length) return "";
  const k = keys.sort((a, b) => tone[b] - tone[a])[0];
  return (families.find((f) => f.key === k) || {}).label || k;
}

// ---- Brand page (GET /web/brand-profile*, api BRAND_PROFILE_ENABLED) ----

// A 52-week offers calendar cell: {share, state} -> ramp level 0..5 (state "ok" only), or "gap" / "quiet".
export function offerCell(w) {
  if (!w || w.state === "gap") return "gap";
  if (w.state !== "ok" || !Number.isFinite(Number(w.share))) return "quiet";
  const s = Number(w.share);
  if (s <= 0) return 0;
  return Math.max(1, Math.min(5, Math.ceil(s * 5)));
}

// Month labels for a run of Monday weeks ["2026-01-05", ...]: [{i, label}] at the first week of each month, 3+ weeks apart.
export function monthTicks(weeks) {
  const out = [];
  let last = "";
  (weeks || []).forEach((w, i) => {
    const t = Date.parse(`${String(w?.week || w || "").slice(0, 10)}T00:00:00Z`);
    if (!Number.isFinite(t)) return;
    const m = new Date(t).toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" });
    // a month whose first week sits within 3 weeks of the previous label is skipped (no "DecJan" overlap)
    if (m !== last && (!out.length || i - out[out.length - 1].i >= 3)) out.push({ i, label: m });
    last = m;
  });
  return out;
}

// An SVG polyline for 24 hourly shares, scaled to a shared max so two curves compare.
export function curvePoints(values, max, w = 480, h = 120, pad = 6) {
  const v = Array.isArray(values) ? values : [];
  if (v.length < 2 || !(max > 0)) return "";
  return v
    .map((x, i) => `${((i / (v.length - 1)) * w).toFixed(1)},${(h - pad - ((Number(x) || 0) / max) * (h - 2 * pad)).toFixed(1)}`)
    .join(" ");
}

// "2025-12-21T19:00:09+00:00" -> "21 Dec 2025"
export function longDate(iso) {
  const t = Date.parse(iso || "");
  return Number.isFinite(t) ? new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "";
}

// Peer band -> chip colours (higher/lower are not good or bad, so pink / slate, never green / red).
export const BAND_TONE = {
  top_quarter: "bg-pink-50 text-pink-800 border-pink-200",
  middle_half: "bg-slate-100 text-slate-700 border-slate-200",
  bottom_quarter: "bg-slate-50 text-slate-700 border-slate-300",
};

// A peer stat value as text: shares as %, chars as "N characters".
export function statText(row) {
  if (!row || row.value == null) return "\u2013";
  return row.unit === "chars" ? `${Math.round(row.value)} chars` : pct(row.value);
}

// ---------------------------------------------------------------- industry data (/web/redesign/*, API gaps 6-16)
// One share per week from the KPI weeks ([{week, offer, emoji, overnight, last_year: {...}}]); withheld weeks -> null.
export function weekSeries(weeks, key, lastYear = false) {
  return (weeks || []).map((w) => {
    const src = lastYear ? w?.last_year : w;
    return src && Number.isFinite(src[key]) ? src[key] : null;
  });
}

// The same-weeks-last-year line for a KPI tile: a points change when we are sure enough, else the confidence words.
// basis (GAPS_WEB, api YOY_LIKE_FOR_LIKE): when the API says last year came from another collector era
// (like_for_like: false) its "sure" is lowered on purpose; the build's own data_sure decides whether to show the change,
// which is then marked a rough guide, never a like-for-like change.
export function yearAgoText(now, yearAgo, key, { quiet = false, basis = false } = {}) {
  if (!yearAgo) return "";
  const rough = basis && yearAgo.like_for_like === false;
  const sure = rough ? yearAgo.data_sure || yearAgo.sure : yearAgo.sure;
  // quiet (STRONGYES_WEB, run 7 bug 24): no withheld-style line; the delta is simply left out
  if (sure === "low" || !Number.isFinite(yearAgo[key])) return quiet ? "" : "Last year: too little data (how sure we are: low)";
  return ptsDelta(now, yearAgo[key]) + (rough ? " (rough guide)" : sure === "medium" ? " (how sure: medium)" : "");
}

// One line under year-ago figures that compare different collector eras (api like_for_like: false); "" otherwise.
// Persona run 9 (R9-19): a term whose moment has passed ("merry christmas" on 2 Jan: peak a week back, or Fading) no
// longer leads the home hero or the dashboard; current terms go first, in the API's order. Nothing is dropped.
export const STALE_PEAK_DAYS = 5;
export function isStaleTerm(t, today = new Date()) {
  if (!t) return false;
  if (t.status === "fading") return true;
  const p = /^\d{4}-\d{2}-\d{2}$/.test(String(t.peak || "")) ? Date.parse(`${t.peak}T00:00:00Z`) : NaN;
  return Number.isFinite(p) && (today.getTime() - p) / 86400000 > STALE_PEAK_DAYS;
}
export function freshFirst(items, today = new Date(), on = RUN9_WEB) {
  const list = items || [];
  if (!on) return list;
  return [...list.filter((t) => !isStaleTerm(t, today)), ...list.filter((t) => isStaleTerm(t, today))];
}

// Persona run 9 (R9-20): an industry where every validated trigger rounds to 0% (news) keeps its bars and gets one
// plain caption, so "Urgency 0%" does not read as a fault. No counts, no mention of apps.
export const TRIGGERS_ZERO_LINE = "Few pushes here use these marketing triggers.";
export function triggersAllZero(rows) {
  const r = (rows || []).filter((x) => x && Number.isFinite(Number(x.share)));
  return r.length > 0 && r.every((x) => Math.round(Number(x.share) * 100) === 0);
}

// Persona run 9 (R9-18): a finding that sets a figure against last year carries the same caveat as the dashboard.
export function yearAgoCaveat(text, on = RUN9_WEB) {
  const t = String(text || "");
  if (!on || !/last year|a year ago/i.test(t) || /rough guide/i.test(t)) return t;
  return `${t.replace(/\s+$/, "")} (rough guide: last year's figures come from our earlier data source)`;
}
export const YOY_ROUGH_NOTE = "Last year's figures come from our earlier data source, so treat changes against last year as a rough guide, not a like-for-like comparison.";
export function yoyNote(yearAgo, basis = true) {
  return basis && yearAgo && yearAgo.like_for_like === false ? YOY_ROUGH_NOTE : "";
}

// A moment's sending against the usual day: 1.74 -> "1.7×", 0.84 -> "−16%", 1.0 -> "As usual".
export function liftText(lift) {
  if (!Number.isFinite(lift)) return "\u2013";
  if (Math.abs(lift - 1) < 0.03) return "As usual";
  if (lift >= 1) return lift.toFixed(1) + "\u00d7";
  return MINUS + Math.round((1 - lift) * 100) + "%";
}

// "2027-11-26" -> whole days from now (UTC), for "in 12 days".
export function daysUntil(iso, now = Date.now()) {
  const t = Date.parse(String(iso || "").slice(0, 10) + "T00:00:00Z");
  if (!Number.isFinite(t)) return null;
  return Math.ceil((t - now) / 86400000);
}

// Two aligned weekly series (this year, last year) as SVG paths on ONE shared y scale (never two axes); nulls break
// the line, so gaps stay gaps.
export function dualPaths(a, b, w = 640, h = 160, pad = 10) {
  const all = [...(a || []), ...(b || [])].filter((v) => Number.isFinite(v));
  if (all.length < 2) return null;
  const mx = Math.max(...all), mn = Math.min(0, ...all), r = mx - mn || 1;
  const n = Math.max((a || []).length, (b || []).length);
  const x = (i) => (n > 1 ? (i / (n - 1)) * w : 0);
  const y = (v) => h - pad - ((v - mn) / r) * (h - 2 * pad);
  const path = (vals) => {
    let d = "";
    let pen = false;
    (vals || []).forEach((v, i) => {
      if (!Number.isFinite(v)) {
        pen = false;
        return;
      }
      d += (pen ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1) + " ";
      pen = true;
    });
    return d.trim();
  };
  return { a: path(a), b: path(b), x, y, max: mx, min: mn };
}

// A moment's row for one industry, else its first (most sure) row.
export function momentRow(m, key) {
  const rows = m?.industries || [];
  return rows.find((r) => r.key === key) || rows[0] || null;
}

// Run 7 (bug 2): the Trends selects from the API's filters block. Countries: only those the build has (available is
// not false); the value in the URL is always one of the options, so the select and the URL never disagree.
const CHANNEL_LABEL = { all: "All channels", mobile: "Mobile push", web: "Web push", email: "Email" };
export function filterOptions(filters, current = {}) {
  const fl = filters || {};
  const keep = (list, value, label) => (value && value !== "all" && !list.some((o) => o.key === value) ? [...list, { key: value, label: label(value) }] : list);
  const sector = keep([{ key: "all", label: "All industries" }, ...(fl.sectors || []).map((x) => ({ key: x.key, label: x.label || x.key }))], current.sector, (v) => v.charAt(0).toUpperCase() + v.slice(1));
  const countries = (fl.markets || []).filter((m) => m && m.available !== false).map((m) => ({ key: m.key, label: m.label || m.key }));
  const market = keep([{ key: "all", label: "All countries" }, ...countries], current.market, (v) => ((fl.markets || []).find((m) => m.key === v) || {}).label || v);
  const window = (fl.windows?.length ? fl.windows : [{ key: "week" }]).map((w) => ({ key: w.key, label: w.key === "week" ? "Last week" : w.key === "day" ? "Last 14 days" : w.key }));
  const channel = keep((fl.channels?.length ? fl.channels : ["all"]).map((c) => ({ key: c, label: CHANNEL_LABEL[c] || c })), current.channel, (v) => CHANNEL_LABEL[v] || v);
  return { sector, market, window: keep(window, current.window, (v) => v), channel };
}

// Run 7 (bug 6): /brands/rte showed the RTE News header with empty panels because every panel asked for "rte". The
// coverage answer names the tracked brand (brand.key, else brand.slug; the API resolves aliases), so an alias opens the
// tracked brand's own URL. "" when the URL is already the tracked brand's (or nothing is known yet), and never when
// the explore list itself knows the URL's key (`ex`: /web/explore/brands?key=).
export function canonicalSlug(slug, cov, ex) {
  if ((ex?.brands || []).some((x) => x?.key === slug)) return "";
  const b = cov?.found ? cov.brand : null;
  const key = String(b?.key || b?.slug || "").trim().toLowerCase();
  if (!key || !/^[a-z0-9][a-z0-9._-]*$/.test(key)) return "";
  return key === String(slug || "").trim().toLowerCase() ? "" : key;
}

// Run 7 (bug 27, twice failed): the collector joins title + ". " + body unless the title ends in ".", so
// "Last chance!" + body reads "Last chance!. ...". The API tidies it (RUN7_ENABLED); this keeps the cards right
// against an API without that fix. Only a dot straight after ! ? … or : (a closing quote may sit between) goes.
export function tidyJoin(text) {
  return String(text ?? "").replace(/([!?\u2026:]["'\u201d\u2019)]?)\.(\s|$)/g, "$1$2");
}
