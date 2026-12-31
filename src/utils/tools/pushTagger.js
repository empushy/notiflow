// The push tagger for the free tools (decision 28): our language model runs on the API (POST /web/tools/tag).
// tagWithModel() asks the API and, if it answers within TAG_TIMEOUT_MS, returns the Result built from the model's spans
// only. On an error, a 503 (model warming up or busy), a 429 or a timeout it returns null and the page says the model is
// unavailable (no rule-based fallback). The API does not store the text.
import { API_URL, TAGGER_API_LABELS } from "../../flags.js";
import { toResult, withApiLabels } from "./lmCore.js";

// the page waits for this answer (no rules shown meanwhile), so allow for a slow first check after the API wakes
export const TAG_TIMEOUT_MS = 6000;
export const MODEL_DETECTOR_ID = "push-tagger-1";

// A 503 (model still loading after the API woke, or busy) is asked once more after retryMs, inside the same timeout.
export async function tagWithModel(title, body, ctx = {}, { base = API_URL, fetchImpl = globalThis.fetch, timeoutMs = TAG_TIMEOUT_MS, retryMs = 1500, useApiLabels = TAGGER_API_LABELS } = {}) {
  const t = String(title || "").trim(), b = String(body || "").trim();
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
    // text/plain keeps this a simple request (no CORS preflight round trip); the API reads the JSON body either way
    const post = () =>
      fetchImpl(`${base}/web/tools/tag`, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({ title: t, body: b }),
        signal: ctl ? ctl.signal : undefined,
      });
    let r = await post();
    if (r.status === 503) {
      await new Promise((resolve) => setTimeout(resolve, retryMs));
      r = await post();
    }
    if (!r.ok) return null;
    const d = await r.json();
    if (!d || !Array.isArray(d.spans)) return null;
    const res = toResult(t, b, d.spans);
    // flag off (default): labels rebuilt from the spans as before; on: the API's own labels (incl. trigger heads v4)
    return { ...(useApiLabels && d.labels ? withApiLabels(res, d.labels) : res), detector: MODEL_DETECTOR_ID };
  })().catch(() => null);
  try {
    return await Promise.race([ask, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
