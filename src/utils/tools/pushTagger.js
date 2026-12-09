// The push tagger for the free tools (decision 28): our language model runs on the API (POST /web/tools/tag). The
// rules (detectors.js) answer on the page straight away; tagWithModel() then asks the API and, if it answers within
// TAG_TIMEOUT_MS, returns the refined Result (model spans + the rules' spans and readings). On an error, a 503 (model
// warming up or busy), a 429 or a timeout it returns null and the rules' result stays. The API does not store the text.
import { API_URL } from "../../flags.js";
import { rulesDetector } from "./detectors.js";
import { toResult, withRuleLabels } from "./lmCore.js";

export const TAG_TIMEOUT_MS = 2000;
export const MODEL_DETECTOR_ID = "push-tagger-1";

export async function tagWithModel(title, body, ctx = {}, { base = API_URL, fetchImpl = globalThis.fetch, timeoutMs = TAG_TIMEOUT_MS } = {}) {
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
    const r = await fetchImpl(`${base}/web/tools/tag`, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({ title: t, body: b }),
      signal: ctl ? ctl.signal : undefined,
    });
    if (!r.ok) return null;
    const d = await r.json();
    if (!d || !Array.isArray(d.spans)) return null;
    const rules = rulesDetector.detect(t, b, ctx);
    return { ...withRuleLabels(toResult(t, b, d.spans, rules.spans), rules), detector: MODEL_DETECTOR_ID };
  })().catch(() => null);
  try {
    return await Promise.race([ask, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
