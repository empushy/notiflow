// Unit tests for the similar-pushes panel's data side (decision 30). No network: fetch is faked.
// Age rule, masking, exclusions and dedupe are enforced and tested in the api repo (tests/test_similar_pushes.py).
import test from "node:test";
import assert from "node:assert/strict";
import { cleanResults, fetchSimilar, monthYear } from "./similarPushes.js";

const ROW = { brand: "Shop", title: "Sale", text: "20% off today", category: "Retail", month: 3, year: 2023, similarity: 0.81, also: ["% off"] };
const ok = (d) => async () => ({ ok: true, json: async () => d });

test("fetchSimilar: clean answer -> rows with brand, month and year, text", async () => {
  let sent;
  const f = async (url, init) => {
    sent = { url, init };
    return { ok: true, json: async () => ({ results: [ROW, { ...ROW, brand: "B2", month: 12, year: 2021 }] }) };
  };
  const r = await fetchSimilar("T", "x".repeat(500), { base: "https://api", fetchImpl: f });
  assert.equal(sent.url, "https://api/web/tools/similar");
  assert.equal(sent.init.headers["Content-Type"], "text/plain");
  assert.equal(JSON.parse(sent.init.body).body.length, 300);
  assert.deepEqual(r[0], { brand: "Shop", title: "Sale", text: "20% off today", when: "Mar 2023", also: ["% off"] });
  assert.equal(r[1].when, "Dec 2021");
});

test("fetchSimilar: errors, 404/503, empty answers and timeouts hide the panel (null)", async () => {
  const base = "https://api";
  assert.equal(await fetchSimilar("T", "B", { base, fetchImpl: async () => ({ ok: false, status: 503 }) }), null);
  assert.equal(await fetchSimilar("T", "B", { base, fetchImpl: async () => ({ ok: false, status: 404 }) }), null);
  assert.equal(await fetchSimilar("T", "B", { base, fetchImpl: async () => { throw new Error("net"); } }), null);
  assert.equal(await fetchSimilar("T", "B", { base, fetchImpl: ok({ results: [] }) }), null);
  assert.equal(await fetchSimilar("T", "B", { base, fetchImpl: ok({ nope: 1 }) }), null);
  const never = () => new Promise(() => {});
  const t0 = Date.now();
  assert.equal(await fetchSimilar("T", "B", { base, fetchImpl: never, timeoutMs: 50 }), null);
  assert.ok(Date.now() - t0 < 1000);
  assert.equal(await fetchSimilar("", " ", { base, fetchImpl: ok({ results: [ROW] }) }), null);
  assert.equal(await fetchSimilar("T", "B", { base: "", fetchImpl: ok({ results: [ROW] }) }), null);
});

test("cleanResults: drops malformed rows, keeps at most 5, shows only the panel's fields", () => {
  const rows = cleanResults({ results: [ROW, null, { brand: 3, text: "x" }, { brand: "A", text: " ", title: "" }, ...Array(6).fill(ROW)] });
  assert.equal(rows.length, 5);
  for (const r of rows) assert.deepEqual(Object.keys(r).sort(), ["also", "brand", "text", "title", "when"]);
  assert.equal(monthYear({ month: 13, year: 2020 }), "");
});
