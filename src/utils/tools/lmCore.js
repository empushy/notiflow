// The push tagger's browser side (decision 28). The model itself runs on the API: POST /web/tools/tag (api
// app/services/push_tagger.py: tokenizer, model, span decoding and its guards) answers {labels, spans} with spans per
// field (title/body, UTF-16 offsets), the shape of detectors.js. Here those spans become the detector Result the pages
// show (labels read only from the model's spans, as the API does), and the extra wording signals are listed. No rule
// labels are added: where the model found nothing, nothing is shown.
import { toolLabelShown } from "../validatedLabels.js";

// ---- Spans -> detector Result (detectors.js) ------------------------------------------------------------
function headlinePct(spans) {
  const ns = spans.flatMap((s) => [...s.text.matchAll(/(\d{1,2})\s?%/g)].map((m) => parseInt(m[1], 10))).filter((n) => n >= 1 && n <= 95);
  return ns.length ? Math.max(...ns) : null;
}
function offerTypeOf(disc, ship) {
  const t = disc.map((s) => s.text).join(" ");
  if (/\bbogof?\b|buy\s+(?:one|1)|\b[234]\s+for\s+[123]\b|\b1\s?\+\s?1\b|b1g1/i.test(t)) return "bogo";
  if (/%|half/i.test(t)) return "percentage";
  if (/[€£$]|\d\s?(?:eur|euro)/i.test(t)) return "flat";
  if (disc.length) return "percentage";
  if (ship.length) return "free_shipping";
  return "none";
}
const PERSONAL_KIND = (txt) =>
  /welcome\s+back|missed\s+you|see\s+you\s+back/i.test(txt)
    ? "welcome_back"
    : /\byou|your|for you|picked|recommend/i.test(txt)
      ? "their_items"
      : "first_name";
const REASONS = { first_name: "first-name greeting", welcome_back: "welcome back", their_items: "their basket, items or picks for them" };
const EVENT_NAMES = [
  ["Black Friday", /black\s*fri|\bbf\b|black\s*week/i], ["Cyber Monday", /cyber/i], ["Christmas", /christmas|xmas|festive|santa|noel|holiday/i],
  ["Boxing Day", /boxing/i], ["New Year / January sales", /new\s*year|january|jan\b/i], ["Valentine's Day", /valentine/i],
  ["Mother's Day", /mother/i], ["Father's Day", /father/i], ["Easter", /easter/i], ["Halloween", /hallowe/i],
  ["Singles' Day", /singles|11\.11/i], ["Back to school", /school/i], ["Summer sale", /summer/i],
];

const QUOTES = /^['"‘’“”]+|['"‘’“”]+$/g;
// "code: BIG50" / "Use code BIG50" / "promo code BIG50" -> "BIG50" (a model span is normally the token already)
const CODE_LEAD = /^(?:(?:use|enter|apply|redeem)\s+)?(?:(?:the|promo|discount|voucher|coupon)\s+)?(?:code)\s*[:\-–]?\s*/i;
function modelCodeToken(codes) {
  const m = codes[0];
  if (!m) return null;
  const tok = m.text.replace(QUOTES, "").replace(CODE_LEAD, "").replace(QUOTES, "");
  return tok || null;
}

// modelSpans: the API's field spans ({field, start, end, label, text, kind?, score}). Returns {labels, spans} in the
// detector Result shape (detectors.js).
// Model labels the free tools do not show (no highlight, no label, no wording line). The switch is this one line.
// curiosity: failed validation on 2026-12-10 (hub team/insights/tagger_v3_validation: recall 0 of 9 on heldout300,
// precision 0.25 / recall 0.09 on the out-of-training top-up; bar P >= 0.80, R >= 0.60). Empty the set to show it again.
export const HIDDEN_LABELS = new Set(["curiosity"]);

export function toResult(title, body, modelSpans, contract) {
  const t = String(title || "").trim(), b = String(body || "").trim();
  const src = { title: t, body: b };
  const out = [];
  for (const s of modelSpans || []) {
    if (s && HIDDEN_LABELS.has(s.label)) continue;
    // outward data contract: only validated triggers (urgency, social proof, reward), no personalised spans
    if (s && !(contract === undefined ? toolLabelShown(s.label) : toolLabelShown(s.label, contract))) continue;
    const f = src[s && s.field];
    // only spans that still point at the text on screen
    if (f == null || !(s.start >= 0 && s.end > s.start && s.end <= f.length) || f.slice(s.start, s.end) !== s.text) continue;
    out.push({ field: s.field, start: s.start, end: s.end, label: s.label, text: s.text, kind: s.kind, score: s.score });
  }
  out.sort((x, y) => (x.field === y.field ? x.start - y.start : x.field === "title" ? -1 : 1));
  const by = (l) => out.filter((x) => x.label === l);
  const disc = by("discount"), ship = by("offer"), pers = by("personalised"), codes = by("promo_code"), seas = by("seasonal");
  const kinds = new Set(pers.map((x) => x.kind));
  const reasons = ["first_name", "welcome_back", "their_items"].filter((k) => kinds.has(k)).map((k) => REASONS[k]);
  const allText = `${t} ${b}`;
  const events = [];
  for (const s of seas) {
    const e = EVENT_NAMES.find(([, re]) => re.test(s.text));
    const name = e ? e[0] : s.text.replace(/^(?:happy|merry)\s+/i, "").replace(/^\w/, (c) => c.toUpperCase());
    if (!events.includes(name)) events.push(name);
  }
  const pct = headlinePct(disc);
  return {
    labels: {
      personalised: reasons.length > 0,
      discount: disc.length > 0,
      promo_code: codes.length > 0,
      seasonal: events,
      offer_type: offerTypeOf(disc, ship),
      headline_pct: pct,
      pct_named: pct != null || disc.some((x) => /half/i.test(x.text)),
      up_to: disc.some((x) => /up\s*to/i.test(x.text)) || /up\s*to\s+(?:an?\s+)?(?:extra\s+)?\d{1,2}\s?%/i.test(allText),
      // the code token from the model's span only
      code: modelCodeToken(codes),
      personal_reasons: reasons,
      personal_hint: reasons.length === 0 && /\b(?:your|you|yours)\b/i.test(allText),
      urgency: by("urgency").length > 0,
      cta: by("cta").length > 0,
      free_shipping: ship.length > 0,
      curiosity: by("curiosity").length > 0,
      social_proof: by("social_proof").length > 0,
      reward: by("reward").length > 0,
    },
    spans: out,
  };
}

// The extra wording signals (beyond offer, code, personalised, seasonal), for a short list under the highlights: [{label, name, texts}].
export const SIGNAL_NAMES = { urgency: "Urgency", cta: "Call to action", social_proof: "Social proof", reward: "Reward", curiosity: "Curiosity" };
export function signalList(det) {
  if (!det || !Array.isArray(det.spans)) return [];
  return Object.keys(SIGNAL_NAMES)
    .map((label) => ({ label, name: SIGNAL_NAMES[label], texts: [...new Set(det.spans.filter((x) => x.label === label).map((x) => x.text))] }))
    .filter((x) => x.texts.length);
}

// Tagger labels from the API (flag VITE_FEATURE_TAGGER_API_LABELS, off by default; pushTagger.js). The API's `labels`
// replace the labels rebuilt here from span text, so the free tools read one decision, made on the API: the push
// tagger plus, where the API lists them (PUSH_TRIGGERS_V4), the trained trigger heads v4 (PREREG-TRIG-4). A trigger
// the API decided with a v4 head (labels.trigger_models) keeps its highlighted spans only when the head said yes.
export const API_LABEL_KEYS = ["personalised", "discount", "promo_code", "seasonal", "offer_type", "headline_pct", "pct_named",
  "up_to", "code", "personal_reasons", "personal_hint", "urgency", "cta", "free_shipping", "curiosity", "social_proof", "reward"];
export function withApiLabels(result, apiLabels) {
  if (!result || !apiLabels || typeof apiLabels !== "object") return result;
  const labels = { ...result.labels };
  for (const k of API_LABEL_KEYS) if (k in apiLabels) labels[k] = apiLabels[k];
  const models = apiLabels.trigger_models && typeof apiLabels.trigger_models === "object" ? apiLabels.trigger_models : {};
  const off = new Set(Object.keys(models).filter((k) => {
    const v = labels[k];
    return Array.isArray(v) ? v.length === 0 : !v;
  }));
  const spans = (result.spans || []).filter((s) => !off.has(s.label));
  return { ...result, labels: { ...labels, trigger_models: { ...models } }, spans };
}
