// Axis helpers for the Explore > Tone trend chart (decision 33, K1). Pure, so `node --test` can import them.

// One x tick per calendar month: the first week (timestamp, UTC) that starts in each month. Never two ticks with the
// same month name, which is what the old "Nov Nov Dec" axis did.
export function monthTicks(times) {
  const seen = new Set();
  const out = [];
  for (const t of [...(times || [])].filter(Number.isFinite).sort((a, b) => a - b)) {
    const d = new Date(t);
    const key = `${d.getUTCFullYear()}-${d.getUTCMonth()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(t);
  }
  return out;
}

// x ticks for the trend: one per month when the data spans 3+ months, otherwise one per week (short spans would
// otherwise show a single lone month name). Returns the tick timestamps and whether they are week ticks.
export function trendTicks(times) {
  const months = monthTicks(times);
  if (months.length >= 3) return { ticks: months, weekly: false };
  const all = [...new Set((times || []).filter(Number.isFinite))].sort((a, b) => a - b);
  return { ticks: all, weekly: true };
}

// y ticks for a share (0-1): 0 to a round top just above the max, 3 to 5 ticks, steps of 5/10/20/25%.
export function niceShareTicks(max) {
  const m = Number.isFinite(max) && max > 0 ? Math.min(max, 1) : 0.05;
  const steps = [0.01, 0.02, 0.05, 0.1, 0.2, 0.25];
  const step = steps.find((s) => Math.ceil(m / s - 1e-9) <= 4) || 0.25;
  const top = Math.min(1, Math.ceil(m / step - 1e-9) * step);
  const ticks = [];
  for (let v = 0; v <= top + 1e-9; v += step) ticks.push(Math.round(v * 1000) / 1000);
  if (ticks.length < 2) ticks.push(step);
  return ticks;
}
