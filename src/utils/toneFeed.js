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
// The API's examples for a label, up to `n` distinct texts. The API filters them (api_utilities example_ok,
// landing_examples); the same rules apply here as a backstop: English only, no sensitive topic (this list mirrors FEATURE_BLOCKLIST in api app/utils/api_utilities.py; keep them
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
  "punch", "punched", "punches", "slap", "slapped", "slaps", "beaten", "beat up", "fight", "fights",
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

// Words only, no sender: a leading "<app name>. " or one-word "<Channel>. " title is dropped.
export function stripSender(text, appName = "") {
  let t = String(text || "").trim();
  const app = String(appName || "").trim();
  if (app && t.toLowerCase().startsWith(`${app.toLowerCase()}. `)) t = t.slice(app.length + 2).trim();
  const m = t.match(/^(\S+)\.\s+(\S.*)$/s);
  if (m && /^\p{Lu}/u.test(m[1]) && !COMMON.has(m[1].toLowerCase())) t = m[2].trim();
  return t;
}

// Generic pushes only (coordinator, 8 Dec 2026): drop a text that names an app, brand, show or person in its words.
// A capitalised word after the start of a sentence that is not a common word counts as a name ("Come back to
// Chatdi", "The Simpsons"). The API ranks examples by the same rule (api_utilities names_brand / landing_generic /
// LANDING_COMMON: keep them in step), so the first examples it sends normally pass here.
const COMMON = new Set(`a about after again all alert alerts an and app are arrivals at available back be best big
bonus but buy by can chance chapter chapters check claim collection come daily day days deal deals delivery discover
don't drop edition ends ending episode episodes eps exclusive extra fast find for free fresh friday from get gift
gifts go great happy has have here hot hour hours how i in inside is it it's its join just last left like limited
live look love me member members miss more most monday new news next no not now of off offer offers ok on one only
open or order our out perspective play points price prices ready read reminder reward rewards sale save season see
shipping shop soon special start stock story sunday that the their this time tip tips to today tonight top try
tuesday unlock up update us vip wait waiting watch we week weekend weekly what when who why will win with yes you
your you're black cyber christmas xmas holiday holidays halloween easter year thursday wednesday saturday january
february march april may june july august september october november december`.split(/\s+/));

export function namesBrand(text, appName = "") {
  const t = String(text || "");
  const app = String(appName || "").trim();
  if (app.length >= 3 && t.toLowerCase().includes(app.toLowerCase())) return true;
  for (const sentence of t.split(/[.!?:]\s+|\s+[-–—|]\s+/)) {
    const words = sentence.trim().split(/\s+/).slice(1);
    for (const w of words) {
      const clean = w.replace(/^[^\p{L}]+|[^\p{L}']+$/gu, "");
      if (/^\p{Lu}/u.test(clean) && !COMMON.has(clean.toLowerCase())) return true;
    }
  }
  return false;
}

// Every card shows an example (Kieran, 8 Dec 2026). The landing bundle (/web/tone-feed) sends `_examples[label]`:
// already checked server-side (English, not sensitive, not a browser push), generic ones first, sender stripped.
// The rules above stay as a backstop; if they drop every API example, the first API example is shown anyway (it
// passed the server's safety checks), so a card is never empty while the API has one. The older per-tab response
// has only per-week examples (newest week first), with the same fallback.
export function labelExamples(trends, label, n = 2, today = new Date()) {
  const api = trends?._examples?.[label];
  if (Array.isArray(api)) {
    const all = api.filter((e) => String(e?.text || "").trim()).map((e) => ({ text: String(e.text).trim(), matches: parseMatches(e.matches) }));
    const kept = all.filter((e) => isShowable(e.text) && !namesBrand(e.text));
    return (kept.length ? kept : all.filter((e) => !BLOCK_RE.test(e.text)).slice(0, 1)).slice(0, n);
  }
  const { data } = summariseTone(trends, today);
  const seen = new Set();
  const out = [];
  let spare = null;
  for (const { date } of [...data].reverse()) {
    const v = trends?.[date]?.[label];
    const cands = Array.isArray(v?.examples) && v.examples.length
      ? v.examples.map((e) => [e.text, e.appName])
      : [[v?.example_notification, v?.example_appName]];
    for (const [raw, app] of cands) {
      const text = stripSender(raw, app);
      if (!text || seen.has(text)) continue;
      if (!isShowable(text, app)) continue;
      spare ||= { text, matches: parseMatches(v?.matches) };
      if (namesBrand(text, app)) continue;
      seen.add(text);
      out.push({ text, matches: parseMatches(v?.matches) });
      if (out.length >= n) return out;
    }
  }
  return out.length || !spare ? out : [spare];
}

// Split text into [{text, hit}] segments so the matched phrases can be highlighted (case-insensitive, longest first).
export function highlightParts(text, matches = []) {
  const t = String(text || "");
  const words = [...new Set(matches.map((m) => String(m).trim()).filter((m) => m.length > 1))].sort((a, b) => b.length - a.length);
  if (!words.length) return [{ text: t, hit: false }];
  const re = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  return t.split(re).filter((p) => p !== "").map((p) => ({ text: p, hit: words.some((w) => w.toLowerCase() === p.toLowerCase()) }));
}
