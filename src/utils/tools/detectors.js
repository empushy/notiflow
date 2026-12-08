// Pluggable push detectors for the free tools (Push Decoder, Grade your push).
//
// A detector is { id, name, detect(title, body, ctx) -> Result | Promise<Result> }, where
//   Result = {
//     labels: { personalised: bool, discount: bool, promo_code: bool, seasonal: [event names],
//               offer_type: "percentage"|"flat"|"bogo"|"free_shipping"|"none", headline_pct: number|null,
//               pct_named: bool, up_to: bool, code: string|null, personal_reasons: [..], personal_hint: bool },
//     spans: [{ field: "title"|"body", start, end, label, text, kind? }]   // offsets into that field
//   }
// Span labels: discount, offer (free delivery), promo_code, personalised, seasonal.
// The rules (pushSignals.js) are the baseline and the fallback: runDetector() falls back to them if the active
// detector throws, so the tools keep working client-side. A language model plugs in with setDetector().
// scoreDetector() scores any detector against detector-gold.jsonl (labels and spans).
import { pushSignals } from "./pushSignals.js";

export const SPAN_LABELS = ["discount", "offer", "promo_code", "personalised", "seasonal"];
export const BOOL_LABELS = ["personalised", "discount", "promo_code"];

export const rulesDetector = {
  id: "rules-1",
  name: "Rules",
  detect(title, body, ctx = {}) {
    const s = pushSignals(title, body, { personalisedRe: ctx.personalisedRe });
    return {
      labels: {
        personalised: s.personal.personalised,
        discount: s.discount.named,
        promo_code: s.promo.found,
        seasonal: s.events,
        offer_type: s.discount.offerType,
        headline_pct: s.discount.headlinePct,
        pct_named: s.discount.pctNamed,
        up_to: s.discount.upTo,
        code: s.promo.code,
        personal_reasons: s.personal.reasons,
        personal_hint: s.personal.hint,
      },
      spans: s.spans.map(({ field, start, end, label, text, kind }) => ({ field, start, end, label, text, kind })),
    };
  },
};

let active = rulesDetector;
export const getDetector = () => active;
export function setDetector(d) {
  active = d && typeof d.detect === "function" ? d : rulesDetector;
}

// Runs the active detector; on any error (or a malformed result) the rules answer instead.
export async function runDetector(title, body, ctx = {}) {
  if (active !== rulesDetector) {
    try {
      const r = await active.detect(title, body, ctx);
      if (r && r.labels && Array.isArray(r.spans)) return { ...r, detector: active.id };
    } catch {
      /* fall back to the rules */
    }
  }
  return { ...rulesDetector.detect(title, body, ctx), detector: rulesDetector.id };
}

// ---- Scoring against a gold set ---------------------------------------------------------------------------
// gold rows: { id, title, body, labels: {...}, spans: [{field, start, end, label, text}] }
// preds: Result per gold row (same order). Returns per-label precision/recall for the boolean labels, offer_type
// and headline_pct accuracy, and span precision/recall (exact match and any overlap, same field and label).
export function scoreDetector(gold, preds) {
  const pr = (tp, fp, fn) => ({ tp, fp, fn, precision: tp + fp ? tp / (tp + fp) : null, recall: tp + fn ? tp / (tp + fn) : null });
  const labels = {};
  for (const k of BOOL_LABELS) {
    let tp = 0, fp = 0, fn = 0;
    gold.forEach((g, i) => {
      const e = !!g.labels[k], p = !!(preds[i] && preds[i].labels[k]);
      if (e && p) tp++;
      else if (p) fp++;
      else if (e) fn++;
    });
    labels[k] = pr(tp, fp, fn);
  }
  let typeOk = 0, pctOk = 0;
  gold.forEach((g, i) => {
    const p = (preds[i] && preds[i].labels) || {};
    if ((p.offer_type || "none") === (g.labels.offer_type || "none")) typeOk++;
    if ((p.headline_pct ?? null) === (g.labels.headline_pct ?? null)) pctOk++;
  });
  const spanScore = (match) => {
    let tp = 0, fp = 0, fn = 0;
    gold.forEach((g, i) => {
      const ps = (preds[i] && preds[i].spans) || [];
      const used = new Set();
      for (const gs of g.spans) {
        const j = ps.findIndex((p, k) => !used.has(k) && p.field === gs.field && p.label === gs.label && match(p, gs));
        if (j >= 0) {
          used.add(j);
          tp++;
        } else fn++;
      }
      fp += ps.length - used.size;
    });
    return pr(tp, fp, fn);
  };
  return {
    n: gold.length,
    labels,
    offer_type_accuracy: gold.length ? typeOk / gold.length : null,
    headline_pct_accuracy: gold.length ? pctOk / gold.length : null,
    spans_exact: spanScore((p, g) => p.start === g.start && p.end === g.end),
    spans_overlap: spanScore((p, g) => p.start < g.end && p.end > g.start),
  };
}

// Splits one field's text into segments for highlighting: [{text, labels: [..]}], labels [] = plain text.
// Overlapping spans with different labels give a segment with several labels.
export function spanSegments(text, spans) {
  const s = String(text || "");
  const cuts = new Set([0, s.length]);
  (spans || []).forEach((x) => {
    cuts.add(Math.max(0, Math.min(s.length, x.start)));
    cuts.add(Math.max(0, Math.min(s.length, x.end)));
  });
  const pts = [...cuts].sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1];
    if (a === b) continue;
    const labels = [...new Set((spans || []).filter((x) => x.start <= a && x.end >= b).map((x) => x.label))];
    const last = out[out.length - 1];
    if (last && last.labels.join() === labels.join()) last.text += s.slice(a, b);
    else out.push({ text: s.slice(a, b), labels });
  }
  return out;
}

// Parses JSONL text (one gold row per line, blank lines and # comments skipped).
export const parseJsonl = (txt) =>
  String(txt)
    .split(/\r?\n/)
    .filter((l) => l.trim() && !l.trim().startsWith("#"))
    .map((l) => JSON.parse(l));
