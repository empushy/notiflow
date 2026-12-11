// Check page campaign type (2026-12-11; v2.1 multi-label): "Reads as:" chips (components/tools/TypeChips.jsx).
// POST /web/tools/check/type {title, body, market} -> {labels: [{label, family, display, spans}], model, status}.
// The API answers only labels the model is confident about AND that its weights file allows outward (today content,
// offer and lifecycle); the page never sees a guess or a score. The model may give 1-3 labels a push and evidence
// spans ([{field: "title"|"body", start, end, text}], UTF-16 offsets like the tagger); v1 gives one label, no spans.
// Anything but a clean answer in time -> null (the page shows nothing). The text is not stored.
import { API_URL } from "../../flags.js";

export const TYPE_TIMEOUT_MS = 2500;
const KEY_RE = /^[a-z][a-z0-9_]{1,30}$/;
const MAX_LABELS = 3;

function cleanSpan(s, title, body) {
  if (!s || (s.field !== "title" && s.field !== "body")) return null;
  const src = s.field === "title" ? title : body;
  const { start, end } = s;
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start || end > src.length) return null;
  return { field: s.field, start, end };
}

// API answer -> {labels: [{label, display, spans}], status} or null. Drops malformed labels and spans.
export function cleanType(d, title = "", body = "") {
  if (!d || typeof d !== "object" || !Array.isArray(d.labels)) return null;
  const labels = d.labels
    .filter((x) => x && KEY_RE.test(x.label || "") && typeof x.display === "string" && x.display.trim())
    .slice(0, MAX_LABELS)
    .map((x) => ({
      label: x.label,
      display: x.display.trim().slice(0, 60),
      spans: (Array.isArray(x.spans) ? x.spans : []).map((s) => cleanSpan(s, title, body)).filter(Boolean),
    }));
  return { labels, status: d.status === "warming" ? "warming" : "ok" };
}

// "Reads as: an offer push" / "Reads as: an offer push and a lifecycle push"
export function readsAs(labels) {
  const words = (labels || []).map((x) => x.display);
  if (!words.length) return "";
  const list = words.length === 1 ? words[0] : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
  return `Reads as: ${list}`;
}

// Evidence spans in the Decoder's highlight format ({field, start, end, label}); label "evidence" = SpanHighlight style.
export function evidenceSpans(labels) {
  return (labels || []).flatMap((x) => x.spans.map((s) => ({ ...s, label: "evidence" })));
}

export async function fetchType(title, body, market, { base = API_URL, fetchImpl = globalThis.fetch, timeoutMs = TYPE_TIMEOUT_MS } = {}) {
  const t = String(title || "").trim().slice(0, 300);
  const b = String(body || "").trim().slice(0, 300);
  if (!base || !fetchImpl || (!t && !b)) return null;
  const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => {
      if (ctl) ctl.abort();
      resolve(null);
    }, timeoutMs);
  });
  const ask = (async () => {
    const r = await fetchImpl(`${base}/web/tools/check/type`, {
      method: "POST",
      // text/plain keeps it a simple request (no CORS preflight); the API reads the JSON body either way
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({ title: t, body: b, market: KEY_RE.test(market || "") ? market : null }),
      signal: ctl ? ctl.signal : undefined,
    });
    return r.ok ? cleanType(await r.json(), t, b) : null;
  })().catch(() => null);
  try {
    return await Promise.race([ask, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
