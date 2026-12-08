// Tone feed period label. The API (/web/emotional-tone-trends) groups by Mongo "%Y-W%U" weeks (Sunday start) and,
// for the open tabs, slides back to the newest weeks that carry the field when recent pushes lack it. So the feed
// always says which months it shows: "Feb to Apr 2026", "Nov 2025 to Jan 2026" or "Apr 2026".

// First day (UTC) of a "%Y-W%U" week: W00 is 1 Jan, W01 starts on the year's first Sunday.
export function weekStart(weekStr) {
  const m = /^(\d{4})-W(\d{2})$/.exec(weekStr || "");
  if (!m) return null;
  const year = Number(m[1]);
  const week = Number(m[2]);
  const jan1 = new Date(Date.UTC(year, 0, 1));
  if (week === 0) return jan1;
  const firstSunday = 1 + ((7 - jan1.getUTCDay()) % 7);
  return new Date(Date.UTC(year, 0, firstSunday + (week - 1) * 7));
}

export function formatPeriod(weeks) {
  const dates = (weeks || []).map(weekStart).filter(Boolean).sort((a, b) => a - b);
  if (!dates.length) return "";
  const mon = (d) => d.toLocaleString("en-GB", { month: "short", timeZone: "UTC" });
  const yr = (d) => d.getUTCFullYear();
  const first = dates[0];
  const last = dates[dates.length - 1];
  if (yr(first) !== yr(last)) return `${mon(first)} ${yr(first)} to ${mon(last)} ${yr(last)}`;
  return mon(first) === mon(last) ? `${mon(last)} ${yr(last)}` : `${mon(first)} to ${mon(last)} ${yr(last)}`;
}
