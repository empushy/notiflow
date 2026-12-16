// node --test src/utils/emailInsights.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { fetchManualQueue, markSender } from "./emailInsights.js";

const token = async () => "t0k";

test("queue fetchers send the token and map errors", async () => {
  const seen = [];
  const ok = async (url, init) => {
    seen.push([url, init]);
    return { ok: true, status: 200, json: async () => ({ ok: 1 }) };
  };
  await markSender(token, "wonderbox-fr", "subscribed", ok);
  assert.match(seen[0][0], /\/web\/email\/senders\/wonderbox-fr\/status$/);
  assert.equal(seen[0][1].method, "POST");
  assert.equal(seen[0][1].headers.Authorization, "Bearer t0k");
  assert.deepEqual(JSON.parse(seen[0][1].body), { status: "subscribed" });
  const forbidden = async () => ({ ok: false, status: 403, json: async () => ({ reason: "not_admin" }) });
  await assert.rejects(fetchManualQueue(token, forbidden), (e) => e.code === "no_access");
  const off = async () => ({ ok: false, status: 404, json: async () => ({}) });
  await assert.rejects(fetchManualQueue(token, off), (e) => e.code === "off");
});

test("copy stays inside the outward rules (public repo: no collection words, no counts)", () => {
  for (const file of ["./emailInsights.js", "../pages/EmailSenders.jsx"]) {
    const src = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(src, /captur|scrap|too few|panel size|\bN (brands|senders|apps)\b/i, file);
    assert.doesNotMatch(src, /emails_7d|emails_28d|\.n\b|\bcount\b/, file);
  }
});
