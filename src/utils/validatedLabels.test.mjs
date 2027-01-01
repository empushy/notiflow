// node --test src/utils/validatedLabels.test.mjs (outward data contract, web side)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import * as V from "./validatedLabels.js";
import * as flags from "../flags.js";

test("the contract is on by default and holds tone", () => {
  assert.equal(flags.DATA_CONTRACT, true);
  assert.equal(flags.TONE_HELD, true);
  assert.ok(flags.DEFAULT_ON.includes("DATA_CONTRACT"));
});

test("validated triggers only (seasonal v4 included); personalised, curiosity and cta hidden", () => {
  assert.deepEqual(V.VALIDATED_TRIGGERS, ["urgency", "social_proof", "reward", "seasonal"]);
  for (const l of ["urgency", "social_proof", "reward", "seasonal", "discount", "promo_code", "offer"]) assert.ok(V.toolLabelShown(l), l);
  for (const l of ["personalised", "curiosity", "cta"]) assert.equal(V.toolLabelShown(l), false, l);
  assert.ok(V.toolLabelShown("personalised", false));
  assert.equal(V.seasonalShown(), true);
  assert.equal(V.personalisedShown(), false);
  assert.ok(V.personalisedShown(false));
  const lab = V.toolLabels({ personalised: true, personal_reasons: ["x"], discount: true, urgency: true, cta: true, seasonal: ["Xmas"] });
  assert.deepEqual(Object.keys(lab).sort(), ["discount", "seasonal", "urgency"]);
  assert.deepEqual(V.validTriggerRows([{ key: "seasonal" }, { key: "reward" }, { key: "personalised" }]).map((r) => r.key), ["seasonal", "reward"]);
  assert.deepEqual(V.similarAlso(["discount", "personalised", "seasonal", "urgency", "call to action", "curiosity"]), ["discount", "urgency"]);
  assert.equal(V.similarAlso(["personalised"], false).length, 1);
});

test("rankings: no tone:* definition", () => {
  const defs = [{ key: "offer" }, { key: "tone:urgency" }, { key: "tone:curiosity" }];
  assert.deepEqual(V.rankingDefs(defs).map((d) => d.key), ["offer"]);
  assert.equal(V.rankingDefs(defs, false).length, 3);
});

test("no collection wording on the Industries page while the contract is on", () => {
  const src = readFileSync(new URL("../redesign/pages/Industries.jsx", import.meta.url), "utf8");
  assert.match(src, /DATA_CONTRACT \? \(\s*<span>Dashed line: the usual week\. Gaps in the line are weeks with no recent data for this period/);
});

test("tone-3 per push: urgent, curious (Teaser), informative only, behind TONE3 (default on)", () => {
  assert.equal(flags.TONE3, true);
  assert.ok(flags.DEFAULT_ON.includes("TONE3"));
  assert.deepEqual(V.VALIDATED_TONES, ["urgent", "curious", "informative"]);
  assert.deepEqual(V.pushTone({ tone: "urgent" }), { key: "urgent", label: "Urgent" });
  assert.deepEqual(V.pushTone({ tone: "curious" }), { key: "curious", label: "Teaser" });
  assert.deepEqual(V.pushTone({ tone: "Informative" }), { key: "informative", label: "Informative" });
  for (const t of ["warm", "playful", "exclusive", "urgency", "curiosity", "", null, 3]) assert.equal(V.pushTone({ tone: t }), null, String(t));
  assert.equal(V.pushTone({}), null);
  assert.equal(V.pushTone(null), null);
  assert.equal(V.pushTone({ tone: "urgent" }, false), null);             // VITE_FEATURE_TONE3=0
  assert.equal(V.TONE_ACCURACY, "right about 9 in 10 times");
  const meth = readFileSync(new URL("../pages/Methodology.jsx", import.meta.url), "utf8");
  assert.match(meth, /Teaser is right about 9 in 10 times/);
  assert.match(meth, /Urgent is right about 9 in 10 times\. Many of its calls are news alerts/);
  assert.match(meth, /right a little under 9 in 10 times/);
  assert.match(readFileSync(new URL("../../vite.config.js", import.meta.url), "utf8"), /'VITE_FEATURE_TONE3'/);
});
