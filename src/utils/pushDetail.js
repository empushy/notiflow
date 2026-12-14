// The push detail (Explore > Search pushes): turns one /web/notification-text record into what the sheet shows.
// Pure, so `node --test` can import it. Kieran (2026-12-14): the old sheet printed label objects as raw text
// ("{'value': 'None', 'definition': ...}", "[object Object]"). Here every label becomes a plain-English chip or is
// dropped; a group with no chips is left out entirely (no "None" rows).

// Label groups in reading order: what the push is about, its offer, then how it sounds.
export const LABEL_GROUPS = [
  { key: "context_awareness", label: "What it is about", color: "#BAE6FD" },
  { key: "promotions", label: "Offer", color: "#FECDD3" },
  { key: "emotional_tone", label: "Tone", color: "#C7D2FE" },
  { key: "call_to_emotion", label: "Feeling it appeals to", color: "#FDE68A" },
  { key: "behavioral_triggers", label: "Nudge", color: "#BBF7D0" },
];

// Values that mean "no label" in the stored data.
const EMPTY = new Set(["", "none", "null", "n/a", "na", "no", "unknown", "other", "[object object]"]);

// Stored names that read badly as chips.
const PLAIN = {
  "limited timeframe": "Limited time",
  "limited time offer": "Limited time",
  "fomo": "Fear of missing out",
  "cta": "Call to action",
  "call to action": "Call to action",
  "social proof": "Others are buying",
  "scarcity": "Running out",
  "urgency": "Urgency",
  "personalization": "Personal",
  "personalisation": "Personal",
  "free shipping": "Free delivery",
  "bogo": "Buy one get one",
  "percentage discount": "% off",
  "percentage off": "% off",
};

// "Limited Timeframe" -> "Limited time"; "SEASONAL" -> "Seasonal"; leaves "% off" and brand-like casing alone.
export function plainLabel(v) {
  const s = String(v ?? "").replace(/[_]+/g, " ").replace(/\s+/g, " ").trim();
  const k = s.toLowerCase();
  if (PLAIN[k]) return PLAIN[k];
  if (!s) return "";
  // Title Case or ALL CAPS words -> sentence case
  if (/^([A-Z][a-z]+|[A-Z]+)( ([A-Z][a-z]+|[A-Z]+|of|and|to|the|a|in|on|for))*$/.test(s) && s.length > 2) {
    const lower = s.toLowerCase();
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  }
  return s;
}

// A label entry is a string, an object {value|label|name|type, definition, matches, spans}, or a string holding a
// Python- or JSON-style dict of the same (older API rows). Returns {value, definition, matches, spans} or null.
export function parseEntry(item) {
  if (item == null) return null;
  if (typeof item === "object" && !Array.isArray(item)) {
    const raw = item.value ?? item.label ?? item.name ?? item.type;
    // a stringified dict inside the object's value (the API's promotions fallback)
    if (typeof raw === "string" && /^\s*\{/.test(raw)) {
      const inner = parseEntry(raw);
      if (!inner) return null;
      return { ...inner, matches: inner.matches.length ? inner.matches : listOf(item.matches) };
    }
    if (typeof raw === "object" && raw) return parseEntry(raw);
    return {
      value: raw == null ? "" : String(raw),
      definition: typeof item.definition === "string" ? item.definition : "",
      matches: listOf(item.matches),
      spans: Array.isArray(item.spans) ? item.spans : null,
    };
  }
  const s = String(item).trim();
  if (/^\{[\s\S]*\}$/.test(s)) {
    try {
      return parseEntry(JSON.parse(s));
    } catch {
      /* Python repr: pull the fields out by pattern */
    }
    const field = (name) => {
      const m = s.match(new RegExp(`['"]${name}['"]\\s*:\\s*(?:'((?:[^'\\\\]|\\\\.)*)'|"((?:[^"\\\\]|\\\\.)*)"|([^,}\\]]+))`));
      return m ? (m[1] ?? m[2] ?? m[3] ?? "").trim() : "";
    };
    const value = field("value") || field("label") || field("name") || field("type");
    const ml = s.match(/['"]matches['"]\s*:\s*\[([^\]]*)\]/);
    const matches = ml ? [...ml[1].matchAll(/'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1] ?? m[2]) : [];
    return { value, definition: field("definition"), matches, spans: null };
  }
  return { value: s, definition: "", matches: [], spans: null };
}

function listOf(x) {
  return Array.isArray(x) ? x.filter((m) => typeof m === "string" && m.trim()) : [];
}

// Character spans in `text` for each match string (case-insensitive, every occurrence).
export function spansFor(text, matches) {
  const t = String(text || "").toLowerCase();
  const out = [];
  for (const m of matches || []) {
    const q = String(m || "").toLowerCase().trim();
    if (!q) continue;
    let i = t.indexOf(q);
    while (i !== -1) {
      out.push({ start: i, end: i + q.length });
      i = t.indexOf(q, i + Math.max(q.length, 1));
    }
  }
  return out.sort((a, b) => a.start - b.start || a.end - b.end);
}

function normSpans(spans) {
  return (spans || [])
    .map((s) => (Array.isArray(s) && s.length >= 2 ? { start: +s[0], end: +s[1] } : s && s.start != null ? { start: +s.start, end: +s.end } : null))
    .filter((s) => s && Number.isFinite(s.start) && Number.isFinite(s.end) && s.end > s.start)
    .sort((a, b) => a.start - b.start);
}

// Groups with their chips for one record: [{key, label, color, chips: [{value, label, definition, spans}]}].
// The offer group also reads specific_promotion_details (expiry, terms); discount_type stays internal.
export function labelGroups(n = {}) {
  const text = n.text || n.message || "";
  return LABEL_GROUPS.map((g) => {
    let items = n[g.key];
    items = Array.isArray(items) ? [...items] : items ? [items] : [];
    if (g.key === "promotions") {
      const d = n.specific_promotion_details || {};
      for (const k of ["offer_expiration", "terms_and_conditions"]) for (const e of d[k] || []) items.push(e);
    }
    const seen = new Set();
    const chips = [];
    for (const it of items) {
      const e = parseEntry(it);
      if (!e) continue;
      const label = plainLabel(e.value);
      const k = label.toLowerCase();
      if (EMPTY.has(k) || /^no (explicit|specific|clear)\b/.test(k) || seen.has(k)) continue;
      // tone words never count as an offer
      if (g.key === "promotions" && /^(excitement|anticipation|fear|anger|joy|sadness|surprise|disgust|trust)$/.test(k)) continue;
      seen.add(k);
      const spans = e.spans ? normSpans(e.spans) : spansFor(text, e.matches);
      chips.push({ value: e.value, label, definition: e.definition, spans });
    }
    return { key: g.key, label: g.label, color: g.color, chips };
  }).filter((g) => g.chips.length);
}

// "Title. Body" is stored joined. Returns the length of the title part (including the ". " joint), or 0.
export function titleLength(text) {
  const m = String(text || "").match(/^(.{2,80}?[.!?])\s+(?=\S)/);
  return m ? m[0].length : 0;
}

// Splits `text` into runs for rendering: [{text, title, mark}] where `title` is inside the title part and `mark`
// inside a highlighted span. Spans index the stored text, so the text is never rewritten here.
export function runs(text, spans = [], titleLen = 0) {
  const t = String(text || "");
  const cuts = new Set([0, t.length, Math.min(titleLen, t.length)]);
  const S = normSpans(spans).map((s) => ({ start: Math.max(0, s.start), end: Math.min(t.length, s.end) }));
  for (const s of S) {
    cuts.add(s.start);
    cuts.add(s.end);
  }
  const pts = [...cuts].filter((x) => x >= 0 && x <= t.length).sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    if (b <= a) continue;
    const piece = t.slice(a, b);
    const title = a < titleLen;
    const mark = S.some((s) => s.start <= a && s.end >= b);
    const prev = out[out.length - 1];
    if (prev && prev.title === title && prev.mark === mark) prev.text += piece;
    else out.push({ text: piece, title, mark });
  }
  return out;
}

// "Sun, 13 Dec 2026 20:00:15 GMT" (or ISO) -> Date, or null.
export function postedDate(posted) {
  if (!posted) return null;
  const d = new Date(posted);
  return Number.isNaN(d.getTime()) ? null : d;
}

// "Sun 13 Dec, 20:00" in the viewer's own time zone (Intl), plus the zone's short name when the browser gives one.
export function localWhen(posted, { locale, timeZone } = {}) {
  const d = postedDate(posted);
  if (!d) return "";
  const opts = { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZoneName: "short" };
  if (timeZone) opts.timeZone = timeZone;
  try {
    return new Intl.DateTimeFormat(locale || undefined, opts).format(d).replace(/,(?=\s\d{1,2}:)/, ",");
  } catch {
    return d.toUTCString();
  }
}

// "3 hours ago" style, coarse.
export function agoText(posted, now = Date.now()) {
  const d = postedDate(posted);
  if (!d) return "";
  const s = Math.max(0, Math.round((now - d.getTime()) / 1000));
  const unit = (n, u) => `${n} ${u}${n === 1 ? "" : "s"} ago`;
  if (s < 60) return "just now";
  if (s < 3600) return unit(Math.round(s / 60), "minute");
  if (s < 86400) return unit(Math.round(s / 3600), "hour");
  if (s < 86400 * 45) return unit(Math.round(s / 86400), "day");
  return unit(Math.round(s / (86400 * 30)), "month");
}

// Where the push came from: "Web push" for browser pushes, else the app's store category ("Shopping").
export function sourceLine(n = {}) {
  const web = n.appPackage === "com.android.chrome" || n.app === "com.android.chrome" || n.appName === "Chrome";
  if (web) return "Web push";
  return n.genre ? String(n.genre) : "";
}
