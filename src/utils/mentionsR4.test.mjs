// node --test src/utils/mentionsR4.test.mjs  (Mentions round 4: mn-type-6 types next to mn-type-5, model named per group)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import * as T from "./trending.js";
import * as flags from "../flags.js";

const row = (id, label) => ({ entity_id: id, label, share_pct: 0.4, status: "rising", status_label: "Rising" });
const CARE = "Passed our accuracy check by a small margin: read with care.";
const DATA = {
  types: [
    { key: "place", label: "Places", top: [row("Q1", "Dublin")], rising: [] },
    { key: "t3:holiday", label: "Holiday", inferred: true, model: "mn-type-5", top: [row("Q19809", "Christmas")], rising: [] },
    { key: "t3:city", label: "Cities", inferred: true, model: "mn-type-6", top: [row("Q1761", "Dublin")], rising: [] },
    { key: "t3:consumer_brand", label: "Consumer brands", inferred: true, model: "mn-type-6", care: CARE, top: [row("Q483915", "Nike")], rising: [] },
  ],
  type_labels: { place: "Places", "t3:holiday": "Holiday", "t3:city": "Cities", "t3:consumer_brand": "Consumer brands" },
};

test("MENTIONS_R4 is on by default, only under MENTIONS_V3, registered and pinned for the build", () => {
  assert.equal(flags.MENTIONS_R4, true);
  assert.ok(flags.DEFAULT_ON.includes("MENTIONS_R4") && "MENTIONS_R4" in flags.FLAGS);
  const src = readFileSync(new URL("../flags.js", import.meta.url), "utf8");
  assert.match(src, /MENTIONS_R4 = MENTIONS_V3 && onByDefault\(\(\) => import\.meta\.env\.VITE_FEATURE_MENTIONS_R4\)/);
  const vite = readFileSync(new URL("../../vite.config.js", import.meta.url), "utf8");
  assert.match(vite, /'VITE_FEATURE_MENTIONS_R4'/);
});

test("mentionsView: R4 off drops only the mn-type-6 groups; V3 off drops every t3 group", () => {
  assert.equal(T.mentionsView(DATA, true, true), DATA);
  const r3 = T.mentionsView(DATA, true, false);
  assert.deepEqual(r3.types.map((g) => g.key), ["place", "t3:holiday"]);
  assert.deepEqual(Object.keys(r3.type_labels), ["place", "t3:holiday"]);
  assert.deepEqual(T.mentionsView(DATA, false, true).types.map((g) => g.key), ["place"]);
  assert.deepEqual(T.R4_KEYS, ["t3:country", "t3:city", "t3:region", "t3:app_platform", "t3:media_outlet", "t3:consumer_brand"]);
});

test("inferredGroups carry the model and the care line; the chip tip names the model", () => {
  const g = T.inferredGroups(DATA, 5);
  assert.deepEqual(g.map((x) => [x.key, x.model]), [["t3:holiday", "mn-type-5"], ["t3:city", "mn-type-6"], ["t3:consumer_brand", "mn-type-6"]]);
  assert.equal(g[2].care, CARE);
  assert.equal(g[0].care, null);
  assert.match(T.inferredTip("mn-type-6"), /\(mn-type-6\)/);
  assert.equal(T.inferredTip(null), T.INFERRED_TIP);
  assert.equal(T.inferredTip("<b>x</b>"), T.INFERRED_TIP);          // only a model id is ever shown
  for (const x of g) assert.ok(!Object.keys(x).some((k) => /count|^n$|total/i.test(k)));
});

test("pages name the model per group and show the care line; Methodology and guide name both models", () => {
  const page = readFileSync(new URL("../pages/explore/ExploreTrending.jsx", import.meta.url), "utf8");
  assert.match(page, /<InferredChip model=\{MENTIONS_R4 \? g\.model : null\} \/>/);
  assert.match(page, /<InferredChip model=\{MENTIONS_R4 \? e\.inferred_model : null\} \/>/);
  assert.match(page, /mentionsView\(state\.data, MENTIONS_V3, MENTIONS_R4\)/);
  assert.match(page, /g\.care/);
  const trends = readFileSync(new URL("../redesign/pages/Trends.jsx", import.meta.url), "utf8");
  assert.match(trends, /mentionsView\(r\.data, true, MENTIONS_R4\)/);
  const meth = readFileSync(new URL("../pages/Methodology.jsx", import.meta.url), "utf8");
  assert.match(meth, /mn-type-5/);
  assert.match(meth, /Countries, Cities, Regions, Apps & platforms, Media outlets and Consumer brands use mn-type-6/);
  const guide = readFileSync(new URL("../content/guide.js", import.meta.url), "utf8");
  assert.match(guide, /mentions type model mn-type-6/);
  assert.match(guide, /mentions type model \(mn-type-5\)/);                  // R4 off: the round 3 line
  for (const src of [page, trends, meth, guide]) assert.doesNotMatch(src, /\b\d+ (apps|brands) (in|on) (our|the) panel/i);
});
