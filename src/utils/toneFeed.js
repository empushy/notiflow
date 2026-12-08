// Tone feed preview (landing + /home). The API (/web/emotional-tone-trends) returns, per "%Y-W%U" week, the top
// labels of one tab with their SHARE of that week's tagged labels (0-1), never a count (decision 9, 2026-12-08:
// every tab is a public preview; full data is for paid plans).
// summariseTone() turns that into chart rows (weekly share per label) and one card per label:
//   share = the label's mean weekly share over the weeks in view (a week without the label counts as 0),
//   avg_intensity = share-weighted mean intensity, example = the newest example push.
import { weekStart } from "./tonePeriod.js";

const NO_LABEL = new Set(["", "none", "absent", "unknown"]);

export function summariseTone(trends, today = new Date()) {
  const day = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  const thisWeek = new Date(day.getTime() - day.getUTCDay() * 86400000);   // Sunday, like %U
  const weeks = Object.keys(trends || {})
    .filter((w) => weekStart(w) && weekStart(w) < thisWeek)                 // never the partial current week
    .sort((a, b) => weekStart(a) - weekStart(b));
  const stats = {};
  const data = weeks.map((date) => {
    const row = { date };
    Object.entries(trends[date] || {}).forEach(([label, v]) => {
      if (NO_LABEL.has(String(label || "").toLowerCase())) return;
      const share = Number(v?.share) || 0;
      row[label] = share;
      const s = (stats[label] ||= { sum: 0, wsum: 0 });
      s.sum += share;
      s.wsum += share * (Number(v?.avg_intensity) || 0);
      if (!s.example_posted || new Date(v.example_posted) > new Date(s.example_posted)) {
        Object.assign(s, {
          example_notification: v.example_notification,
          example_appName: v.example_appName,
          example_icon: v.example_icon,
          example_posted: v.example_posted,
          matches: v.matches || [],
        });
      }
    });
    return row;
  });
  Object.values(stats).forEach((s) => {
    s.share = weeks.length ? s.sum / weeks.length : 0;
    s.avg_intensity = (s.sum > 0 ? s.wsum / s.sum : 0).toFixed(2);
  });
  const labels = Object.keys(stats).sort((a, b) => stats[b].share - stats[a].share || a.localeCompare(b));
  return { data, labels, stats };
}

// SVG polyline points for a small sparkline: values spread over the width, scaled to [min, max] of the series
// (a flat series sits mid-height). No axis, no ticks.
export function sparkPoints(values, width = 120, height = 32, pad = 2) {
  const v = (values || []).map((x) => Number(x) || 0);
  if (!v.length) return "";
  const lo = Math.min(...v);
  const hi = Math.max(...v);
  const step = v.length > 1 ? (width - 2 * pad) / (v.length - 1) : 0;
  const y = (x) => (hi === lo ? height / 2 : pad + (1 - (x - lo) / (hi - lo)) * (height - 2 * pad));
  return v.map((x, i) => `${+(pad + i * step).toFixed(1)},${+y(x).toFixed(1)}`).join(" ");
}

// The top `n` labels with their share and weekly series (0 where a week lacks the label), for the landing preview.
export function topLabels(summary, n = 3) {
  const { data = [], labels = [], stats = {} } = summary || {};
  return labels.slice(0, n).map((label) => ({
    label,
    share: stats[label]?.share || 0,
    series: data.map((row) => row[label] || 0),
  }));
}

// "just now", "5m ago", "3h ago", "2d ago", "3w ago", "4mo ago", "1y ago" for a push's posted time (Date, ISO or the
// API's RFC 1123 string). "" when the time is missing or unparseable.
export function relativeTime(posted, now = new Date()) {
  const t = posted instanceof Date ? posted : new Date(posted);
  if (!posted || Number.isNaN(t.getTime())) return "";
  const m = Math.max(0, Math.floor((now - t) / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  if (d < 30) return `${Math.floor(d / 7)}w ago`;
  if (d < 365) return `${Math.floor(d / 30)}mo ago`;
  return `${Math.floor(d / 365)}y ago`;
}
