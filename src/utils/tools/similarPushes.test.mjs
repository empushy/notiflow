// Unit tests for the similar-pushes panel's data side (decision 30). No network: fetch is faked.
// Age rule, masking, exclusions and dedupe are enforced and tested in the api repo (tests/test_similar_pushes.py).
import test from "node:test";
import assert from "node:assert/strict";
import { cleanResults, fetchSimilar, monthYear, safeIcon } from "./similarPushes.js";

const ROW = { brand: "Shop", title: "Sale", text: "20% off today", category: "Retail", month: 3, year: 2023, similarity: 0.81, also: ["% off"] };
const ok = (d) => async () => ({ ok: true, json: async () => d });

test("fetchSimilar: clean answer -> rows with brand, month and year, text", async () => {
  let sent;
  const f = async (url, init) => {
    sent = { url, init };
    return { ok: true, json: async () => ({ results: [ROW, { ...ROW, brand: "B2", month: 12, year: 2021 }] }) };
  };
  const { rows: r, tier } = await fetchSimilar("T", "x".repeat(500), { base: "https://api", fetchImpl: f });
  assert.equal(tier, null);
  assert.equal(sent.url, "https://api/web/tools/similar");
  assert.equal(sent.init.headers["Content-Type"], "text/plain");
  assert.equal(sent.init.headers.Authorization, undefined);
  assert.equal(JSON.parse(sent.init.body).body.length, 300);
  assert.deepEqual(r[0], { brand: "Shop", icon: null, title: "Sale", text: "20% off today", when: "Mar 2023", also: ["% off"] });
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

test("cleanResults: drops malformed rows, keeps at most 10, shows only the panel's fields", () => {
  const rows = cleanResults({ results: [ROW, null, { brand: 3, text: "x" }, { brand: "A", text: " ", title: "" }, ...Array(12).fill(ROW)] });
  assert.equal(rows.length, 10);
  for (const r of rows) assert.deepEqual(Object.keys(r).sort(), ["also", "brand", "icon", "text", "title", "when"]);
  assert.equal(monthYear({ month: 13, year: 2020 }), "");
});

const ICON = "https://play-lh.googleusercontent.com/abc_DEF-123=w240-h480";

test("safeIcon: only plain https Google Play image URLs", () => {
  for (const u of [ICON, "https://lh3.googleusercontent.com/x/y=s64", "https://lh5.ggpht.com/abc"]) assert.equal(safeIcon(u), u);
  for (const u of [null, 3, "", "http://play-lh.googleusercontent.com/abc", "https://evil.com/abc",
    "https://play-lh.googleusercontent.com.evil.com/abc", "https://u@play-lh.googleusercontent.com/abc",
    "https://play-lh.googleusercontent.com:8443/abc", "https://play-lh.googleusercontent.com/abc?x=1",
    "https://play-lh.googleusercontent.com/abc#f", "https://play-lh.googleusercontent.com/a%20b",
    "javascript:alert(1)", "data:image/png;base64,AAAA", "//play-lh.googleusercontent.com/abc",
    "https://play-lh.googleusercontent.com/" + "a".repeat(600)]) assert.equal(safeIcon(u), null, String(u));
});

test("cleanResults: icon passes through when safe, null otherwise", () => {
  const rows = cleanResults({ results: [{ ...ROW, icon: ICON }, { ...ROW, icon: "https://evil.com/x.png" }, ROW] });
  assert.deepEqual(rows.map((r) => r.icon), [ICON, null, null]);
});

test("fetchSimilar: a signed-in token goes in the Authorization header; the API's tier is passed on", async () => {
  let sent;
  const f = async (url, init) => {
    sent = init;
    return { ok: true, json: async () => ({ results: [ROW], tier: "free" }) };
  };
  const out = await fetchSimilar("T", "B", { base: "https://api", fetchImpl: f, token: "abc" });
  assert.equal(sent.headers.Authorization, "Bearer abc");
  assert.equal(out.tier, "free");
  assert.equal(JSON.parse(sent.body).tier, undefined);          // the client never asks for a tier
  const odd = await fetchSimilar("T", "B", { base: "https://api", fetchImpl: ok({ results: [ROW], tier: "admin" }) });
  assert.equal(odd.tier, null);
  const pub = await fetchSimilar("T", "B", { base: "https://api", fetchImpl: ok({ results: [ROW], tier: "public" }) });
  assert.equal(pub.tier, "public");
});
