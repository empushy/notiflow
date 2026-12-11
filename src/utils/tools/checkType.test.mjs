// Check campaign type (2026-12-11): the answer is cleaned, worded and highlighted; no network (fetch faked).
// What the model may show is decided by the API from the weights file (api tests/test_campaign_wiring.py).
import test from "node:test";
import assert from "node:assert/strict";
import { cleanType, evidenceSpans, fetchType, readsAs } from "./checkType.js";

const ok = (body) => async () => ({ ok: true, json: async () => body });

test("cleanType keeps worded labels, drops malformed ones and bad spans", () => {
  const d = cleanType(
    {
      status: "ok",
      labels: [
        { label: "offer", display: "an offer push", spans: [{ field: "body", start: 0, end: 3, text: "50%" }, { field: "body", start: 5, end: 99 }] },
        { label: "Bad Key", display: "x" },
        { label: "lifecycle" },
      ],
    },
    "Sale",
    "50% off coats",
  );
  assert.deepEqual(d, { status: "ok", labels: [{ label: "offer", display: "an offer push", spans: [{ field: "body", start: 0, end: 3 }] }] });
  assert.equal(cleanType({ labels: "offer" }), null);
  assert.equal(cleanType(null), null);
});

test("readsAs words one or more labels; nothing when none", () => {
  assert.equal(readsAs([{ display: "an offer push" }]), "Reads as: an offer push");
  assert.equal(readsAs([{ display: "an offer push" }, { display: "a lifecycle push" }]), "Reads as: an offer push and a lifecycle push");
  assert.equal(readsAs([]), "");
});

test("evidence spans use the Decoder highlight format", () => {
  assert.deepEqual(evidenceSpans([{ spans: [{ field: "title", start: 0, end: 4 }] }]), [{ field: "title", start: 0, end: 4, label: "evidence" }]);
});

test("fetchType posts title, body and a valid market only; failures are null", async () => {
  let sent;
  const f = async (url, init) => {
    sent = { url, body: JSON.parse(init.body), type: init.headers["Content-Type"] };
    return { ok: true, json: async () => ({ status: "ok", labels: [{ label: "content", display: "a content push", spans: [] }] }) };
  };
  const d = await fetchType(" Breaking ", "Storm warning", "news", { base: "http://api", fetchImpl: f });
  assert.equal(sent.url, "http://api/web/tools/check/type");
  assert.deepEqual(sent.body, { title: "Breaking", body: "Storm warning", market: "news" });
  assert.equal(sent.type, "text/plain");
  assert.equal(d.labels[0].label, "content");
  await fetchType("a", "b", "all markets!", { base: "http://api", fetchImpl: f });
  assert.equal(sent.body.market, null);
  assert.equal(await fetchType("a", "b", "news", { base: "http://api", fetchImpl: async () => ({ ok: false }) }), null);
  assert.equal(await fetchType("a", "b", "news", { base: "http://api", fetchImpl: async () => { throw new Error("down"); } }), null);
  assert.equal(await fetchType("", "", "news", { base: "http://api", fetchImpl: ok({}) }), null);
  const slow = () => new Promise(() => {});
  assert.equal(await fetchType("a", "b", null, { base: "http://api", fetchImpl: slow, timeoutMs: 20 }), null);
});

test("v2.1 answers: up to 3 labels, spans kept per field (title vs body), out-of-range spans dropped", () => {
  const sp = (field, start, end) => ({ field, start, end, text: "x" });
  const d = cleanType(
    {
      status: "ok",
      labels: [
        { label: "seasonal", display: "Seasonal", spans: [sp("title", 0, 12), sp("body", 0, 11)] },
        { label: "discount", display: "Discount", spans: [sp("title", 14, 21), sp("title", 14, 40)] },
        { label: "limited_time", display: "Limited time", spans: [sp("body", 0, 11)] },
        { label: "news_editorial", display: "News / editorial", spans: [] },
      ],
    },
    "Black Friday: 50% off",
    "Ends Sunday",
  );
  assert.deepEqual(d.labels.map((x) => x.label), ["seasonal", "discount", "limited_time"]);
  assert.deepEqual(d.labels[0].spans, [{ field: "title", start: 0, end: 12 }, { field: "body", start: 0, end: 11 }]);
  assert.deepEqual(d.labels[1].spans, [{ field: "title", start: 14, end: 21 }]);
  assert.deepEqual(evidenceSpans([d.labels[2]]), [{ field: "body", start: 0, end: 11, label: "evidence" }]);
  assert.deepEqual(cleanType({ status: "ok", labels: [] }), { status: "ok", labels: [] });
});
