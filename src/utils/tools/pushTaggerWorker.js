// Web Worker: runs the push tagger (a small transformer, ONNX, int8) in the visitor's browser. Nothing leaves the page:
// the model, vocabulary and ONNX Runtime are static files from /tools/models/, and text only travels between this
// worker and the page. Messages: {type: "load"} -> {type: "ready", ms} | {type: "error"};
// {type: "tag", id, text} -> {type: "tagged", id, spans} | {type: "error", id}.
import { loadVocab, runTagger } from "./lmCore.js";

const BASE = "/tools/models/";
let ready = null;

async function load() {
  const t0 = performance.now();
  const meta = await (await fetch(`${BASE}push-tagger.json`)).json();
  // ONNX Runtime Web is served as static files (MIT licence, public/tools/models/ort/), so it never enters the app bundle.
  const ort = await import(/* @vite-ignore */ `${BASE}ort/ort.wasm.min.mjs`);
  ort.env.wasm.wasmPaths = `${BASE}ort/`;
  ort.env.wasm.numThreads = 1;
  const [vocabTxt, modelBuf] = await Promise.all([
    fetch(`${BASE}${meta.vocab}`).then((r) => r.text()),
    fetch(`${BASE}${meta.model}`).then((r) => {
      // Not deployed (no build token, decision 27): the SPA fallback answers with the HTML page instead.
      if (!r.ok || /text\/html/.test(r.headers.get("content-type") || "")) throw new Error(`model not available (${r.status})`);
      return r.arrayBuffer();
    }),
  ]);
  const session = await ort.InferenceSession.create(modelBuf, { executionProviders: ["wasm"] });
  return { ort, session, meta, vocab: loadVocab(vocabTxt), ms: Math.round(performance.now() - t0) };
}

self.onmessage = async (e) => {
  const m = e.data || {};
  try {
    if (!ready) ready = load();
    const M = await ready;
    if (m.type === "load") self.postMessage({ type: "ready", ms: M.ms, version: M.meta.version });
    else if (m.type === "tag") self.postMessage({ type: "tagged", id: m.id, spans: await runTagger(M.ort, M.session, M.meta, M.vocab, String(m.text || "")) });
  } catch (err) {
    ready = null;
    self.postMessage({ type: "error", id: m.id, message: String((err && err.message) || err) });
  }
};
