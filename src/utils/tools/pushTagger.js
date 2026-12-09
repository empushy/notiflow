// The push tagger as a detector (detectors.js interface). Loads lazily in a Web Worker, only on the tool pages; until
// it is ready (or if it fails) the rules answer. Text is tagged inside the browser and never sent anywhere.
import { rulesDetector, setDetector } from "./detectors.js";
import { joinFields, toResult, withRuleLabels } from "./lmCore.js";

let worker = null;
let loading = null;
let seq = 0;
const pending = new Map();

function start() {
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    try {
      worker = new Worker(new URL("./pushTaggerWorker.js", import.meta.url), { type: "module" });
    } catch (e) {
      reject(e);
      return;
    }
    worker.onmessage = (e) => {
      const m = e.data || {};
      if (m.type === "ready") resolve(m);
      else if (m.type === "tagged" && pending.has(m.id)) {
        pending.get(m.id).resolve(m.spans);
        pending.delete(m.id);
      } else if (m.type === "error") {
        if (m.id != null && pending.has(m.id)) {
          pending.get(m.id).reject(new Error(m.message));
          pending.delete(m.id);
        } else reject(new Error(m.message));
      }
    };
    worker.onerror = (e) => reject(new Error(e.message || "worker error"));
    worker.postMessage({ type: "load" });
  });
  loading.catch(() => {
    if (worker) worker.terminate();
    worker = null;
  });
  return loading;
}

function tagText(text) {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    worker.postMessage({ type: "tag", id, text });
    setTimeout(() => {
      if (pending.has(id)) {
        pending.delete(id);
        reject(new Error("timeout"));
      }
    }, 10000);
  });
}

export const modelDetector = {
  id: "push-tagger-1",
  name: "Push tagger (in-browser model)",
  async detect(title, body, ctx = {}) {
    await start();
    const { text } = joinFields(title, body);
    const spans = await tagText(text);
    // Model spans first; the rules add what the model missed (they are high precision on offers, codes, names and
    // events), and their exact reading of the headline % and offer type wins.
    const rules = rulesDetector.detect(title, body, ctx);
    return withRuleLabels(toResult(title, body, spans, rules.spans), rules);
  },
};

// Starts the model download; resolves {ms, version} once the model is the active detector, rejects (rules stay) on failure.
export function activateTagger() {
  return start().then((m) => {
    setDetector(modelDetector);
    return m;
  });
}
