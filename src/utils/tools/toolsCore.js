// Shared logic for the free tools under /tools. Client-side only: nothing a visitor types leaves the browser.
// The only requests the tools make are
//   - GET of the aggregate data files in /tools/data/ (built by insights: no push text, no brand names),
//   - POST /api/count {e: "<tool>"}: an anonymous use count (one per page view, never the text),
//   - POST /api/recap-signup: only if the visitor types an email into the optional recap form.
import { useEffect, useState } from "react";

export const TOOLS = [
  { key: "decoder", href: "/tools/decoder", name: "Push Decoder", blurb: "Paste a push. Our model reads the offer type and discount." },
  { key: "preview", href: "/tools/preview", name: "Preview & truncation check", blurb: "See where iOS and Android cut your push off." },
  { key: "grade", href: "/tools/grade", name: "Grade your push", blurb: "Length, emoji, offer and send time against retail pushes." },
  { key: "send-times", href: "/tools/send-times", name: "When do retail apps push?", blurb: "Send hour by weekday heatmap, with the quiet slots." },
  { key: "calendar", href: "/tools/calendar", name: "Retail push calendar", blurb: "Key retail moments and how early apps start pushing. Add to your calendar." },
  { key: "emoji", href: "/tools/emoji", name: "Emoji check", blurb: "Which of your emoji are common or rare in retail pushes." },
];

// ---- Formatting ---------------------------------------------------------------------------------
export const pct = (x) => Math.round(x * 100);
export function pctText(x) {
  const p = x * 100;
  if (p > 0 && p < 0.1) return "under 0.1%";
  if (p < 10) return p.toFixed(1).replace(/\.0$/, "") + "%";
  return Math.round(p) + "%";
}
export const hh = (h) => (h < 10 ? "0" : "") + h + ":00";

const hasFlag = (name) => typeof window !== "undefined" && new RegExp(`[?&]${name}\\b`).test(window.location.search);
export const isDemo = () => hasFlag("demo");
export const isSelfTest = () => hasFlag("selftest");
export const prefersReducedMotion = () =>
  typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Focus a result and scroll it into view: smooth, unless the visitor prefers reduced motion (or it's a ?demo run).
export function reveal(node) {
  if (!node) return;
  node.focus({ preventScroll: true });
  node.scrollIntoView({ behavior: isDemo() || prefersReducedMotion() ? "auto" : "smooth", block: "start" });
}

// ---- Data -------------------------------------------------------------------------------------------
// /tools/data/<name>: aggregate files built by insights (copies of their outreach exports).
export async function loadData(name) {
  const url = `/tools/data/${name}`;
  const r = await fetch(url, { cache: "no-cache" });
  if (!r.ok) throw new Error(`${url} ${r.status}`);
  if ((r.headers.get("content-type") || "").includes("html")) throw new Error(`${url} not json`); // SPA fallback page
  return r.json();
}

// Loads one or more data files. Returns {data, error}; data is null until everything loaded.
export function useToolData(loader) {
  const [state, setState] = useState({ data: null, error: null });
  useEffect(() => {
    let live = true;
    loader()
      .then((data) => live && setState({ data, error: null }))
      .catch((error) => live && setState({ data: null, error }));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return state;
}

// The standard directional note under every result. Never prints a count of pushes or apps (KNOWN A3).
export function directional({ verb = "based on", what = "retail pushes", period, note } = {}) {
  return (
    `Directional only: ${verb} ${what} tracked by NotiFlow` +
    `${period ? ` (${period})` : ""}. ` +
    (note || "Brands segment and personalise sends, so treat this as directional, not any brand's full schedule.")
  );
}

// Data-file notes mix reader-facing caveats with schema notes for developers ("share = ...", "Rows are ...").
// Keep only the reader-facing sentences.
export function publicNote(note) {
  if (!note) return "";
  return String(note)
    .replace(/\.\s+(?=[A-Z])/g, ".\n")
    .split("\n")
    .filter((s) => !/\s=\s|^(Rows|Columns|Keys) are|_[a-z]+|\bnull\b/.test(s))
    .join(" ");
}

// ---- Anonymous use counter (one per page view, best effort) -------------------------------------------
const counted = new Set();
export function count(e) {
  if (counted.has(e) || isDemo() || isSelfTest()) return;
  counted.add(e);
  try {
    // A plain string beacon goes as text/plain; /api/count parses string bodies.
    const payload = JSON.stringify({ e });
    if (!(navigator.sendBeacon && navigator.sendBeacon("/api/count", payload))) {
      fetch("/api/count", { method: "POST", headers: { "Content-Type": "application/json" }, body: payload, keepalive: true });
    }
  } catch {
    /* counting is best effort */
  }
}

// ---- Benchmarks + shared push features (every tool counts the same way) ----------------------------------
// Reads /tools/data/benchmarks.json, a copy of insights' outreach/grade/benchmarks.json (schema version 1).
// normalise() is the only place that knows the file's shape. The regexes come from the file (regex_js) so the
// pages count exactly what insights counted.
const FALLBACK_RE = {
  pct: "(\\d{1,2})\\s?%",
  up_to: "up\\s*to\\s+(?:an?\\s+)?(?:extra\\s+)?\\d{1,2}\\s?%",
  emoji: "\\p{Extended_Pictographic}",
  personalised: "\\byour (cart|basket|bag|wishlist)\\b|picked for you|just for you",
};
function mkRe(src, key, flags) {
  try {
    return new RegExp(src || FALLBACK_RE[key], flags);
  } catch {
    return new RegExp(FALLBACK_RE[key], flags);
  }
}

function normalise(raw) {
  const m = raw.metrics || {}, rx = raw.regex_js || {}, src = raw.sources || {};
  const periods = [];
  if (src.archive && src.archive.label) periods.push(src.archive.label);
  if (src.live && src.live.label) periods.push(src.live.label);
  return {
    period: periods.join(" and "),
    caveat: raw.caveat || "",
    synthetic: !!raw.synthetic,
    chars: m.chars || null,
    share: {
      emoji: m.emoji ? m.emoji.share_any : null,
      discount_named: m.discount_named ? m.discount_named.share : null,
      up_to: m.up_to ? m.up_to.share : null,
      personalised: m.personalised ? m.personalised.share : null,
    },
    hours: m.send_hour && m.send_hour.share && m.send_hour.share.length === 24 ? m.send_hour.share : null,
    busiest: m.send_hour ? m.send_hour.busiest : null,
    re: {
      pct: mkRe(rx.pct, "pct", "gi"),
      upTo: mkRe(rx.up_to, "up_to", "gi"),
      emoji: mkRe(rx.emoji, "emoji", "u"),
      personalised: mkRe(rx.personalised, "personalised", "i"),
    },
  };
}

const MONEY_RE = /[€£$]\s?\d|\d\s?(?:€|eur\b|euro)/i;
const OFFER_WORD_RE = /\b(sale|off|discount|deal|deals|offer|offers|promo|code|voucher|save|savings|reduced)\b/i;
// A promo code: "code SAVE20", "use code: XMAS", "promo code BF25". The code itself must look like a code
// (3-15 capitals/digits), so "code red" or "dress code" don't count. Case-sensitive on purpose.
const PROMO_RE = /\b(?:[Cc]ode|CODE|[Cc]oupon|[Vv]oucher)\s*:?\s*["'“]?([A-Z0-9][A-Z0-9-]{2,14})\b/;

function pctMatches(re, text) {
  const out = [];
  re.lastIndex = 0;
  let mt;
  while ((mt = re.exec(text)) !== null) {
    const num = parseInt(mt[1] || mt[2] || "", 10);
    if (num >= 5 && num <= 90) out.push(num);
    if (mt[0] === "") re.lastIndex++;
  }
  return out;
}

// "chars" as defined by insights: title, then ' ' if it ends in . ! ? … : else '. ', then body.
const joined = (title, body) => (title && body ? title + (/[.!?…:]$/.test(title) ? " " : ". ") + body : title || body);

export const bench = {
  normalise,
  load: () => loadData("benchmarks.json").then(normalise),
  // Share (0-1) of benchmark pushes with length <= c, from the cumulative table.
  le(C, c) {
    if (c < 0) return 0;
    const cdf = (C && C.cdf_le) || [];
    if (!cdf.length) return null;
    return cdf[Math.min(c, cdf.length - 1)];
  },
  pctile: (C, k) => (C && C.percentiles ? C.percentiles[k] : null),
  joined,
  features(B, title, body) {
    const text = joined(title, body);
    const clean = text.replace(/[\uFE0F\u200D]/g, "");
    B.re.upTo.lastIndex = 0;
    const upTo = B.re.upTo.test(text);
    const pcts = pctMatches(B.re.pct, text);
    return {
      chars: Array.from(text).length,
      hasTitle: title.length > 0,
      emoji: B.re.emoji.test(clean),
      discountNamed: pcts.length > 0,
      headlinePct: pcts.length ? Math.max(...pcts) : null,
      upTo,
      plainNum: pctMatches(B.re.pct, text.replace(B.re.upTo, " ")).length > 0 || MONEY_RE.test(text),
      money: MONEY_RE.test(text),
      offerWord: OFFER_WORD_RE.test(text),
      personalised: B.re.personalised.test(text),
      promoCode: PROMO_RE.test(text),
    };
  },
};

// ---- Seasonal events named in a text (decoder fallback when the model file has no `events`) -------------
export const EVENTS_RE = [
  ["Black Friday", /\bblack\s*friday\b|\bbf\s?(sale|deals?)\b/i],
  ["Cyber Monday", /\bcyber\s*(monday|week)\b/i],
  ["Singles Day", /\bsingles'?\s*day\b|\b11\.11\b/i],
  ["Green Monday", /\bgreen\s*monday\b/i],
  ["Christmas", /\b(christmas|xmas|festive|holiday gifts?)\b/i],
  ["Boxing Day", /\bboxing\s*day\b/i],
  ["New Year / January sales", /\bnew\s*year\b|\bjanuary\s*sales?\b/i],
  ["Valentine's Day", /\bvalentine'?s?\b/i],
  ["Mother's Day", /\bmother'?s\s*day\b|\bmothering\s*sunday\b/i],
  ["Father's Day", /\bfather'?s\s*day\b/i],
  ["Easter", /\beaster\b/i],
  ["Halloween", /\bhalloween\b/i],
  ["Back to school", /\bback\s*to\s*school\b/i],
  ["Summer sale", /\bsummer\s*sale\b/i],
];
export const eventsIn = (text) => EVENTS_RE.filter((e) => e[1].test(text)).map((e) => e[0]);
