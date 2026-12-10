// Explore v2 (decision 33 follow-up; insights spec 2026-12-10): filters in the URL, the /web/explore/* calls and
// small formatters. Pure except the fetch helpers, so `node --test` can import it.

export const WINDOW_LABEL = { "2w": "Last 2 weeks", "4w": "Last 4 weeks", "8w": "Last 8 weeks" };
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// Filters <-> URL (?market=&window=&compare=): links and shared views reproduce the same view.
export function readFilters(search, meta) {
  const q = new URLSearchParams(search || "");
  const windows = meta?.windows || {};
  const def = meta?.default_window || "8w";
  const window = windows[q.get("window")] ? q.get("window") : def;
  const markets = (windows[window]?.markets || []).map((m) => m.key);
  const m = (q.get("market") || "all").toLowerCase();
  return { market: markets.includes(m) ? m : "all", window, compare: q.get("compare") !== "off" };
}

export function writeFilters(f, meta) {
  const q = new URLSearchParams();
  if (f.market && f.market !== "all") q.set("market", f.market);
  if (f.window && f.window !== (meta?.default_window || "8w")) q.set("window", f.window);
  if (f.compare === false) q.set("compare", "off");
  const s = q.toString();
  return s ? `?${s}` : "";
}

export function marketLabel(meta, window, key) {
  if (!key || key === "all") return "All markets";
  return (meta?.windows?.[window]?.markets || []).find((m) => m.key === key)?.label || key;
}

// Lower-case market name for headings ("When shopping & beauty apps push").
export function marketNoun(label) {
  return label === "All markets" ? "apps" : `${label.toLowerCase()} apps`;
}

export const pct = (x, d = 0) => (x == null ? "–" : `${(x * 100).toFixed(d)}%`);
export const hh = (h) => (h == null ? "–" : `${String(h).padStart(2, "0")}:00`);

// Difference in percentage points, signed ("+4 pts"), or null when either side is missing.
export function deltaPts(now, before) {
  if (now == null || before == null) return null;
  const d = Math.round((now - before) * 100);
  if (d === 0) return "same";
  return `${d > 0 ? "+" : "−"}${Math.abs(d)} pts`;
}

// Sparkline path for the weekly index (withheld weeks are gaps). Returns [{d, last:{x,y}}] segments.
export function sparkSegments(rows, width = 120, height = 28, pad = 3) {
  const vals = (rows || []).map((r) => (Number.isFinite(r?.index) ? r.index : null));
  const ok = vals.filter((v) => v != null);
  if (!ok.length) return { segments: [], last: null };
  const lo = Math.min(...ok, 100), hi = Math.max(...ok, 100);
  const x = (i) => pad + (i * (width - 2 * pad)) / Math.max(1, vals.length - 1);
  const y = (v) => (hi === lo ? height / 2 : pad + ((hi - v) * (height - 2 * pad)) / (hi - lo));
  const segments = [];
  let cur = [];
  vals.forEach((v, i) => {
    if (v == null) {
      if (cur.length) segments.push(cur);
      cur = [];
    } else cur.push([x(i), y(v)]);
  });
  if (cur.length) segments.push(cur);
  const li = vals.map((v, i) => (v == null ? -1 : i)).filter((i) => i >= 0).pop();
  return {
    segments: segments.map((s) => s.map(([a, b], j) => `${j ? "L" : "M"}${a.toFixed(1)},${b.toFixed(1)}`).join(" ")),
    last: { x: x(li), y: y(vals[li]) },
    base: y(100),
  };
}

// Stored push text is "title. body"; when the title already ends in ! ? … : or . the join left "goals!. Next" or
// "sale.. Shop". Drop the extra full stop (a real "..." is kept).
export function cleanJoin(s) {
  return String(s || "")
    .replace(/([!?…:])\.(?=\s|$)/g, "$1")
    .replace(/([^.])\.\.(?=\s|$)/g, "$1.");
}

// The heat-map ramp: bins 0..4 from the builder (50/70/85/95th percentiles), one hue light -> dark.
export const HEAT_RAMP = ["#fdf2f8", "#fbcfe8", "#f472b6", "#db2777", "#9d174d"];
export const HEAT_LEGEND = ["quiet", "", "", "", "busiest"];

export async function fetchExplore(apiUrl, path, params = {}, { token, fetchImpl = globalThis.fetch } = {}) {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== ""));
  const url = `${apiUrl}/web/explore/${path}${q.toString() ? `?${q}` : ""}`;
  const r = await fetchImpl(url, token ? { headers: { Authorization: `Bearer ${token}` } } : undefined);
  if (!r.ok) throw new Error(`explore ${path} ${r.status}`);
  return r.json();
}

let metaMemo = null;
export function loadMeta(apiUrl, opts) {
  if (!metaMemo) metaMemo = fetchExplore(apiUrl, "meta", {}, opts).catch((e) => ((metaMemo = null), Promise.reject(e)));
  return metaMemo;
}
export function _resetExploreCache() {
  metaMemo = null;
}
