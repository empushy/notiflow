// Retail push calendar: date rules and .ics generation. Pure ES module (browser and Node).

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const WDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]; // index 0 = Monday
const ORD = { first: 1, "1st": 1, second: 2, "2nd": 2, third: 3, "3rd": 3, fourth: 4, "4th": 4, fifth: 5, "5th": 5, last: -1 };

const ymd = (y, m, d) => new Date(Date.UTC(y, m, d)); // dates are calendar days, kept in UTC
export const addDays = (dt, n) => new Date(dt.getTime() + n * 86400000);
export const iso = (dt) => dt.toISOString().slice(0, 10);
const wdayMon0 = (dt) => (dt.getUTCDay() + 6) % 7;

function nthWeekday(y, m, wd, n) {
  if (n > 0) {
    const first = ymd(y, m, 1);
    return addDays(first, ((wd - wdayMon0(first) + 7) % 7) + 7 * (n - 1));
  }
  const last = ymd(y, m + 1, 0);
  return addDays(last, -((wdayMon0(last) - wd + 7) % 7));
}

// Anonymous Gregorian algorithm (Meeus/Jones/Butcher).
export function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25),
    g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4,
    l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
    month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return ymd(y, month - 1, day);
}

// Fallbacks by event key, used when the file gives neither dates nor a rule we can read.
const KEY_RULES = {
  black_friday: (y) => addDays(nthWeekday(y, 10, 3, 4), 1),
  cyber_monday: (y) => addDays(nthWeekday(y, 10, 3, 4), 4),
  green_monday: (y) => nthWeekday(y, 11, 0, 2),
  christmas: (y) => ymd(y, 11, 25),
  boxing_day: (y) => ymd(y, 11, 26),
  st_stephens_day: (y) => ymd(y, 11, 26),
  january_sales: (y) => ymd(y, 0, 1),
  valentines: (y) => ymd(y, 1, 14),
  valentines_day: (y) => ymd(y, 1, 14),
  mothers_day_uk_ie: (y) => addDays(easter(y), -21),
  mothers_day: (y) => addDays(easter(y), -21),
};

// Returns a function year -> Date, or null. Accepts strings such as "12-25", "second Monday of December",
// "day after the fourth Thursday of November", "Monday after Black Friday", "Easter Sunday minus 21 days",
// "easter-21", or objects {month, day} / {month, weekday, n, offset} / {easter_offset}. Months are 1-12.
export function parseRule(rule, key) {
  if (rule && typeof rule === "object") {
    if (rule.easter_offset != null) return (y) => addDays(easter(y), +rule.easter_offset);
    const mo = typeof rule.month === "string" ? MONTHS.indexOf(rule.month.toLowerCase()) : rule.month - 1;
    const off = +(rule.offset || 0);
    if (rule.day != null) return (y) => addDays(ymd(y, mo, +rule.day), off);
    if (rule.weekday != null) {
      const wd = typeof rule.weekday === "string" ? WDAYS.indexOf(rule.weekday.toLowerCase()) : +rule.weekday;
      const n = typeof rule.n === "string" ? ORD[rule.n.toLowerCase()] : +rule.n;
      return (y) => addDays(nthWeekday(y, mo, wd, n), off);
    }
  }
  if (typeof rule === "string") {
    const s = rule.trim().toLowerCase();
    let m;
    if ((m = /^(\d{1,2})-(\d{1,2})$/.exec(s))) {
      const M = +m[1] - 1, D = +m[2];
      return (y) => ymd(y, M, D);
    }
    if ((m = /easter(?:\s+sunday)?\s*(?:minus|-)\s*(\d+)/.exec(s))) {
      const b = +m[1];
      return (y) => addDays(easter(y), -b);
    }
    if ((m = /easter(?:\s+sunday)?\s*(?:plus|\+)\s*(\d+)/.exec(s))) {
      const a = +m[1];
      return (y) => addDays(easter(y), a);
    }
    if ((m = /^(?:(day after|day before)\s+)?(?:the\s+)?(first|second|third|fourth|fifth|last|1st|2nd|3rd|4th|5th)\s+(\w+day)\s+(?:of|in)\s+(\w+)/.exec(s))) {
      const shift = m[1] === "day after" ? 1 : m[1] === "day before" ? -1 : 0;
      const n2 = ORD[m[2]], wd2 = WDAYS.indexOf(m[3]), mo2 = MONTHS.indexOf(m[4]);
      if (wd2 >= 0 && mo2 >= 0) return (y) => addDays(nthWeekday(y, mo2, wd2, n2), shift);
    }
    if (/monday after black friday/.test(s)) return KEY_RULES.cyber_monday;
  }
  return KEY_RULES[key] || null;
}

// Moments that run for weeks after their anchor date (audit 2026-12-29 C6: on 29 Dec the January sales, anchored
// 26 Dec, jumped to 2027). While a moment is running it stays listed with its current date (`onNow` is true).
const RUNS_DAYS = { january_sales: 36 }; // 26 Dec to 31 Jan
export const runsDays = (ev) => +(ev?.runs_days ?? RUNS_DAYS[ev?.key] ?? 0);
export function onNow(ev, date, from) {
  const start = ymd(from.getFullYear(), from.getMonth(), from.getDate());
  return date < start && addDays(date, runsDays(ev)) >= start;
}

// Upcoming occurrences (Date, UTC midnight) on or after `from` (or still running, see RUNS_DAYS), at most `count`,
// within ~2 years.
export function occurrences(ev, from, count = 2) {
  const out = [];
  const today = ymd(from.getFullYear(), from.getMonth(), from.getDate());
  const start = addDays(today, -runsDays(ev));
  if (ev.dates) {
    const list = Array.isArray(ev.dates) ? ev.dates : Object.values(ev.dates);
    list.forEach((d) => {
      const dt = new Date(String(d).slice(0, 10) + "T00:00:00Z");
      if (!isNaN(dt) && dt >= start) out.push(dt);
    });
    out.sort((a, b) => a - b);
    if (out.length) return out.slice(0, count);
  }
  const fn = parseRule(ev.date_rule, ev.key);
  if (!fn) return out;
  for (let y = start.getUTCFullYear(); y <= today.getUTCFullYear() + 2 && out.length < count; y++) {
    const dt2 = fn(y);
    if (dt2 >= start) out.push(dt2);
  }
  return out;
}

// ---- .ics (RFC 5545) ----
const esc = (s) => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const utf8Len = (ch) => new TextEncoder().encode(ch).length;
// Fold lines longer than 75 octets (UTF-8), never splitting a character.
function fold(line) {
  const out = [];
  let cur = "";
  let bytes = 0;
  Array.from(line).forEach((ch) => {
    const b = utf8Len(ch);
    if (bytes + b > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = "";
      bytes = 0;
    }
    cur += ch;
    bytes += b;
  });
  out.push(cur);
  return out.join("\r\n ");
}
const stamp = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const dval = (d) => iso(d).replace(/-/g, "");

// items: [{uid, date (Date), summary, description}]
export function ics(items, now = new Date()) {
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//EmPushy//NotiFlow retail push calendar//EN", "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH", "X-WR-CALNAME:Retail push calendar (NotiFlow)"];
  items.forEach((it) => {
    L.push("BEGIN:VEVENT", "UID:" + it.uid, "DTSTAMP:" + stamp(now), "DTSTART;VALUE=DATE:" + dval(it.date),
      "DTEND;VALUE=DATE:" + dval(addDays(it.date, 1)), "SUMMARY:" + esc(it.summary));
    if (it.description) L.push("DESCRIPTION:" + esc(it.description));
    L.push("TRANSP:TRANSPARENT", "END:VEVENT");
  });
  L.push("END:VCALENDAR");
  return L.map(fold).join("\r\n") + "\r\n";
}
