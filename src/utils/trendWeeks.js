// Trending past weeks (CONTRACT-2026-12-30-trending-weeks, flag TRENDING_WEEKS): the week picker on
// /explore/trending. ?week=YYYY-MM-DD (a Monday) in the URL so a past week is linkable. The API sends
// weeks_available (every past week it has, newest first), weeks_open (those the caller's tier may open: signed out
// the last 4, free the last 12, paid all) and current_week. Pure helpers, no fetch except the paid CSV download.
import { dayText, viewHref } from "./trending.js";

const WEEK_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86400000;

export const WEEKS_NOTE = "Each week shows what was trending at the time, using only data up to that week.";
export const PAST_EMPTY_LINE = "Nothing had spread across enough brands in this view that week.";
export const WEEK_SIGN_UP_LINE = "Sign up free to see the last 12 weeks by country, sector and channel.";
export const WEEK_UPGRADE_LINE = "Paid plans see every week of the past year, full lists and a CSV of each week.";
export const THIN_LINE = "Lists in the first weeks after a gap are short: a term needs a few weeks of history to show growth.";
// Spans we know have no data (contract section 5). Any other hole in weeks_available is said without a reason.
export const KNOWN_GAPS = [{ from: "2026-07-20", to: "2026-10-18" }];

function utc(iso) {
  const m = WEEK_RE.exec(iso || "");
  if (!m) return null;
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(t);
  return d.getUTCMonth() === Number(m[2]) - 1 ? t : null;
}
const iso = (t) => new Date(t).toISOString().slice(0, 10);
export const addDays = (w, n) => iso(utc(w) + n * DAY_MS);
export function isMonday(w) {
  const t = utc(w);
  return t != null && new Date(t).getUTCDay() === 1;
}

// The ?week= in the URL: a Monday, else null (the current week).
export function readWeek(search = "") {
  const w = (new URLSearchParams(search || "").get("week") || "").trim();
  return isMonday(w) ? w : null;
}

// The list URL for a view and filters, with ?week= when a past week is picked.
export function weekHref(base, view, f, week) {
  const href = viewHref(base, week ? "trending" : view, f);
  if (!week) return href;
  return `${href}${href.includes("?") ? "&" : "?"}week=${week}`;
}

// "Week of 16 Nov" (with the year when it is not the current week's year).
export function weekLabel(w, currentWeek = null) {
  if (!isMonday(w)) return "";
  const sameYear = currentWeek && String(currentWeek).slice(0, 4) === w.slice(0, 4);
  return `Week of ${dayText(w, !sameYear)}`;
}

// "23 to 29 Nov 2026" / "30 Nov to 6 Dec 2026" / "29 Dec 2025 to 4 Jan 2026" for a Monday (or a {start, end}).
export function weekRangeText(p) {
  const start = typeof p === "string" ? p : p?.start;
  const end = typeof p === "string" ? (isMonday(p) ? addDays(p, 6) : null) : p?.end;
  if (!utc(start) || !utc(end)) return "";
  if (start.slice(0, 4) !== end.slice(0, 4)) return `${dayText(start, true)} to ${dayText(end, true)}`;
  if (start.slice(0, 7) === end.slice(0, 7)) return `${Number(start.slice(8))} to ${dayText(end, true)}`;
  return `${dayText(start)} to ${dayText(end, true)}`;
}

// Picker options: This week, then every past week newest first; a week the tier cannot open is marked locked.
// run6 (persona run 6 item 3): the first option names its week ("Week of 21 Dec (latest)", it read "This week" and the
// next option jumped to 14 Dec), and every week of the past year is listed (PAST_YEAR_WEEKS before the latest), a week
// without a list marked "(no data)" and not pickable (noData), so the 52 weeks promised are all there.
export const PAST_YEAR_WEEKS = 51;
export function weekOptions(data, { run6 = false } = {}) {
  const all = Array.isArray(data?.weeks_available) ? data.weeks_available.filter(isMonday) : [];
  const open = new Set(Array.isArray(data?.weeks_open) ? data.weeks_open : []);
  const cur = data?.current_week || null;
  if (!run6 || !isMonday(cur) || !all.length)
    return [{ value: "", label: "This week", locked: false },
      ...all.map((w) => ({ value: w, label: weekLabel(w, cur), locked: !open.has(w) }))];
  const have = new Set(all);
  const out = [{ value: "", label: `${weekLabel(cur, cur)} (latest)`, locked: false }];
  for (let i = 1; i <= PAST_YEAR_WEEKS; i += 1) {
    const w = addDays(cur, -7 * i);
    if (have.has(w)) out.push({ value: w, label: weekLabel(w, cur), locked: !open.has(w) });
    else out.push({ value: w, label: `${weekLabel(w, cur)} (no data)`, locked: false, noData: true });
  }
  return out;
}

// What a locked week says to this tier.
export function lockedLine(tier) {
  return tier === "public" || !tier ? WEEK_SIGN_UP_LINE : WEEK_UPGRADE_LINE;
}

// Holes of 2+ weeks between listed weeks, oldest first: [{from, to, known}] (to = the Sunday before the next list).
export function weekGaps(weeks) {
  const ws = (weeks || []).filter(isMonday).slice().sort();
  const out = [];
  for (let i = 1; i < ws.length; i += 1) {
    const missing = Math.round((utc(ws[i]) - utc(ws[i - 1])) / (7 * DAY_MS)) - 1;
    if (missing >= 2) {
      const from = addDays(ws[i - 1], 7);
      const to = addDays(ws[i], -1);
      out.push({ from, to, known: KNOWN_GAPS.some((g) => g.from <= to && g.to >= from) });
    }
  }
  return out;
}

export function gapText(g) {
  const range = weekRangeText({ start: g.from, end: g.to });
  return g.known ? `No lists for ${range}: we have no data for those weeks.` : `No lists for ${range}.`;
}

// A past week in the first 4 weeks after a gap (short lists: growth needs a baseline).
export function afterGap(week, weeks) {
  if (!isMonday(week)) return false;
  return weekGaps(weeks).some((g) => week > g.to && utc(week) - utc(addDays(g.to, 1)) < 4 * 7 * DAY_MS);
}

// The line for a ?week= the API does not have (404 week_not_available).
export function missingWeekText(week) {
  if (!isMonday(week)) return "That is not a week we can show. Pick a week from the list.";
  const end = addDays(week, 6);
  const known = KNOWN_GAPS.find((g) => g.from <= end && g.to >= week);
  if (known) return `There is no list for the week of ${dayText(week, true)}: we have no data from ${weekRangeText({ start: known.from, end: known.to })}.`;
  return `There is no list for the week of ${dayText(week, true)}. Pick a week from the list.`;
}

// Paid: one week's list as CSV (the API answers 401 / 403 to everyone else).
export async function downloadWeekCsv(apiUrl, params, token, fetchImpl = globalThis.fetch) {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== ""));
  const r = await fetchImpl(`${apiUrl}/web/explore/trending.csv${q.toString() ? `?${q}` : ""}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) throw new Error(`trending.csv ${r.status}`);
  const blob = await r.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `notiflow-trending-${params.week || "this-week"}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
