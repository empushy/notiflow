#!/usr/bin/env node
// Checks the browser decoder inference (src/utils/tools/decoderCore.js) against the model's own test_vectors, and
// audits the vocabulary for tokens that look personal (emails, handles, long numbers, code-like strings).
//   node scripts/tools/check_decoder.js [public/tools/data/decoder-model.json]
// Exit code 1 if any test vector fails.
// scripts/tools/fixtures/sklearn-decoder-fixture.json is a tiny model trained with real scikit-learn on made-up
// sentences (make_sklearn_fixture.py); passing it shows the JS matches sklearn's TfidfVectorizer + LogisticRegression:
//   node scripts/tools/check_decoder.js scripts/tools/fixtures/sklearn-decoder-fixture.json
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { selfTest, tokenize } from "../../src/utils/tools/decoderCore.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const file = process.argv[2] || path.join(here, "../../public/tools/data/decoder-model.json");
const model = JSON.parse(fs.readFileSync(file, "utf8"));
const res = selfTest(model, 1e-3);
console.log(`${path.basename(file)} version ${model.version}: ${res.passed}/${res.total} test-vector checks pass`);
res.failures.slice(0, 20).forEach((f) => console.log("  FAIL", JSON.stringify(f)));

// If the vectors list the expected in-vocabulary terms, check the tokenizer gives exactly those.
let termFails = 0;
(model.test_vectors || []).forEach((t, i) => {
  if (!t.terms) return;
  const got = [...new Set(tokenize(t.text, model.tokenizer).filter((x) => model.vocab[x] != null))].sort();
  if (JSON.stringify(got) !== JSON.stringify([...t.terms].sort())) {
    termFails++;
    console.log("  TERMS DIFFER", i, got.join("|"));
  }
});
if (termFails) res.failures.push({ terms: termFails });

const size = fs.statSync(file).size;
const terms = Object.keys(model.vocab || {});
console.log(`size ${(size / 1024).toFixed(0)} KB, ${terms.length} terms, models: ${Object.keys(model.models || {}).join(", ")}`);
const suspicious = terms.filter(
  (t) =>
    /@|https?|www|\.com\b/.test(t) || // emails, links
    /\d{4,}/.test(t) || // long numbers (order ids, phone numbers)
    /^(?=.*\d)(?=.*[a-z])[a-z0-9]{5,}$/.test(t) // letter+digit tokens such as save20, xmas25 (promo codes)
);
console.log(`vocab audit: ${suspicious.length} code-like or contact-like terms` + (suspicious.length ? ": " + suspicious.slice(0, 40).join(", ") : ""));
process.exit(res.failures.length ? 1 : 0);
