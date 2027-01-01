// Unit tests for the push tagger's browser side (decision 28: the model runs on the API). No network: fetch is faked.
// Tokenizer, model and span guards are tested in the api repo (tests/test_push_tagger.py).
import test from "node:test";
import assert from "node:assert/strict";
import { HIDDEN_LABELS, signalList, toResult } from "./lmCore.js";
import { tagWithModel, MODEL_DETECTOR_ID } from "./pushTagger.js";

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

test("toResult: API field spans -> the detector Result (model spans only)", () => {
  const r = toResult(T, B, API_SPANS, false);          // data contract off: every model span
  assert.ok(r.labels.personalised && r.labels.discount && r.labels.promo_code && r.labels.urgency);
  assert.equal(r.labels.code, "xmas");
  assert.equal(r.labels.headline_pct, 50);
  assert.deepEqual(r.labels.seasonal, ["Christmas"]);
  assert.deepEqual(r.labels.personal_reasons, ["first-name greeting", "welcome back"]);
  // only the model's spans, in title-then-body order; no rule span is added
  assert.equal(r.spans.length, API_SPANS.length);
  assert.ok(r.spans.every((s) => !s.rule));
  assert.equal(r.spans[0].field, "title");
});

test("toResult with the data contract (default): validated triggers only (seasonal v4 kept), no personalised", () => {
  const r = toResult(T, B, API_SPANS);
  assert.deepEqual(r.spans.map((s) => s.label).sort(), ["discount", "promo_code", "seasonal", "urgency"]);
  assert.equal(r.labels.personalised, false);
  assert.deepEqual(r.labels.seasonal, ["Christmas"]);
  assert.ok(r.labels.urgency && r.labels.discount);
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

test("tagWithModel: a good answer gives the model's Result", async () => {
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

test("tagWithModel: 503, 429, error, bad JSON, no API or empty push -> null (model unavailable)", async () => {
  const o = (fetchImpl) => ({ base: "https://api.example", fetchImpl, retryMs: 10 });
  assert.equal(await tagWithModel(T, B, {}, o(reply(503, { error: "warming" }))), null);
  assert.equal(await tagWithModel(T, B, {}, o(reply(429, { error: "slow down" }))), null);
  assert.equal(await tagWithModel(T, B, {}, o(async () => { throw new Error("offline"); })), null);
  assert.equal(await tagWithModel(T, B, {}, o(reply(200, { nope: 1 }))), null);
  assert.equal(await tagWithModel(T, B, {}, { base: "", fetchImpl: reply(200, { spans: API_SPANS }) }), null);
  assert.equal(await tagWithModel(" ", "", {}, o(reply(200, { spans: API_SPANS }))), null);
});

test("tagWithModel: a 503 while the model loads is asked once more, then answers", async () => {
  let calls = 0;
  const fetchImpl = async () => (++calls === 1 ? reply(503, { error: "warming" })() : reply(200, { spans: API_SPANS })());
  const r = await tagWithModel(T, B, {}, { base: "https://api.example", fetchImpl, retryMs: 10 });
  assert.equal(calls, 2);
  assert.equal(r.detector, MODEL_DETECTOR_ID);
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

test("no rule labels: where the model finds nothing, nothing is shown (no code, %, offer type or spans)", async () => {
  for (const [t, b] of [
    ["Weekend deal", "Shop now with code: BIG50 for 50% off"],
    ["", "Use code TOMORROW at checkout"],
  ]) {
    const r = await tagWithModel(t, b, {}, { base: "https://api.example", fetchImpl: reply(200, { spans: [] }) });
    assert.equal(r.labels.code, null);
    assert.equal(r.labels.promo_code, false);
    assert.equal(r.labels.headline_pct, null);
    assert.equal(r.labels.offer_type, "none");
    assert.deepEqual(r.spans, []);
  }
  // the model's own %: the headline reads from its span, not from a rule over the whole text
  const b2 = "Up to 70% off, plus 10% extra";
  const r2 = toResult("", b2, [span("body", b2, "10% extra", "discount")]);
  assert.equal(r2.labels.headline_pct, 10);
});

test("code token: a model span that carries the lead-in is cut to the token", () => {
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

// ---- API labels (VITE_FEATURE_TAGGER_API_LABELS; trigger heads v4) ----------------------------------------
import { withApiLabels } from "./lmCore.js";
test("withApiLabels: API labels win; a v4 trigger the head said no to loses its spans", () => {
  const res = { labels: { personalised: true, seasonal: [], curiosity: false, discount: true },
    spans: [{ field: "body", start: 0, end: 2, label: "personalised", text: "Hi" }, { field: "body", start: 3, end: 6, label: "discount", text: "10%" }] };
  const out = withApiLabels(res, { personalised: false, seasonal: ["Seasonal moment"], curiosity: true, trigger_models: { personalised: "m", seasonal: "m" } });
  assert.equal(out.labels.personalised, false);
  assert.deepEqual(out.labels.seasonal, ["Seasonal moment"]);
  assert.equal(out.labels.curiosity, true);
  assert.equal(out.labels.discount, true);
  assert.deepEqual(out.spans.map((s) => s.label), ["discount"]);
});
test("withApiLabels: no API labels = unchanged", () => {
  const res = { labels: { personalised: true }, spans: [] };
  assert.equal(withApiLabels(res, null), res);
});
