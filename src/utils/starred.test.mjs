// Starred brands + live pushes helpers (decision 37).
import test from "node:test";
import assert from "node:assert/strict";
import { ago, fetchRecentPushes, isStarred, moveStar, overLimit, saveStarred, toggleStar, watchRows } from "./starred.js";

const slug = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, "-");

test("toggle, move and the free limit", () => {
  assert.deepEqual(toggleStar(["A"], "b"), ["A", "b"]);
  assert.deepEqual(toggleStar(["A", "B"], "a"), ["B"]);
  assert.ok(isStarred(["SHEIN"], "shein"));
  assert.deepEqual(moveStar(["A", "B", "C"], 2, -1), ["A", "C", "B"]);
  assert.deepEqual(moveStar(["A", "B"], 0, -1), ["A", "B"]);
  assert.equal(overLimit(["A", "B", "C"], "D", 3), true);
  assert.equal(overLimit(["A", "B", "C"], "A", 3), false);          // unstarring is always fine
  assert.equal(overLimit(["A", "B", "C", "D"], "E", null), false);  // paid: no limit
});

test("watch rows: starred first, the first three open, no brand twice", () => {
  const pages = [{ slug: "b", name: "B" }, { slug: "z", name: "Z" }];
  const rows = watchRows(["A", "B", "C", "D", "a"], pages, 3, slug);
  assert.deepEqual(rows.map((r) => [r.slug, r.locked, !!r.page, r.starred]), [
    ["a", false, false, true], ["b", false, true, true], ["c", false, false, true], ["d", true, false, true], ["z", false, true, false],
  ]);
  assert.equal(watchRows(["A", "B", "C", "D"], [], null, slug).filter((r) => r.locked).length, 0);
});

test("relative time", () => {
  const now = Date.parse("2026-12-10T12:00:00Z");
  assert.equal(ago("2026-12-10T11:56:00Z", now), "4 min ago");
  assert.equal(ago("2026-12-10T09:00:00+00:00", now), "3 h ago");
  assert.equal(ago("2026-12-09T08:00:00Z", now), "yesterday");
  assert.equal(ago("2026-12-05T08:00:00Z", now), "5 Dec");
  assert.equal(ago("nonsense", now), "");
});

test("the strip fetch and the star-limit error", async () => {
  const seen = [];
  const rows = await fetchRecentPushes(4, async (u) => (seen.push(u), { ok: true, json: async () => ({ notifications: [{ id: "x", text: "News." }] }) }));
  assert.match(seen[0], /\/web\/recent-notifications\?limit=4$/);
  assert.deepEqual(rows, [{ id: "x", text: "News." }]);
  const one = { id: "n", text: "News." };
  const news = await fetchRecentPushes(4, async (u) => (seen.push(u), { ok: true, json: async () => ({ notifications: [one], market: "news" }) }), "news");
  assert.match(seen[1], /\/web\/recent-notifications\?limit=4&market=news$/);
  assert.deepEqual(news, [one]);
  // an API without the market filter ignores the parameter: no echo, so [] and the strip falls back to every market
  assert.deepEqual(await fetchRecentPushes(4, async () => ({ ok: true, json: async () => ({ notifications: [one] }) }), "news"), []);
  await assert.rejects(
    saveStarred(async () => "t", ["A", "B", "C", "D"], async () => ({ ok: false, status: 403, json: async () => ({ error: "star_limit", limit: 3 }) })),
    (e) => e.code === "star_limit",
  );
});
