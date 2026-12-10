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
  // brand: a slug (the API checks it is a listed brand); one brand overlays its figures on its market
  const b = (q.get("brand") || "").toLowerCase();
  return { market: markets.includes(m) ? m : "all", window, compare: q.get("compare") !== "off", brand: /^[a-z0-9-]{1,80}$/.test(b) ? b : "" };
}

export function writeFilters(f, meta) {
  const q = new URLSearchParams();
  if (f.market && f.market !== "all") q.set("market", f.market);
  if (f.window && f.window !== (meta?.default_window || "8w")) q.set("window", f.window);
  if (f.compare === false) q.set("compare", "off");
  if (f.brand) q.set("brand", f.brand);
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

// ---------------------------------------------------------------- step 3: brands, compare, rankings
// The picker list from /web/explore/brands as BrandCombobox wants it ({name, slug, market label}); memoized.
let brandsMemo = null;
export function loadExploreBrands(apiUrl, meta, opts) {
  if (!brandsMemo)
    brandsMemo = fetchExplore(apiUrl, "brands", {}, opts).catch((e) => ((brandsMemo = null), Promise.reject(e)));
  return brandsMemo.then((r) => toPicker(r.brands, meta));
}
export function toPicker(brands, meta) {
  const labels = Object.fromEntries((meta?.windows?.[meta?.default_window || "8w"]?.markets || []).map((m) => [m.key, m.label]));
  return (brands || []).map((b) => ({ name: b.name, slug: b.key, market: labels[b.market] || "Other apps", icon: b.icon, marketKey: b.market }));
}
export function _resetBrandsMemo() {
  brandsMemo = null;
}

// Metrics shared by the brand strip and Compare: [key, label, format, kind]. kind "share" draws a meter.
export const BRAND_METRICS = [
  ["per_day", "Pushes per day", (v) => (v == null ? "–" : v.toFixed(1)), "rate"],
  ["emoji", "Pushes with an emoji", (v) => pct(v), "share"],
  ["offer", "Name a price, % off or code", (v) => pct(v), "share"],
  ["question", "Ask a question", (v) => pct(v), "share"],
  ["offer_depth", "Typical % off named", (v) => (v == null ? "–" : `${Math.round(v)}%`), "rate"],
  ["peak_hour", "Busiest hour", (v) => hh(v), "hour"],
  ["hour_consistency", "Within an hour of it", (v) => pct(v), "share"],
  ["quiet_share", "Sent 23:00 to 07:00", (v) => pct(v), "share"],
  ["chars", "Typical length", (v) => (v == null ? "–" : `${v} chars`), "rate"],
];

// A ranking value as text, by the unit the builder gives it.
export function rankValue(unit, row) {
  const v = row?.value;
  if (v == null) return "–";
  if (unit === "share") return pct(v);
  if (unit === "pct_off") return `${v}% off`;
  if (unit === "per_day") return `${Number(v).toFixed(1)} a day`;
  if (unit === "date") {
    const d = new Date(`${v}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
    return row.by ? `by ${d}` : d;
  }
  return String(v);
}

// Download the paid CSV export (needs the token; the API answers 403 to everyone else).
export async function downloadRankingsCsv(apiUrl, params, token, fetchImpl = globalThis.fetch) {
  const q = new URLSearchParams(params);
  const r = await fetchImpl(`${apiUrl}/web/explore/rankings.csv?${q}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) throw new Error(`rankings.csv ${r.status}`);
  const blob = await r.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `notiflow-rankings-${params.market || "all"}-${params.window || "8w"}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
