// One phrasing per headline metric (audit 2026-12-29, B "one consistent headline per metric"). The same figure was
// read as a contradiction across pages (busiest hour 19:00 / "no clear peak" / "Sun 20:00" / "Thu 19:00"; late-night
// share 16% / 14% / "1 in 6"; day shares summing to 101%) because each page worded it differently and none named its
// window. Every page that states these metrics builds its words here, so each says what it measures and over when.
//   - "Busiest hour" = the hour of the day (any weekday) holding the most pushes.
//   - "Busiest slot of the week" = one weekday + hour cell of the heat map (a different measure: Sun 20:00).
//   - "Late-night share" = share of pushes sent 23:00 to 06:59 (Irish time).
// Pure, so `node --test` can import it.

const DASH = "–";
const pad = (h) => `${String(h).padStart(2, "0")}:00`;
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const TZ = "Irish time";
export const NIGHT_HOURS = "23:00 to 06:59";
export const NIGHT_LABEL = `Late-night share (${NIGHT_HOURS})`;
export const BUSIEST_HOUR_LABEL = "Busiest hour";
export const BUSIEST_SLOT_LABEL = "Busiest slot of the week";

const utc = (iso) => {
  const d = new Date(`${String(iso).slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
};
const dm = (d) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

// The window and as-of date in words: whole weeks read "8 weeks to 27 Dec", anything else "3 Nov–27 Dec".
// A free-text period (e.g. "27 Oct 2020 to 24 Apr 2026") passes through as `label`.
export function windowText({ from, to, label } = {}) {
  if (label) return String(label);
  const a = from ? utc(from) : null;
  const b = to ? utc(to) : null;
  if (!b) return "";
  if (!a) return `to ${dm(b)}`;
  const days = Math.round((b - a) / 86400000) + 1;
  if (days > 0 && days % 7 === 0) return `${days / 7} week${days === 7 ? "" : "s"} to ${dm(b)}`;
  return `${dm(a)}${DASH}${dm(b)}`;
}

// "Busiest hour, 8 weeks to 27 Dec: 19:00 (Irish time)."
// When no single hour leads clearly: "Busiest hour, 8 weeks to 27 Dec: no single hour leads; busiest slot of the
// week Sun 20:00 (Irish time)." `slot` = { weekday 0..6 (Mon=0), hour }.
export function busiestHourHeadline({ hour, holds = true, slot = null, window = {}, tz = TZ } = {}) {
  const w = windowText(window);
  const head = w ? `${BUSIEST_HOUR_LABEL}, ${w}` : BUSIEST_HOUR_LABEL;
  const zone = tz ? ` (${tz})` : "";
  if (holds && Number.isFinite(hour)) return `${head}: ${pad(hour)}${zone}.`;
  const s = slot && Number.isFinite(slot.hour) && WEEKDAYS[slot.weekday] ? `; ${BUSIEST_SLOT_LABEL.toLowerCase()} ${WEEKDAYS[slot.weekday]} ${pad(slot.hour)}` : "";
  return `${head}: no single hour leads${s}${zone}.`;
}

// "Busiest slot of the week, retail, 27 Oct 2020 to 24 Apr 2026: Thu 19:00 (Irish time)."
export function busiestSlotHeadline({ weekday, hour, window = {}, scope = "", tz = TZ, dayNames = WEEKDAYS } = {}) {
  const w = windowText(window);
  const head = [BUSIEST_SLOT_LABEL, scope, w].filter(Boolean).join(", ");
  return `${head}: ${dayNames[weekday] || ""} ${pad(hour)}${tz ? ` (${tz})` : ""}.`;
}

// The foot under a "Busiest hour" or late-night tile: "8 weeks to 27 Dec · Irish time".
export function windowFoot(window = {}, tz = TZ) {
  return [windowText(window), tz].filter(Boolean).join(" · ");
}

// "Late-night share (23:00 to 06:59), 8 weeks to 27 Dec: 14%."
export function nightShareHeadline({ share, window = {} } = {}) {
  if (!Number.isFinite(share)) return "";
  const w = windowText(window);
  return `${NIGHT_LABEL}${w ? `, ${w}` : ""}: ${Math.round(share * 100)}%.`;
}

// Whole-number percentages that add up to exactly `total` (largest remainder). Shares may be fractions (0..1, the
// API's weekday shares) or already percentages; `scale` is 100 for fractions (the default) or 1 for percents.
// Missing values stay null and are left out of the sum.
const WHOLE = 100;
export function roundShares(values, { total = WHOLE, scale = WHOLE } = {}) {
  const list = Array.isArray(values) ? values : [];
  const idx = [];
  const raw = list.map((v, i) => {
    if (!Number.isFinite(v)) return null;
    idx.push(i);
    return v * scale;
  });
  if (!idx.length) return list.map(() => null);
  const sum = idx.reduce((s, i) => s + raw[i], 0);
  if (sum <= 0) return raw.map((v) => (v == null ? null : 0));
  const scaled = raw.map((v) => (v == null ? null : (v / sum) * total));
  const out = scaled.map((v) => (v == null ? null : Math.floor(v)));
  let left = total - idx.reduce((s, i) => s + out[i], 0);
  // remainders compared to 1e-9 so float noise never decides a tie; a tie goes to the larger share, then the earlier
  const rem = (i) => Math.round((scaled[i] - out[i]) * 1e9);
  const order = [...idx].sort((a, b) => rem(b) - rem(a) || scaled[b] - scaled[a] || a - b);
  for (let k = 0; left > 0 && k < order.length; k++, left--) out[order[k]] += 1;
  return out;
}

// roundShares as "%" strings, for meters and tables.
export const shareTexts = (values, opts) => roundShares(values, opts).map((v) => (v == null ? "–" : `${v}%`));
