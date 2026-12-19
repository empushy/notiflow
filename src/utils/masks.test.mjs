import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { maskCount, maskParts, stripAsk, stripPushes } from "./masks.js";

test("placeholders are counted and split out, other brackets stay text", () => {
  assert.equal(maskCount("Order [number] ships today. Track at [link]"), 2);
  assert.equal(maskCount("[Sale] 20% off"), 0);
  assert.deepEqual(maskParts("Hi [name], your order [number] is ready"), [
    { text: "Hi " }, { masked: true }, { text: ", your order " }, { masked: true }, { text: " is ready" },
  ]);
  assert.deepEqual(maskParts("No masks here"), [{ text: "No masks here" }]);
  assert.deepEqual(maskParts(""), []);
});

test("the strip skips pushes with more than one placeholder and keeps the asked number", () => {
  const rows = [
    { id: 1, text: "Order [number] at [link]" },
    { id: 2, text: "Big sale today" },
    { id: 3, text: "Your code [code] works" },
    { id: 4, text: "New drop" },
    { id: 5, text: "Last one" },
  ];
  assert.deepEqual(stripPushes(rows, 3).map((r) => r.id), [2, 3, 4]);
  assert.deepEqual(stripPushes(null, 4), []);
  assert.equal(stripAsk(4), 8);
  assert.equal(stripAsk(8), 10);
});

test("push cards never print a bracketed placeholder", () => {
  const card = readFileSync(new URL("../components/watch/PushCard.jsx", import.meta.url), "utf8");
  assert.match(card, /<Masked text=\{title\} \/>/);
  assert.match(card, /<Masked text=\{body\} \/>/);
  const strip = readFileSync(new URL("../components/watch/LatestPushes.jsx", import.meta.url), "utf8");
  // every fetch (the picked market and the every-market fallback) goes through stripPushes
  const calls = strip.match(/fetchRecentPushes\(stripAsk/g) || [];
  assert.equal(calls.length, 2);
  assert.equal((strip.match(/stripPushes\(await fetchRecentPushes\(stripAsk\(limit\)[^;]*, limit\)/g) || []).length, 2);
});
