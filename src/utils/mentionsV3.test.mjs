// node --test src/utils/mentionsV3.test.mjs  (Mentions v3 fine types: CONTRACT-2026-12-30-mentions-v3)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import * as T from "./trending.js";
import * as flags from "../flags.js";

const row = (id, label, extra = {}) => ({ entity_id: id, label, share_pct: 0.4, status: "rising", status_label: "Rising", ...extra });
const DATA = {
  types: [
    { key: "event", label: "Events", top: [row("Q1", "Boxing Day")], rising: [] },
    { key: "t3:holiday", label: "Holiday", inferred: true, model: "mn-type-5", top: [row("Q19809", "Christmas"), row("Q2", "Easter")], rising: [row("Q19809", "Christmas"), row("Q3", "New Year")] },
    { key: "t3:apparel", label: "Clothing & apparel", inferred: true, model: "mn-type-5", top: [], rising: [] },
  ],
  type_labels: { event: "Events", "t3:holiday": "Holiday", "t3:apparel": "Clothing & apparel" },
};

test("MENTIONS_V3 is on by default, only under MENTIONS, and registered", () => {
  assert.equal(flags.MENTIONS_V3, true);
  assert.ok(flags.DEFAULT_ON.includes("MENTIONS_V3") && "MENTIONS_V3" in flags.FLAGS);
  const src = readFileSync(new URL("../flags.js", import.meta.url), "utf8");
  assert.match(src, /MENTIONS_V3 = MENTIONS && onByDefault\(\(\) => import\.meta\.env\.VITE_FEATURE_MENTIONS_V3\)/);
});

test("mentionsView drops t3 groups and labels only when the flag is off", () => {
  assert.equal(T.mentionsView(DATA, true), DATA);
  const off = T.mentionsView(DATA, false);
  assert.deepEqual(off.types.map((g) => g.key), ["event"]);
  assert.deepEqual(Object.keys(off.type_labels), ["event"]);
  assert.equal(T.mentionsView(null, false), null);
});

test("inferredGroups: inferred t3 groups with rows, each name once, no counts", () => {
  const g = T.inferredGroups(DATA, 5);
  assert.deepEqual(g.map((x) => x.key), ["t3:holiday"]);            // apparel has no rows this week: hidden
  assert.deepEqual(g[0].rows.map((r) => r.label), ["Christmas", "Easter", "New Year"]);
  assert.equal(g[0].model, "mn-type-5");
  assert.deepEqual(T.inferredGroups({ types: [{ ...DATA.types[0], inferred: true }] }), []);   // v1 keys never
  assert.equal(T.inferredGroups(DATA, 2)[0].rows.length, 2);
});

test("filters keep a t3 type through the URL", () => {
  const f = T.readTrendFilters("?type=t3:holiday");
  assert.equal(f.type, "t3:holiday");
  assert.equal(T.writeTrendFilters(f), "?type=t3%3Aholiday");
  assert.equal(T.listParams(f).type, "t3:holiday");
});

test("the model is named in Methodology and the guide; pages mark v3 groups Inferred", () => {
  const meth = readFileSync(new URL("../pages/Methodology.jsx", import.meta.url), "utf8");
  assert.match(meth, /id="model-labels"/);
  assert.match(meth, /mn-type-5/);
  assert.equal(T.INFERRED_HREF, "/methodology#model-labels");
  const guide = readFileSync(new URL("../content/guide.js", import.meta.url), "utf8");
  assert.match(guide, /mentions type model \(mn-type-5\)/);
  const page = readFileSync(new URL("../pages/explore/ExploreTrending.jsx", import.meta.url), "utf8");
  assert.match(page, /g\.inferred \? <InferredChip model=\{MENTIONS_R4 \? g\.model : null\} \/> : null/);
  assert.match(page, /mentionsView\(state\.data, MENTIONS_V3, MENTIONS_R4\)/);
  const trends = readFileSync(new URL("../redesign/pages/Trends.jsx", import.meta.url), "utf8");
  assert.match(trends, /inferredGroups\(mentionsView\(r\.data, true, MENTIONS_R4\), 6\)/);
  assert.doesNotMatch(trends, /\bcount\b/i);
});
