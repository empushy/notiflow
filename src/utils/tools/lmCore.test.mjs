// Unit tests for the push tagger's browser side (decision 28: the model runs on the API). No network: fetch is faked.
// Tokenizer, model and span guards are tested in the api repo (tests/test_push_tagger.py).
import test from "node:test";
import assert from "node:assert/strict";
import { HIDDEN_LABELS, signalList, toResult, withRuleLabels } from "./lmCore.js";
import { tagWithModel, MODEL_DETECTOR_ID } from "./pushTagger.js";
import { rulesDetector } from "./detectors.js";

const T = "Merry Christmas", B = "Hi Aoife, welcome back. Enjoy a 50% sale in store today. Use 'xmas'";
const span = (field, src, text, label, kind) => {
  const start = src.indexOf(text);
  return { field, start, end: start + text.length, label, text, score: 0.9, ...(kind ? { kind } : {}) };
};
// what the API answers for Kieran's case B (with a neutral name)
const API_SPANS = [
  span("title", T, "Merry Christmas", "seasonal"),
  span("body", B, "Hi Aoife", "personalised", "first_name"),
  span("body", B, "welcome back", "personalised", "welcome_back"),
  span("body", B, "50% sale", "discount"),
  span("body", B, "today", "urgency"),
  span("body", B, "xmas", "promo_code"),
];

test("toResult: API field spans + rule spans -> the detector Result", () => {
  const rules = rulesDetector.detect(T, B);
  const r = withRuleLabels(toResult(T, B, API_SPANS, rules.spans), rules);
  assert.ok(r.labels.personalised && r.labels.discount && r.labels.promo_code && r.labels.urgency);
  assert.equal(r.labels.code, "xmas");
  assert.equal(r.labels.headline_pct, 50);
  assert.deepEqual(r.labels.seasonal, ["Christmas"]);
  assert.deepEqual(r.labels.personal_reasons, ["first-name greeting", "welcome back"]);
  // the model's code span "xmas" wins over a rule span on the same words; spans are in title-then-body order
  assert.equal(r.spans.filter((s) => s.label === "promo_code").length, 1);
  assert.equal(r.spans[0].field, "title");
});

test("toResult ignores spans that don't point at the text on screen", () => {
  const bad = [{ field: "body", start: 0, end: 4, label: "discount", text: "nope", score: 1 }, { field: "x", start: 0, end: 1, label: "cta", text: "M" }];
  assert.deepEqual(toResult(T, B, bad).spans, []);
});

test("signalList lists only the extra wording signals", () => {
  const det = { spans: [{ label: "urgency", text: "today" }, { label: "discount", text: "50% off" }, { label: "urgency", text: "today" }] };
  assert.deepEqual(signalList(det), [{ label: "urgency", name: "Urgency", texts: ["today"] }]);
});

const reply = (status, body) => async () => ({ ok: status === 200, status, json: async () => body });

test("tagWithModel: a good answer is merged with the rules", async () => {
  let sent;
  const fetchImpl = async (url, init) => {
    sent = { url, init };
    return reply(200, { labels: {}, spans: API_SPANS })();
  };
  const r = await tagWithModel(` ${T} `, B, {}, { base: "https://api.example", fetchImpl });
  assert.equal(r.detector, MODEL_DETECTOR_ID);
  assert.equal(r.labels.code, "xmas");
  assert.equal(sent.url, "https://api.example/web/tools/tag");
  assert.equal(sent.init.method, "POST");
  assert.deepEqual(JSON.parse(sent.init.body), { title: T, body: B }); // trimmed, nothing else sent
});

test("tagWithModel: 503, 429, error, bad JSON, no API or empty push -> null (rules stay)", async () => {
  const o = (fetchImpl) => ({ base: "https://api.example", fetchImpl });
  assert.equal(await tagWithModel(T, B, {}, o(reply(503, { error: "warming" }))), null);
  assert.equal(await tagWithModel(T, B, {}, o(reply(429, { error: "slow down" }))), null);
  assert.equal(await tagWithModel(T, B, {}, o(async () => { throw new Error("offline"); })), null);
  assert.equal(await tagWithModel(T, B, {}, o(reply(200, { nope: 1 }))), null);
  assert.equal(await tagWithModel(T, B, {}, { base: "", fetchImpl: reply(200, { spans: API_SPANS }) }), null);
  assert.equal(await tagWithModel(" ", "", {}, o(reply(200, { spans: API_SPANS }))), null);
});

test("tagWithModel: gives up after the timeout and aborts the request", async () => {
  let aborted = false;
  const fetchImpl = (url, init) =>
    new Promise((resolve) => {
      init.signal.addEventListener("abort", () => (aborted = true));
      setTimeout(() => resolve({ ok: true, status: 200, json: async () => ({ spans: API_SPANS }) }), 500);
    });
  const t0 = Date.now();
  const r = await tagWithModel(T, B, {}, { base: "https://api.example", fetchImpl, timeoutMs: 50 });
  assert.equal(r, null);
  assert.ok(Date.now() - t0 < 400);
  assert.ok(aborted);
});

test("code token: a rule span is the whole phrase, so the rules' own token is used ('code: BIG50' -> BIG50)", async () => {
  for (const [t, b, want] of [
    ["Weekend deal", "Shop now with code: BIG50 for 50% off", "BIG50"],
    ["", "Use code TOMORROW at checkout", "TOMORROW"],
  ]) {
    // the model found no code (as on the held-out set); the shipped result must still give the token only
    const r = await tagWithModel(t, b, {}, { base: "https://api.example", fetchImpl: reply(200, { spans: [] }) });
    assert.equal(r.labels.code, want);
    assert.ok(r.spans.some((s) => s.label === "promo_code" && s.rule)); // the rule's highlight stays
  }
  // a model span that carries the lead-in is cut to the token too
  const b = "Enter code: SAVE10 today";
  const r = toResult("", b, [span("body", b, "code: SAVE10", "promo_code")]);
  assert.equal(r.labels.code, "SAVE10");
});

test("hidden labels (curiosity) are dropped: no span, no label, no wording line", () => {
  assert.ok(HIDDEN_LABELS.has("curiosity"));
  const b = "Psst... something special is waiting. Double points this weekend";
  const r = toResult("", b, [span("body", b, "Psst", "curiosity"), span("body", b, "Double points", "reward")]);
  assert.equal(r.labels.curiosity, false);
  assert.equal(r.spans.some((x) => x.label === "curiosity"), false);
  assert.equal(r.labels.reward, true);
  assert.deepEqual(signalList(r).map((x) => x.label), ["reward"]);
});
