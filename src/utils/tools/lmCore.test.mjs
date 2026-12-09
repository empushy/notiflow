// Unit tests for the push tagger's pure logic (no model needed). The model itself: scripts/tools/check_tagger.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { decodeSpans, joinFields, loadVocab, signalList, toResult, windows, wordpiece } from "./lmCore.js";

const V = loadVocab(["[PAD]", "[UNK]", "[CLS]", "[SEP]", "hi", "ao", "##ife", ",", "50", "%", "sale", "today", "use", "'", "xm", "##as", "."].join("\n"));

test("wordpiece: lowercases, splits punctuation, keeps UTF-16 offsets", () => {
  const r = wordpiece(V, "Hi Aoife, 50% sale 🎄 today");
  assert.deepEqual(r.ids, [4, 5, 6, 7, 8, 9, 10, 1, 11]);
  assert.deepEqual(r.offsets[1], [3, 5]);
  assert.deepEqual(r.offsets[2], [5, 8]);
  assert.deepEqual(r.offsets[7], [19, 21]); // emoji is 2 UTF-16 units, [UNK]
  assert.deepEqual(r.cont, [false, false, true, false, false, false, false, false, false]);
});

test("windows cover long inputs with overlap", () => {
  assert.deepEqual(windows(10, 64, 16), [[0, 10]]);
  const w = windows(130, 64, 16);
  assert.equal(w[0][0], 0);
  assert.equal(w[w.length - 1][1], 130);
  for (let i = 1; i < w.length; i++) assert.ok(w[i][0] < w[i - 1][1]);
});

test("joinFields matches the training format", () => {
  assert.equal(joinFields("Merry Christmas", "Hi").text, "Merry Christmas. Hi");
  assert.equal(joinFields("Sale!", "Hi").text, "Sale! Hi");
  assert.equal(joinFields("", "Hi").text, "Hi");
});

test("decodeSpans + toResult map spans back to title and message", () => {
  const tags = ["O", "B-seasonal", "I-seasonal", "B-personalised", "I-personalised", "B-promo_code", "I-promo_code"];
  const t = "Xmas", b = "Hi Aoife, use 'xmas'";
  const text = joinFields(t, b).text; // "Xmas. Hi Aoife, use 'xmas'"
  const V2 = loadVocab(["[PAD]", "[UNK]", "[CLS]", "[SEP]", "xm", "##as", ".", "hi", "ao", "##ife", ",", "use", "'"].join("\n"));
  const pieces = wordpiece(V2, text);
  // xm ##as . hi ao ##ife , use ' xm ##as '
  const want = [1, 2, 0, 3, 4, 4, 0, 0, 0, 5, 6, 0];
  const probs = want.map((k) => tags.map((_, j) => (j === k ? 0.9 : 0.1 / 6)));
  const spans = decodeSpans(text, pieces, probs, tags);
  const r = toResult(t, b, spans);
  assert.deepEqual(r.spans.map((s) => [s.field, s.label, s.text]), [
    ["title", "seasonal", "Xmas"], ["body", "personalised", "Hi Aoife"], ["body", "promo_code", "xmas"],
  ]);
  assert.equal(r.labels.code, "xmas");
  assert.deepEqual(r.labels.personal_reasons, ["first-name greeting"]);
  assert.deepEqual(r.labels.seasonal, ["Christmas"]);
});

test("signalList lists only the extra wording signals", () => {
  const det = { spans: [{ label: "urgency", text: "today" }, { label: "discount", text: "50% off" }, { label: "urgency", text: "today" }] };
  assert.deepEqual(signalList(det), [{ label: "urgency", name: "Urgency", texts: ["today"] }]);
});
