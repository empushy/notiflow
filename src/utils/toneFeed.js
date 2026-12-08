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
