// node --test src/utils/emailInsights.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  fetchEmailInsights,
  fetchManualQueue,
  headline,
  hourBlocks,
  markSender,
  readEmailFilters,
  share,
  sortSenders,
  writeEmailFilters,
} from "./emailInsights.js";
import { exploreTabs, navGroups } from "../nav.js";

const token = async () => "t0k";

test("the Email tab only shows with the flag", () => {
  const has = (f) => exploreTabs(f).some((t) => t.to === "/explore/email");
  assert.equal(has({}), false);
  assert.equal(has({ EMAIL_SENDERS: true }), true);
  const row = navGroups({ EMAIL_SENDERS: true })[1].items.find((i) => i.to === "/explore/email");
  assert.ok(row && row.hint.length <= 32);
});

test("filters round-trip through the URL and fall back safely", () => {
  const m = ["FR", "ES", "IT", "BE"];
  assert.deepEqual(readEmailFilters("?market=it&window=8w", m), { market: "IT", window: "8w" });
  assert.deepEqual(readEmailFilters("?market=DE&window=1y", m), { market: "FR", window: "4w" });
  assert.equal(writeEmailFilters({ market: "ES", window: "4w" }), "?market=ES");
  assert.equal(writeEmailFilters({ market: "BE", window: "8w" }), "?market=BE&window=8w");
});

test("hour blocks add up and the headline names day and hour", () => {
  const hours = Array.from({ length: 24 }, (_, h) => (h === 9 ? 0.5 : h === 19 ? 0.5 : 0));
  const b = hourBlocks(hours);
  assert.deepEqual(b.map((x) => x.share), [0, 0.5, 0, 0.5]);
  assert.equal(headline({ busiest: { weekday: "Tue", hour: 9 } }), "Most brand e-mail lands on Tuesday, around 09:00");
  assert.equal(share(0.456), "46%");
  assert.equal(share(null), "–");
});

test("senders with figures come first, largest share first, then waiting brands A to Z", () => {
  const rows = [
    { brand: "Zeta", figures: null },
    { brand: "Alpha", figures: null },
    { brand: "Small", figures: { share_of_sends: 0.2 } },
    { brand: "Big", figures: { share_of_sends: 0.6 } },
  ];
  assert.deepEqual(sortSenders(rows).map((r) => r.brand), ["Big", "Small", "Alpha", "Zeta"]);
});

test("fetchers send the token and map errors", async () => {
  const seen = [];
  const ok = async (url, init) => {
    seen.push([url, init]);
    return { ok: true, status: 200, json: async () => ({ ok: 1 }) };
  };
  await fetchEmailInsights(token, { market: "FR", window: "8w" }, ok);
  assert.match(seen[0][0], /\/web\/email\/insights\?market=FR&window=8w$/);
  assert.equal(seen[0][1].headers.Authorization, "Bearer t0k");
  await markSender(token, "wonderbox-fr", "subscribed", ok);
  assert.match(seen[1][0], /\/web\/email\/senders\/wonderbox-fr\/status$/);
  assert.equal(seen[1][1].method, "POST");
  assert.deepEqual(JSON.parse(seen[1][1].body), { status: "subscribed" });
  const forbidden = async () => ({ ok: false, status: 403, json: async () => ({ reason: "not_admin" }) });
  await assert.rejects(fetchManualQueue(token, forbidden), (e) => e.code === "no_access");
  const off = async () => ({ ok: false, status: 404, json: async () => ({}) });
  await assert.rejects(fetchEmailInsights(token, { market: "FR", window: "4w" }, off), (e) => e.code === "off");
});

test("decision 50: no e-mail body, preheader or subject-line feed on the page; the API note only", () => {
  const src = readFileSync(new URL("../pages/explore/ExploreEmail.jsx", import.meta.url), "utf8");
  assert.doesNotMatch(src, /Latest subject lines|\.examples|preheader|\.subject\b|text_head|body_ref|dangerouslySetInnerHTML|<img/);
  assert.match(src, /\{r\.note \|\| /);
  assert.doesNotMatch(src, /\{NAME\}/);
});

test("copy stays inside the outward rules (public repo: no collection words, no counts)", () => {
  for (const file of ["./emailInsights.js", "../pages/explore/ExploreEmail.jsx", "../pages/EmailSenders.jsx"]) {
    const src = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(src, /captur|scrap|too few|panel size|\bN (brands|senders|apps)\b/i, file);
    assert.doesNotMatch(src, /emails_7d|emails_28d|\.n\b|\bcount\b/, file);
  }
});
