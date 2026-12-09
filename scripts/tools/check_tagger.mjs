// Checks the in-browser push tagger in Node with the same code and runtime the browser uses (lmCore.js +
// the vendored onnxruntime-web in public/tools/models/ort):
//   1. tokenizer + logits parity with Python onnxruntime on the exported test vectors
//      (scripts/tools/fixtures/push-tagger-vectors.json, written by the training repo's export_onnx.py),
//   2. the reported cases (title/message -> spans) come out right.
//   node scripts/tools/check_tagger.mjs [MODEL_DIR [VECTORS.json]]   (defaults: public/tools/models, the fixture)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadVocab, runTagger, toResult, joinFields, wordpiece } from "../../src/utils/tools/lmCore.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const RUNTIME = path.join(ROOT, "public/tools/models");
const MODELS = process.argv[2] ? path.resolve(process.argv[2]) : RUNTIME;
const ort = await import(pathToFileURL(path.join(RUNTIME, "ort/ort.wasm.min.mjs")).href);
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = pathToFileURL(path.join(RUNTIME, "ort/")).href;

const meta = JSON.parse(fs.readFileSync(path.join(MODELS, "push-tagger.json"), "utf8"));
if (!fs.existsSync(path.join(MODELS, meta.model))) {
  // decision 27: the model is not in git; scripts/fetch_model.mjs downloads it (needs MODEL_RELEASE_TOKEN)
  console.log(`check_tagger: SKIPPED, ${meta.model} not present (run node scripts/fetch_model.mjs)`);
  process.exit(0);
}
const vocab = loadVocab(fs.readFileSync(path.join(MODELS, meta.vocab), "utf8"));
const session = await ort.InferenceSession.create(fs.readFileSync(path.join(MODELS, meta.model)));
const vectors = JSON.parse(fs.readFileSync(process.argv[3] || path.join(ROOT, "scripts/tools/fixtures/push-tagger-vectors.json"), "utf8"));

let pass = 0, fail = 0;
const check = (ok, what) => {
  if (ok) pass++;
  else {
    fail++;
    console.log("FAIL", what);
  }
};

// 1. parity
const parity = [];
for (const v of vectors) {
  const ids = [vocab.get("[CLS]"), ...wordpiece(vocab, v.text).ids, vocab.get("[SEP]")];
  check(JSON.stringify(ids) === JSON.stringify(v.ids), `token ids: ${v.text}`);
  const raw = [];
  await runTagger(ort, session, meta, vocab, v.text, raw);
  const L = raw[0].logits, n = meta.tags.length;
  // int8 kernels differ slightly between onnxruntime's native CPU build and its WebAssembly build, so parity is: the
  // same tag for every token and probabilities within 0.05 (raw logits are reported).
  const sm = (row) => {
    const m = Math.max(...row), ex = row.map((x) => Math.exp(x - m)), z = ex.reduce((a, c) => a + c, 0);
    return ex.map((x) => x / z);
  };
  let maxDiff = 0, maxP = 0, argOk = true;
  for (let i = 0; i < v.ids.length; i++) {
    const js = Array.from(L.subarray(i * n, (i + 1) * n)), pj = sm(js), pp = sm(v.logits[i]);
    let best = 0;
    for (let k = 0; k < n; k++) {
      maxDiff = Math.max(maxDiff, Math.abs(js[k] - v.logits[i][k]));
      maxP = Math.max(maxP, Math.abs(pj[k] - pp[k]));
      if (js[k] > js[best]) best = k;
    }
    if (best !== v.argmax[i]) argOk = false;
  }
  check(maxP < 0.05 && argOk, `parity (tags ${argOk ? "same" : "DIFFERENT"}, max prob diff ${maxP.toFixed(4)}, max logit diff ${maxDiff.toFixed(3)}): ${v.text}`);
  parity.push({ text: v.text, tags_same: argOk, max_prob_diff: +maxP.toFixed(4), max_logit_diff: +maxDiff.toFixed(3) });
}

// 2. reported cases
async function tag(title, body) {
  return toResult(title, body, await runTagger(ort, session, meta, vocab, joinFields(title, body).text));
}
const has = (r, label, text, field) =>
  r.spans.some((s) => s.label === label && (!field || s.field === field) && s.text.toLowerCase().includes(text.toLowerCase()));
const exact = (r, label, text) => r.spans.some((s) => s.label === label && s.text === text);

const A = await tag("Merry Christmas", "Hi Aoife, welcome back. Enjoy a 50% sale in store today.");
check(has(A, "seasonal", "Christmas", "title"), "A: seasonal 'Merry Christmas'");
check(has(A, "personalised", "Hi Aoife", "body"), "A: personalised 'Hi Aoife'");
check(has(A, "personalised", "welcome back", "body"), "A: personalised 'welcome back'");
check(has(A, "discount", "50% sale", "body"), "A: discount '50% sale'");
check(has(A, "urgency", "today", "body"), "A: urgency 'today'");
check(A.labels.personalised && A.labels.discount && A.labels.headline_pct === 50 && !A.labels.promo_code, "A: labels");
const Bc = await tag("Merry Christmas", "Hi Aoife, welcome back. Enjoy a 50% sale in store today. Use 'xmas'");
check(exact(Bc, "promo_code", "xmas"), "B: promo code span is exactly 'xmas'");
check(Bc.labels.promo_code && Bc.labels.code === "xmas", "B: labels.code = xmas");
const C = await tag("Your weekly edit is here", "New coats and boots just landed.");
check(!C.labels.discount && !C.labels.promo_code && !C.labels.personalised, "C: plain push has no offer, code or name");
const D = await tag("Hi there", "Dress code: festive. See you at the party");
check(!D.labels.personalised && !D.labels.promo_code, "D: 'Hi there' is not a name, 'Dress code' is not a promo code");

console.log(`${pass}/${pass + fail} checks pass (model ${meta.version})`);
console.log("parity:", parity.map((p) => `${p.tags_same ? "same tags" : "DIFF"} dp=${p.max_prob_diff}`).join("; "));
for (const [k, r] of Object.entries({ A, B: Bc, C, D })) console.log(k, r.spans.map((s) => `${s.label}:"${s.text}"`).join(" "));
process.exit(fail ? 1 : 0);
