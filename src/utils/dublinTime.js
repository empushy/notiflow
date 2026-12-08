// One time zone for dates and hours shown in the signed-in insights pages: Europe/Dublin (the tracker, tools and
// digest use it too). Intl only, no extra dependency.
const TZ = "Europe/Dublin";

const fmtCache = new Map();
function fmt(opts) {
  const key = JSON.stringify(opts);
  if (!fmtCache.has(key)) fmtCache.set(key, new Intl.DateTimeFormat("en-GB", { timeZone: TZ, ...opts }));
  return fmtCache.get(key);
}

// "2026-11-07" (a calendar day) or a timestamp -> Date. Bare days are read as midday UTC so they never shift a day.
export function toDate(v) {
  if (v == null || v === "") return null;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) return new Date(`${v}T12:00:00Z`);
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

// "7 Nov 2026"
export function fmtDublinDate(v) {
  const d = toDate(v);
  return d ? fmt({ day: "numeric", month: "short", year: "numeric" }).format(d) : "–";
}

// "7 Nov"
export function fmtDublinDayShort(v) {
  const d = toDate(v);
  return d ? fmt({ day: "numeric", month: "short" }).format(d) : "–";
}

// "Sat 7 Nov"
export function fmtDublinWeekday(v) {
  const d = toDate(v);
  return d ? fmt({ weekday: "short", day: "numeric", month: "short" }).format(d) : "–";
}

// "7 Nov 2026, 14:05"
export function fmtDublinDateTime(v) {
  const d = toDate(v);
  return d ? fmt({ day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(d) : "–";
}

// Hour of day (0-23) in Dublin.
export function dublinHour(v) {
  const d = toDate(v);
  if (!d) return null;
  const h = Number(fmt({ hour: "2-digit", hour12: false }).format(d));
  return h === 24 ? 0 : h;
}

// "2026-11-07": the Dublin calendar day of a timestamp.
export function dublinDayKey(v) {
  const d = toDate(v);
  if (!d) return null;
  const parts = Object.fromEntries(fmt({ year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

// Today's Dublin calendar day, "YYYY-MM-DD".
export function dublinToday() {
  return dublinDayKey(new Date());
}
