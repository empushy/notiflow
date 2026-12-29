// Plain-language reads for the signature visuals (feat/dashboard-wow, 2026-12-19): the tone mix, the brand
// fingerprint, the send-time map, the market map and the Watch intents. Pure, so `node --test` can import it.
// Inputs are the /web/explore/* shares and percentile bins as they come; nothing here counts pushes or apps.
import { WEEKDAYS, hh, pct } from "./explore.js";

// Tone families in a fixed order with a fixed colour each (colour follows the family, never its rank). The order is
// the stacking order; it passes the dataviz validator on adjacent pairs (light surface): worst CVD dE >= 8, normal
// vision >= 15. Urgency and calm sit under 3:1 on white, so every mix also shows its values as text.
export const TONE_ORDER = ["excitement", "urgency", "curiosity", "calm", "concern"];
export const TONE_COLOR = {
  excitement: "#db2777",
  urgency: "#f47230",
  curiosity: "#257de0",
  calm: "#00b894",
  concern: "#6a4ce2",
};
export const OTHER_TONE = "#cbd5e1";
export const TONE_SHORT = {
  excitement: "Excitement",
  urgency: "Urgency",
  curiosity: "Curiosity",
  calm: "Calm",
  concern: "Concern",
};

// A tone map ({family: share}) as stacked segments in TONE_ORDER. Families the tier does not send fold into one
// "other" segment (the rest of 100%), so a free preview still reads as a whole bar and never as a gap.
export function toneSegments(tone) {
  const t = tone || {};
  const segs = TONE_ORDER.filter((k) => Number.isFinite(t[k]) && t[k] > 0).map((k) => ({ key: k, share: t[k], color: TONE_COLOR[k] }));
  const sum = segs.reduce((a, s) => a + s.share, 0);
  const missing = TONE_ORDER.some((k) => !(k in t));
  const rest = Math.max(0, 1 - sum);
  if (missing && rest > 0.005) segs.push({ key: "other", share: rest, color: OTHER_TONE });
  return segs;
}

// The family a brand leans on most against its market: the largest positive gap in points (at least 5).
export function toneLean(brandTone, marketTone) {
  let best = null;
  for (const k of TONE_ORDER) {
    const b = brandTone?.[k];
    const m = marketTone?.[k];
    if (!Number.isFinite(b) || !Number.isFinite(m)) continue;
    const gap = b - m;
    if (gap >= 0.05 && (!best || gap > best.gap)) best = { key: k, gap, brand: b, market: m };
  }
  return best;
}

const lc = (s) => String(s || "").toLowerCase();

// Mon..Sun shares -> the day that stands out (its share over an even 1/7), or null when the week is flat.
export function weekdayLean(weekday) {
  if (!Array.isArray(weekday) || weekday.length !== 7) return null;
  const even = 1 / 7;
  let i = 0;
  weekday.forEach((v, j) => {
    if (v > weekday[i]) i = j;
  });
  const lift = weekday[i] / even - 1;
  return lift >= 0.15 ? { day: WEEKDAYS[i], index: i, lift } : null;
}

// The brand fingerprint's caption: at most three short sentences, each one comparison with the brand's market.
export function fingerprintLines({ name, figures, market }) {
  const F = figures || {};
  const M = market?.figures || {};
  const mk = market?.key === "all" || !market?.label ? "the average brand" : `the average ${lc(market.label)} brand`;
  const out = [];
  const lean = toneLean(F.tone, M.tone);
  if (lean) out.push(`${name} leans on ${lc(TONE_SHORT[lean.key])}: ${pct(lean.brand)} of its pushes, against ${pct(lean.market)} for ${mk}.`);
  if (Number.isFinite(F.offer) && Number.isFinite(M.offer)) {
    const r = M.offer > 0 ? F.offer / M.offer : null;
    const word = r == null ? null : r >= 1.5 ? "far more often than" : r >= 1.15 ? "more often than" : r <= 0.67 ? "far less often than" : r <= 0.87 ? "less often than" : "about as often as";
    if (word) out.push(`It names a price, % off or code ${word} ${mk} (${pct(F.offer)} vs ${pct(M.offer)}).`);
  }
  if (Number.isFinite(F.peak_hour)) {
    const wl = weekdayLean(F.weekday);
    out.push(`Its busiest hour is ${hh(F.peak_hour)}${wl ? `, and ${wl.day} is its biggest day` : ""}.`);
  }
  return out;
}

// The send-time map: column means of the hour x weekday bins (0..4, the builder's percentile bins). Returns the most
// crowded hour of the day and the least crowded daytime hour (09:00-20:00), or null without bins.
export const DAYTIME = [9, 20];
export function sendWindows(bins) {
  if (!Array.isArray(bins) || bins.length !== 7) return null;
  const col = Array.from({ length: 24 }, (_, h) => bins.reduce((a, row) => a + (Number(row?.[h]) || 0), 0) / 7);
  let busy = 0;
  col.forEach((v, h) => {
    if (v > col[busy]) busy = h;
  });
  let quiet = null;
  for (let h = DAYTIME[0]; h <= DAYTIME[1]; h += 1) if (quiet == null || col[h] < col[quiet]) quiet = h;
  if (col[busy] === 0) return null;
  return { busy, quiet, col };
}

// `peak` = the aggregate's own busiest hour {hour, holds} (live.peak_hour / peak_hour_holds). When given it wins over
// the binned estimate, so this line never names a different busiest hour than the headline beside it (audit
// 2026-12-29: "clusters around 19:00" sat next to "no single hour leads; busiest slot Sun 20:00").
export function sendWindowText(w, market = "", peak = null) {
  if (!w) return "";
  const who = market && market !== "All markets" ? `${market} pushes` : "Pushes";
  if (peak && peak.holds === false) {
    const quiet = w.quiet != null ? `; ${hh(w.quiet)} is one of the least crowded daytime hours` : "";
    return `${who} have no single busiest hour${quiet}.`;
  }
  if (peak && peak.holds && Number.isFinite(peak.hour)) w = { ...w, busy: peak.hour };
  if (w.quiet == null || Math.abs(w.quiet - w.busy) < 2) return `${who} cluster around ${hh(w.busy)}.`;
  return `${who} cluster around ${hh(w.busy)}; ${hh(w.quiet)} is one of the least crowded daytime hours.`;
}

// Hour x weekday cell names for tooltips and screen readers.
export const HEAT_WORDS = ["Quiet", "Some pushes", "Busy", "Very busy", "Busiest"];
export function cellLabel(d, h, bin) {
  return `${WEEKDAYS[d]} ${hh(h)}: ${HEAT_WORDS[bin] || HEAT_WORDS[0]}`;
}

// Rows for a heat map's hidden data table (components/ui/SrHeatTable): one per weekday, each cell the share to one
// decimal when the aggregate publishes shares (`heat`), else the cell's heat word from its bin.
export function heatTableRows(bins = [], heat = null, dayNames = WEEKDAYS) {
  return (bins || []).map((row, d) => ({
    label: dayNames[d] || String(d),
    cells: (row || []).map((b, h) => (Number.isFinite(heat?.[d]?.[h]) ? pct(heat[d][h], 1) : HEAT_WORDS[b] || HEAT_WORDS[0])),
  }));
}

// The market map (Explore Overview): each market placed by offer share (x) and emoji share (y). The caption names
// the market furthest out on each axis. Markets only: never a dot per brand or app.
export function marketMapCaption(markets) {
  const rows = (markets || []).filter((m) => Number.isFinite(m.offer) && Number.isFinite(m.emoji));
  if (rows.length < 2) return "";
  const byOffer = [...rows].sort((a, b) => b.offer - a.offer);
  const byEmoji = [...rows].sort((a, b) => b.emoji - a.emoji);
  const lowEmoji = byEmoji[byEmoji.length - 1];
  const parts = [`${byOffer[0].label} names a price, % off or code most often (${pct(byOffer[0].offer)} of pushes).`];
  parts.push(`${byEmoji[0].label} uses emoji most (${pct(byEmoji[0].emoji)}); ${lowEmoji.label} hardly at all.`);
  return parts.join(" ");
}

// Axis top for a share axis: the next 10% step above the largest value (at least 10%).
export function shareAxisTop(values) {
  const top = Math.max(0, ...values.filter(Number.isFinite));
  return Math.min(1, Math.max(0.1, Math.ceil((top + 0.02) * 10) / 10));
}

// Watch intents: the leading brands of a market from its rankings answer (shown rows only, top first).
export function leadingBrands(rankings, keys = ["offer", "emoji", "per_day"], n = 2) {
  const out = [];
  for (const k of keys) {
    for (const r of rankings?.tables?.[k]?.rows || []) {
      if (!out.includes(r.key)) {
        out.push(r.key);
        break;
      }
    }
    if (out.length >= n) break;
  }
  return out;
}

// A brand page's busiest days: ties share the top value, so "8 Dec" alone would hide 9 and 10 Dec.
export function busiestDays(days) {
  const rows = (days || []).filter((d) => Number.isFinite(d?.index));
  if (!rows.length) return [];
  const top = Math.max(...rows.map((d) => d.index));
  if (top <= 0) return [];
  return rows.filter((d) => d.index === top);
}

// Command palette ranking: pages whose label or hint contains every typed word, label hits first.
export function matchPages(pages, query, max = 6) {
  const words = lc(query).split(/\s+/).filter(Boolean);
  if (!words.length) return pages.slice(0, max);
  const tokens = (t) => lc(t).split(/[^a-z0-9%]+/).filter(Boolean);
  const starts = (toks, w) => toks.some((t) => t.startsWith(w));
  const hit = (p) => {
    const l = tokens(p.label);
    const all = [...l, ...tokens(p.hint), ...tokens(p.group), ...tokens(p.keywords)];
    if (!words.every((w) => starts(all, w))) return -1;
    return words.every((w) => starts(l, w)) ? 0 : 1;
  };
  return pages
    .map((p) => [hit(p), p])
    .filter(([s]) => s >= 0)
    .sort((a, b) => a[0] - b[0])
    .slice(0, max)
    .map(([, p]) => p);
}
