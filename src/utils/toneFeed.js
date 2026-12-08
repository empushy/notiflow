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

// --- Example pushes under the landing cards (Kieran, 8 Dec 2026) ----------------------------------------------------
// The API's per-week `example_notification` + `matches` for a label, newest week first, up to `n` distinct texts.
// The API does not filter these examples (only `_featured` is filtered server-side), so the same rules apply here:
// English only, no sensitive topic (this list mirrors FEATURE_BLOCKLIST in api app/utils/api_utilities.py; keep them
// in step), no web pushes relayed by a browser. The sender is never returned: the cards show the words only.
const BLOCKLIST = [
  "kill", "kills", "killed", "killing", "killer", "murder", "murders", "murdered", "murderer", "dead", "death",
  "deaths", "die", "dies", "died", "dying", "fatal", "fatally", "fatalities", "corpse", "body found", "bodies",
  "shot", "shoot", "shoots", "shooting", "shootings", "shooter", "gun", "guns", "gunman", "gunfire", "bullet",
  "bullets", "stab", "stabbed", "stabbing", "attack", "attacks", "attacked", "assault", "assaulted", "violence",
  "violent", "crime", "crimes", "criminal", "arrest", "arrested", "police", "robbery", "robbed", "theft", "kidnap",
  "kidnapped", "kidnapping", "abduct", "abducted", "hostage", "rape", "raped", "abuse", "abused", "suicide",
  "funeral", "injured", "injuries", "wounded", "blood", "bloody", "riot", "riots", "lynch", "lynched",
  "war", "wars", "warfare", "military", "missile", "missiles", "bomb", "bombs", "bombing", "blast", "explosion",
  "terror", "terrorism", "terrorist", "terrorists", "militant", "militants", "airstrike", "airstrikes", "invasion",
  "troops", "army", "ceasefire", "executes", "executed", "execution",
  "accident", "accidents", "crash", "crashes", "crashed", "collision", "derail", "derailed", "earthquake", "flood",
  "floods", "flooding", "tsunami", "cyclone", "hurricane", "tornado", "wildfire", "landslide", "disaster",
  "disasters", "tragedy", "tragic", "victim", "victims", "rescue", "stampede", "collapse", "collapsed",
  "election", "elections", "elect", "elected", "vote", "votes", "voting", "voter", "voters", "ballot", "poll",
  "polls", "politics", "political", "politician", "politicians", "party leader", "minister", "ministers",
  "president", "prime minister", "parliament", "congress", "senate", "senator", "government", "campaign trail",
  "bjp", "democrat", "democrats", "republican", "republicans", "trump", "biden", "modi", "protest", "protests",
  "cancer", "tumour", "tumor", "virus", "outbreak", "pandemic", "epidemic", "covid", "infection", "disease",
  "diseases", "heart attack", "stroke", "overdose", "poisoning", "poisoned", "hospitalised", "hospitalized",
  "symptoms", "diagnosis",
  "sex", "sexy", "sexual", "sexually", "porn", "porno", "nude", "nudes", "naked", "erotic", "xxx", "escort",
  "hookup", "onlyfans",
];
const BLOCK_RE = new RegExp(`\\b(?:${BLOCKLIST.map((w) => w.replace(/ /g, "\\s+")).join("|")})\\b`, "i");
const ENGLISH_RE = /\b(?:the|and|you|your|to|of|for|with|this|is|in|on|now|new|get|our|out|check|here|today|more|what|how|all|free)\b/i;
// Romanised Hindi function words: such texts are mixed-language, so they are not shown as English examples.
const HINGLISH_RE = /\b(?:aur|hai|hain|hoga|hogi|kab|kya|nahi|nahin|aap|aapki|aapka|apne|mein|ke liye|abhi|sirf|wala|wali)\b/i;
const BROWSERS =new Set(["chrome", "firefox", "edge", "samsung internet", "opera"]);

export function isShowable(text, appName = "") {
  const t = String(text || "").trim();
  if (!t || BROWSERS.has(String(appName).toLowerCase())) return false;
  if (BLOCK_RE.test(t) || !ENGLISH_RE.test(t) || HINGLISH_RE.test(t)) return false;
  const letters = t.match(/\p{L}/gu) || [];
  const latin = t.match(/[A-Za-z]/g) || [];
  return letters.length > 0 && latin.length / letters.length >= 0.9;
}

// The API sends `matches` as a list, or as a Python-style list string ("['Check in', 'unlock']").
export function parseMatches(m) {
  if (Array.isArray(m)) return m.map(String).filter(Boolean);
  const s = String(m || "");
  const out = [];
  for (const x of s.matchAll(/'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"/g)) {
    const v = (x[1] ?? x[2] ?? "").replace(/\\(.)/g, "$1").trim();
    if (v) out.push(v);
  }
  return out;
}

export function labelExamples(trends, label, n = 2, today = new Date()) {
  const { data } = summariseTone(trends, today);
  const seen = new Set();
  const out = [];
  for (const { date } of [...data].reverse()) {
    const v = trends?.[date]?.[label];
    // Words only: drop a leading "<app name>. " title so the card does not name the sender.
    const app = String(v?.example_appName || "").trim();
    let text = String(v?.example_notification || "").trim();
    if (app && text.toLowerCase().startsWith(`${app.toLowerCase()}. `)) text = text.slice(app.length + 2).trim();
    if (!text || seen.has(text) || !isShowable(text, v?.example_appName)) continue;
    seen.add(text);
    out.push({ text, matches: parseMatches(v?.matches) });
    if (out.length >= n) break;
  }
  return out;
}

// Split text into [{text, hit}] segments so the matched phrases can be highlighted (case-insensitive, longest first).
export function highlightParts(text, matches = []) {
  const t = String(text || "");
  const words = [...new Set(matches.map((m) => String(m).trim()).filter((m) => m.length > 1))].sort((a, b) => b.length - a.length);
  if (!words.length) return [{ text: t, hit: false }];
  const re = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  return t.split(re).filter((p) => p !== "").map((p) => ({ text: p, hit: words.some((w) => w.toLowerCase() === p.toLowerCase()) }));
}
