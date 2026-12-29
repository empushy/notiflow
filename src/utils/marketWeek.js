// "This week in your market" on the signed-in Watch home (Kieran 2026-12-14: the landing was not informative).
// Built from existing Explore aggregates only: /web/explore/meta, /web/explore/overview?window=, /web/explore/when.
// Shares and indices only (no counts); a week or figure the aggregate withholds is skipped without a note.
// Pure, so `node --test` can import it.

import { dateSpan } from "./pace.js";
import { sendWindowText, sendWindows } from "./vizInsights.js";

export const MARKET_KEY = "nf-home-market";
const WINDOWS = ["2w", "4w", "8w"];

// The markets a reader can pick: those in the default window, in the meta's order.
export function homeMarkets(meta) {
  const w = meta?.windows?.[meta?.default_window || "8w"];
  return (w?.markets || []).map((m) => ({ key: m.key, label: m.label }));
}

// The shortest window that has this market (freshest figures), else the default.
export function pickWindow(meta, market) {
  for (const w of WINDOWS) if ((meta?.windows?.[w]?.markets || []).some((m) => m.key === market)) return w;
  return meta?.default_window || "8w";
}

// The newest week with an index, and the one before it (for "up from").
export function latestWeeks(weekly = []) {
  const ok = (weekly || []).filter((w) => Number.isFinite(w?.index));
  return { last: ok[ok.length - 1] || null, prev: ok[ok.length - 2] || null };
}

// 85 -> "15% below its usual week"; 132 -> "32% above"; 97..103 -> "about its usual week".
export function indexWords(index) {
  if (!Number.isFinite(index)) return "";
  const d = Math.round(index - 100);
  if (Math.abs(d) <= 3) return "about its usual week";
  return `${Math.abs(d)}% ${d > 0 ? "above" : "below"} its usual week`;
}

const dm = (iso) => {
  const d = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
};

// "30 Nov–6 Dec" for the Monday-start week beginning `iso` (same as utils/pace dateSpan).
export function weekSpan(iso) {
  const a = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(a.getTime())) return "";
  return dateSpan(iso, new Date(a.getTime() + 6 * 86400000).toISOString().slice(0, 10));
}

// Everything the card says for one market. `overview` = /web/explore/overview for `window`; `when` = /when for
// (market, window) or null. Returns null when the market has no figures.
export function weekSummary({ meta, overview, when, market }) {
  const m = (overview?.markets || []).find((x) => x.key === market);
  if (!m) return null;
  const { last, prev } = latestWeeks(m.weekly_index);
  const t = overview.tiles || {};
  const L = when?.live && !when.live.withheld ? when.live : null;
  const peak = L ? (L.peak_hour_holds ? { hour: L.peak_hour, clear: true } : L.busiest ? { hour: L.busiest.hour, weekday: L.busiest.weekday, clear: false } : null) : null;
  const finding = (overview.findings || []).find((f) => f.market === market)?.text || null;
  return {
    market,
    label: m.label,
    window: overview.window,
    week: last ? { from: last.week, label: dm(last.week), span: weekSpan(last.week), index: last.index, words: indexWords(last.index) } : null,
    trend: last && prev ? Math.sign(Math.round(last.index - prev.index)) : 0,
    weekly: m.weekly_index || [],
    offer: Number.isFinite(m.offer) ? { value: m.offer, all: t.offer?.value ?? null } : null,
    emoji: Number.isFinite(m.emoji) ? { value: m.emoji, all: t.emoji?.value ?? null } : null,
    peak,
    cadence: L && Number.isFinite(L.cadence) ? L.cadence : null,
    finding,
  };
}

// "When should I send?" on the same card (audit 2026-12-29 row 7): built from the summary's own `peak`, the field the
// Busiest hour tile shows, so the two never name different hours ("Busiest hour 19:00" beside "cluster around
// 09:00"). The heat-map bins only add the least crowded daytime hour. No peak (withheld or no /when): "" and the card
// keeps its question without an hour.
export function sendLine(s, when, label = "") {
  const peak = s?.peak;
  if (!peak || !Number.isFinite(peak.hour)) return "";
  const L = when?.live && !when.live.withheld ? when.live : null;
  const w = sendWindows(L?.bins) || { busy: peak.hour, quiet: null };
  return sendWindowText(w, label, { hour: peak.hour, holds: !!peak.clear });
}

// The fallback headline (no pace for this market): the last FULL week, with its dates, never a part-week.
export function headline(s) {
  if (!s?.week) return "";
  return `Last full week (${s.week.span}): ${s.label} ran ${s.week.words}.`;
}
