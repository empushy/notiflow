// Week pace (Kieran 2026-12-14): GET /web/explore/pace?market= or ?brand= (api services/week_pace.py).
// "So far this week (Mon–Wed): <market> is running 12% ahead of its usual pace", day-of-week adjusted, whole days to
// the API's data_to; before two whole days of the week exist, last complete week instead, with its dates. Changes
// are whole % against the usual week, never an index number or a count (decision 47: a bare "100" read like a count).
// Pure, so `node --test` can import it.

const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MINUS = "−";
const DASH = "–";

const utc = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null;
};
const dm = (d) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

// "2026-12-16" -> "Wed 16 Dec"
export function dayLabel(iso) {
  const d = utc(iso);
  return d ? `${DAY[d.getUTCDay()]} ${dm(d)}` : "";
}

// "Mon–Wed" (one day: "Mon")
export function weekdaySpan(from, to) {
  const a = utc(from), b = utc(to);
  if (!a || !b) return "";
  return a.getTime() === b.getTime() ? DAY[a.getUTCDay()] : `${DAY[a.getUTCDay()]}${DASH}${DAY[b.getUTCDay()]}`;
}

// "7–13 Dec"; across months "30 Nov–6 Dec"
export function dateSpan(from, to) {
  const a = utc(from), b = utc(to);
  if (!a || !b) return "";
  if (a.getUTCMonth() === b.getUTCMonth()) return `${a.getUTCDate()}${DASH}${dm(b)}`;
  return `${dm(a)}${DASH}${dm(b)}`;
}

// 12 -> "+12%", -8 -> "−8%", 0 -> "0%"
export function signedPct(p) {
  if (!Number.isFinite(p)) return "";
  return p > 0 ? `+${p}%` : p < 0 ? `${MINUS}${Math.abs(p)}%` : "0%";
}

// A whole-% change against the usual, in words: "on track with" (within ±10%), "12% ahead of", "12% behind".
export function paceWords(p) {
  if (!Number.isFinite(p)) return "";
  if (Math.abs(p) <= 10) return "on track with";
  return `${Math.abs(p)}% ${p > 0 ? "ahead of" : "behind"}`;
}

// An index against the usual week (100 = usual) as a change: 85 -> "−15% vs usual"; 97..103 -> "about usual".
export function indexVsUsual(index) {
  if (!Number.isFinite(index)) return "";
  const d = Math.round(index - 100);
  return Math.abs(d) <= 3 ? "about usual" : `${signedPct(d)} vs usual`;
}

// A day against the brand's average day (100 = average): 240 -> "2.4× its average day", 130 -> "+30% vs its average
// day", 92 -> "about its average day", 40 -> "−60% vs its average day". Short form for axis ticks: 0, "avg", "2×".
export function dayVsAverage(index) {
  if (!Number.isFinite(index)) return "";
  if (Math.abs(index - 100) <= 10) return "about its average day";
  if (index >= 200) return `${(index / 100).toFixed(1)}× its average day`;
  return `${signedPct(Math.round(index - 100))} vs its average day`;
}
// 320 -> "3.2×", 140 -> "+40%", 100 -> "0%" (the busiest-day figure)
export function dayShort(index) {
  if (!Number.isFinite(index)) return "–";
  return index >= 200 ? `${(index / 100).toFixed(1)}×` : signedPct(Math.round(index - 100));
}
export function dayTick(t) {
  if (t === 0) return "0";
  if (t === 100) return "avg";
  return `${t / 100}×`;
}

// Sparse brand windows (audit 2026-12-29 signed-in row 5). On a quiet brand the daily index steps by one push (a
// brand with 4 pushes in 30 days draws bars at exactly 7.5× / 15×), so the × labels plus "Days with a push" give the
// counts away. The breakdown API has no sparse flag, so the page reads it from the days themselves: the smallest
// non-zero index is (at most) one push, so sum / smallest bounds the pushes from below. Below SPARSE.minPushes, or with
// pushes on fewer than SPARSE.minActiveShare of days, the page drops the per-day chart and every × figure and keeps
// only bands. Counts never leave this function.
export const SPARSE = Object.freeze({ minPushes: 20, minActiveShare: 0.25 });
export function pushFloor(days) {
  const idx = (days || []).map((d) => Number(d?.index) || 0).filter((v) => v > 0);
  if (!idx.length) return 0;
  const unit = Math.min(...idx);
  return Math.round(idx.reduce((a, v) => a + v, 0) / unit);
}
export function isSparseWindow(data) {
  if (!data || !data.has_data) return false;
  if (Number.isFinite(data.active_day_share) && data.active_day_share < SPARSE.minActiveShare) return true;
  return pushFloor(data.days) < SPARSE.minPushes;
}
// "Days with a push" as a band, for sparse windows.
export function activeDayBand(share) {
  if (!Number.isFinite(share) || share <= 0) return "–";
  if (share < 0.25) return "Under a quarter of days";
  if (share < 0.5) return "A quarter to half of days";
  if (share < 0.75) return "Half to three quarters of days";
  return "Most days";
}

// Screen-reader label for an Explore weekly line (rows: [{week, index}] against the usual week): changes only.
export function sparkLabel(label, rows) {
  const ok = (rows || []).filter((r) => Number.isFinite(r?.index));
  if (!ok.length) return `${label}: no full weeks yet`;
  return `${label}: last ${ok.length} full weeks against its usual week; latest full week ${indexVsUsual(ok[ok.length - 1].index)}`;
}

// When the pace is for: "So far this week (Mon–Wed)" or "Last week (7–13 Dec)".
export function paceWhen(pace) {
  if (!pace) return "";
  if (pace.mode === "so_far") return `So far this week (${weekdaySpan(pace.from, pace.to)})`;
  return `Last week (${dateSpan(pace.from, pace.to)})`;
}

// The market headline.
export function paceSentence(pace, label) {
  if (!pace || !Number.isFinite(pace.pct)) return "";
  const w = paceWords(pace.pct);
  const onTrack = Math.abs(pace.pct) <= 10;
  const verb = pace.mode === "so_far" ? (onTrack ? "is" : "is running") : onTrack ? "was" : "ran";
  return `${paceWhen(pace)}: ${label} ${verb} ${w} its usual pace.`;
}

// The data cut-off, said plainly (Mongo is filled nightly, so "so far" stops at the end of the last whole day).
export function cutOff(body) {
  if (!body?.data_to) return "";
  return `Counted to the end of ${dayLabel(body.data_to)}, Irish time.`;
}

// One starred brand: big figure + small "when". New brands say when their pace starts; quiet ones say so.
export function brandPace(body) {
  if (!body) return null;
  const p = body.pace;
  if (p && Number.isFinite(p.pct)) {
    const onTrack = Math.abs(p.pct) <= 10;
    return {
      big: onTrack ? "On track" : signedPct(p.pct),
      small: p.mode === "so_far" ? "so far this week" : `last week (${dateSpan(p.from, p.to)})`,
      sentence: `${paceWhen(p)}: ${onTrack ? "on track with" : paceWords(p.pct)} its usual pace.`,
    };
  }
  if (body.status === "new") {
    const d = utc(body.ready);
    return { big: null, small: d ? `Weekly pace from ${dm(d)}` : "Weekly pace after 3 full weeks", sentence: "" };
  }
  if (body.status === "quiet") return { big: null, small: "No steady weekly rhythm", sentence: "" };
  return { big: null, small: "No weekly rhythm yet", sentence: "" };
}

// Bars for complete weeks (+ this week so far, drawn hatched). Heights against `top` (a share of the box); the
// usual week sits at `usual`. Values are ratios (1 = usual), so a −100% week is an empty bar, never negative.
export function barGeometry(weeks, pace, n = 8) {
  const full = (weeks || []).slice(-n).map((w) => ({ week: w.week, pct: w.pct, current: false }));
  const cur = pace?.mode === "so_far" && Number.isFinite(pace.pct) ? [{ week: pace.from, pct: pace.pct, current: true }] : [];
  const bars = [...full, ...cur];
  const ratios = bars.map((b) => (Number.isFinite(b.pct) ? 1 + b.pct / 100 : null));
  const top = Math.max(1.5, ...ratios.filter((r) => r != null));
  return {
    usual: 1 / top,
    bars: bars.map((b, i) => ({ ...b, h: ratios[i] == null ? null : Math.max(0.04, ratios[i] / top) })),
  };
}

// Screen-reader text for the bars, changes only.
export function barsAria(bars, label = "") {
  const done = bars.filter((b) => !b.current && Number.isFinite(b.pct));
  const cur = bars.find((b) => b.current);
  const parts = [];
  if (done.length) parts.push(`last ${done.length} full weeks against the usual week: ${done.map((b) => signedPct(b.pct)).join(", ")}`);
  if (cur) parts.push(`this week so far ${signedPct(cur.pct)}`);
  return `${label ? `${label}, ` : ""}${parts.join("; ") || "no full weeks yet"}`;
}
