// Shared logic for the free tools under /tools. The only requests the tools make are
//   - GET of the aggregate data files in /tools/data/ (built by insights: no push text, no brand names),
//   - POST /api/count {e: "<tool>"}: an anonymous use count (one per page view, never the text),
//   - POST /api/recap-signup: only if the visitor types an email into the optional recap form,
//   - Push Decoder and Grade only: POST {title, body} to the API's /web/tools/tag (our language model, decision 28).
//     The API keeps no text: no log, no store; it counts checks and timings only.
import { useEffect, useState } from "react";
import { EVENTS_RE, eventsIn } from "./pushSignals.js";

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
// Personalisation, discounts, promo codes and seasonal events come from the push tagger's Result (pushTagger.js),
// shared with the decoder. The % / "up to" / money / emoji counts here are the benchmark's own counting (regex_js), so
// a push is compared like for like with benchmarks.json.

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
  // det: the model's detector Result (pushTagger.js). Without one, no model labels are read (no rule fallback).
  features(B, title, body, det) {
    const text = joined(title, body);
    const clean = text.replace(/[\uFE0F\u200D]/g, "");
    B.re.upTo.lastIndex = 0;
    const upTo = B.re.upTo.test(text);
    const pcts = pctMatches(B.re.pct, text);
    const r = det || { labels: {}, spans: [] };
    const L = r.labels;
    const headline = Math.max(pcts.length ? Math.max(...pcts) : 0, L.headline_pct || 0);
    return {
      chars: Array.from(text).length,
      hasTitle: title.length > 0,
      emoji: B.re.emoji.test(clean),
      // any named discount (% off or sale, money off, half price, buy one get one); pctNamed is the % kind only
      discountNamed: pcts.length > 0 || !!L.discount,
      pctNamed: pcts.length > 0 || !!L.pct_named,
      headlinePct: headline || null,
      upTo: upTo || !!L.up_to,
      plainNum:
        pctMatches(B.re.pct, text.replace(B.re.upTo, " ")).length > 0 || (!!L.pct_named && !L.up_to) || MONEY_RE.test(text),
      money: MONEY_RE.test(text),
      offerWord: OFFER_WORD_RE.test(text),
      question: /\?/.test(text),
      personalised: !!L.personalised,
      personalReasons: L.personal_reasons || [],
      personalHint: !!L.personal_hint,
      promoCode: !!L.promo_code,
      code: L.code || null,
      events: L.seasonal || [],
      discountInfo: { named: !!L.discount, offerType: L.offer_type || "none" },
      spans: r.spans || [],
    };
  },
};

// ---- Seasonal events named in a text: one list, in pushSignals.js, for every tool -----------------------
export { EVENTS_RE, eventsIn };
