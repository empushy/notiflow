// Audit 2026-12-29 R2/R3 (web side): the public Latest pushes feed drops personalised pushes and masks codes.
import test from "node:test";
import assert from "node:assert/strict";
import { cleanFeed, cleanPushes, fetchRecentPushes } from "./starred.js";

test("personalised pushes are dropped", () => {
  const out = cleanFeed([
    { id: "a", text: "YouTube. For you: 5 videos picked from your history" },
    { id: "b", text: "Netflix. Because you watched Dark" },
    { id: "c", text: "RTE News. Storm warning for the west coast" },
  ]);
  assert.deepEqual(out.map((n) => n.id), ["c"]);
});

test("voucher codes are masked, with or without the word code", () => {
  const [a, b] = cleanFeed([
    { id: "a", text: "Omio. Trains for less: OMIOX10NC gets you 10% off" },
    { id: "b", text: "boohoo. Use code: BHMYSTERY for a mystery discount" },
  ]);
  assert.equal(/OMIOX10NC/.test(a.text), false);
  assert.match(a.text, /\{CODE\}/);
  assert.match(b.text, /code: \{CODE\}/);
});

test("ordinary words, years and short tokens are kept", () => {
  const [a] = cleanFeed([{ id: "a", text: "Argos. PS5 and 4K TVs: SALE ends 2026" }]);
  assert.equal(a.text, "Argos. PS5 and 4K TVs: SALE ends 2026");
});

test("fetchRecentPushes applies the filter", async () => {
  const fetchImpl = async () => ({ ok: true, json: async () => ({ notifications: [{ id: "x", text: "Recommended for you" }, { id: "y", text: "News." }] }) });
  const out = await fetchRecentPushes(4, fetchImpl);
  assert.deepEqual(out.map((n) => n.id), ["y"]);
});

test("signed-in audit row 1: order, name-slot and other people's posts are dropped (feed and search)", () => {
  const items = [
    { id: "a", text: "AliExpress. It showed up - Right on time. (1piece)100% New UP9025P" },
    { id: "b", title: "Hey <NAME>!", text: "Your seats are waiting" },
    { id: "c", text: "Reddit. To the dpd guy who delivered my sons Christmas gift" },
    { id: "d", text: "Zalando. Your order has been shipped" },
    { id: "e", title: "Sale", text: "Use code SAVE20NOW today" },
  ];
  assert.deepEqual(cleanFeed(items).map((n) => n.id), ["e"]);
  const s = cleanPushes(items);
  assert.deepEqual(s.map((n) => n.id), ["e"]);
  assert.match(s[0].text, /\{CODE\}/);
});
