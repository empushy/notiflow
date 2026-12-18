import { test } from "node:test";
import assert from "node:assert/strict";

import { makeGetCache } from "./getCache.js";

test("one call while in flight, the answer kept for the ttl, then fetched again", async () => {
  let t = 0;
  const c = makeGetCache(() => t);
  let calls = 0;
  const load = async () => ({ n: ++calls });
  const [a, b] = await Promise.all([c.cached("k", 1000, load), c.cached("k", 1000, load)]);
  assert.equal(calls, 1);
  assert.equal(a, b);
  t = 999;
  assert.equal((await c.cached("k", 1000, load)).n, 1);
  t = 1000;
  assert.equal((await c.cached("k", 1000, load)).n, 2);
});

test("a failure is not kept, so Try again calls again", async () => {
  const c = makeGetCache(() => 0);
  let calls = 0;
  const fail = async () => {
    calls += 1;
    throw new Error("503");
  };
  await assert.rejects(c.cached("k", 1000, fail));
  await assert.rejects(c.cached("k", 1000, fail));
  assert.equal(calls, 2);
  assert.equal((await c.cached("k", 1000, async () => "ok")), "ok");
});

test("different keys (another token, another market) never share an answer", async () => {
  const c = makeGetCache(() => 0);
  assert.equal(await c.cached("explore /pace?market=retail tokA", 1000, async () => "A"), "A");
  assert.equal(await c.cached("explore /pace?market=retail tokB", 1000, async () => "B"), "B");
  assert.equal(await c.cached("explore /pace?market=news tokA", 1000, async () => "N"), "N");
});

test("the cache stays bounded", async () => {
  const c = makeGetCache(() => 0);
  for (let i = 0; i < 400; i += 1) await c.cached(`k${i}`, 1000, async () => i);
  assert.ok(c.size() <= 300);
  assert.equal(await c.cached("k399", 1000, async () => "new"), 399);
});
