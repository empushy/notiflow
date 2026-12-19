// Masked spans in live pushes (UX round 2, 2026-12-19). The API's live_guard replaces personal details with
// placeholders ([email] [link] [phone] [number] [code] [amount] [name]) before a push reaches the strip. The card draws
// each placeholder as a quiet "…" chip instead of the bracketed word, and the landing / Watch strip skips pushes that
// carry more than one, which read as broken however they are drawn.
export const MASK_RE = /\[(?:email|link|phone|number|code|amount|name)\]/g;
export const MASK_TITLE = "Hidden to protect personal details";

export const maskCount = (text) => (String(text || "").match(MASK_RE) || []).length;

// "Order [number] is on its way" -> [{text: "Order "}, {masked: true}, {text: " is on its way"}]
export function maskParts(text) {
  const t = String(text || "");
  const out = [];
  let last = 0;
  for (const m of t.matchAll(MASK_RE)) {
    if (m.index > last) out.push({ text: t.slice(last, m.index) });
    out.push({ masked: true });
    last = m.index + m[0].length;
  }
  if (last < t.length) out.push({ text: t.slice(last) });
  return out;
}

// The strip asks for a few extra pushes and keeps the first `limit` with at most one placeholder.
export const STRIP_MAX_MASKS = 1;
export const stripPushes = (rows, limit) => (rows || []).filter((p) => maskCount(p.text) <= STRIP_MAX_MASKS).slice(0, limit);
// The API caps ?limit= at 10.
export const stripAsk = (limit) => Math.min(10, limit + 4);
