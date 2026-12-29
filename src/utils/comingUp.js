// Coming up and the weekly brief: pure helpers (no React), tested in comingUp.test.mjs.
// The API (GET /web/watch/coming-up, /web/watch/brief) computes every line with fixed rules; the browser only lays
// them out. Sale days come with a date; seasonal themes only with a week (their dates are less certain), so the
// timeline puts a theme on its week, never on a day.

const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const WEEKS = 4;
export const NO_BRAND_ITEMS = "Nothing your rivals did at this point last year falls in the next 4 weeks.";
export const NO_SECTOR_ITEMS = "Nothing most brands in this sector did at this point last year falls in the next 4 weeks.";
export const QUIET_LINE = "No changes outside these brands' normal range this week.";
export const QUIET_COMING = "Nothing these brands did at this point last year falls in the next 4 weeks.";
export const FOOTNOTE =
  "Every line is computed from the brands' push notifications with fixed rules, not written by AI. " +
  "\"Did this 2 of 3 years\" counts the years we can see a brand's whole season: it describes the past, it is not a promise.";
export const BANNED = /\b(phones?|devices?|emulators?|pi|panel|monitored|collectors?|observed|collection|dublin)\b/i;
export const COUNTISH = /\d[\d,.]*\s*(pushes|brands|apps|senders|notifications|messages)\b/i;

function parse(iso) {
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}
function iso(dt) {
  return dt.toISOString().slice(0, 10);
}
function addDays(dt, n) {
  return new Date(dt.getTime() + n * 86400000);
}
export function mondayOf(isoDay) {
  const d = parse(isoDay);
  return iso(addDays(d, -((d.getUTCDay() + 6) % 7)));
}
export function dayLabel(isoDay) {
  const d = parse(isoDay);
  return `${DOW[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`;
}
export function shortDay(isoDay) {
  const d = parse(isoDay);
  return `${d.getUTCDate()} ${MON[d.getUTCMonth()]}`;
}
export function weekLabel(isoMonday) {
  return `Week of ${shortDay(isoMonday)}`;
}

// The 4 week columns starting with the week that holds `from`, each with its items: dated items on their day,
// week-only items on their week. Items outside the 4 weeks are left out.
export function timeline(items, from, weeks = WEEKS) {
  const first = mondayOf(from);
  const cols = Array.from({ length: weeks }, (_, i) => {
    const start = iso(addDays(parse(first), 7 * i));
    return { start, end: iso(addDays(parse(start), 6)), label: weekLabel(start), items: [] };
  });
  for (const x of items || []) {
    // A moment already under way (API `running`, audit 2026-12-29 C6: January sales in January) sits in week 1.
    const on = x.running === true && mondayOf(x.date) < first;
    const wk = on ? first : mondayOf(x.date);
    const col = cols.find((c) => c.start === wk);
    if (!col) continue;
    col.items.push({ ...x, chip: on ? "on now" : x.dated ? dayLabel(x.date) : "this week" });
  }
  for (const c of cols) c.items.sort((a, b) => (a.dated === b.dated ? a.date.localeCompare(b.date) : a.dated ? -1 : 1));
  return cols;
}

// "did this 2 of 3 years" -> "Did this 2 of 3 years"
export function confidenceText(x) {
  const c = x?.confidence || (x?.conf ? `did this ${x.conf} years` : "");
  return c ? c.charAt(0).toUpperCase() + c.slice(1) : "";
}

// Signed-out and free payloads carry no brand names, ids or counts; the card refuses to draw one that does.
// Audit 2026-12-29 row 7: Coming up draws only when some week of the timeline has an item (no empty card, no note).
export function hasComingItems(cols) {
  return (cols || []).some((c) => (c?.items || []).length > 0);
}

export function sectorPayloadOk(body) {
  if (!body || body.view !== "sector") return false;
  const items = JSON.stringify(body.items || []);
  return !COUNTISH.test(items) && !BANNED.test(items) && !/"(app|slug|key|conf)"/.test(items);
}

export function briefSections(b) {
  const lines = (b?.lines || []).filter((x) => x && x.line);
  const coming = (b?.coming_up || []).filter((x) => x && x.line);
  return { lines, coming, quiet: !lines.length && !coming.length };
}

export function weekRange(b) {
  if (!b?.week_start || !b?.week_end) return "";
  return `${shortDay(b.week_start)} to ${shortDay(b.week_end)}`;
}

// GET /web/watch<path>, with the caller's token when signed in (getToken may be null or throw: then signed out).
export async function watchGet(apiUrl, path, getToken) {
  let token = null;
  if (getToken) {
    try {
      token = await getToken();
    } catch {
      token = null;
    }
  }
  const r = await fetch(`${apiUrl || ""}/web/watch${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  let body = null;
  try {
    body = await r.json();
  } catch {
    body = null;
  }
  return { ok: r.ok, status: r.status, body };
}
