// Persona run 8 fixes (RUN8_WEB; REPLY-2027-01-01-persona-run8). Run: node --test src/run8Web.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

import * as flags from "./flags.js";
import { SAMPLE_VALIDATED_TRIGGERS, sampleLabelViews } from "./utils/sampleBrand.js";
import { ALL_BRAND_METRICS, BRAND_METRICS, OFFER_MODEL_NOTE, brandMetrics, outwardRankingDefs } from "./utils/explore.js";
import { whenTiles } from "./utils/exportViews.js";
import { INFERRED_HREF } from "./utils/trending.js";
import { VALIDATED_TRIGGERS } from "./redesign/lib.js";
import { QUIET_ROW_LINE, VERIFY_LINE, brandRowBlank, figuresEmpty, isThinBrandR8, offersHaveData, resendText, sureShown, verifyState } from "./redesign/run8.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("RUN8_WEB is a launched flag (default on, '0' = run 7 gaps)", () => {
  assert.equal(flags.RUN8_WEB, true);
  assert.ok(flags.DEFAULT_ON.includes("RUN8_WEB"));
  assert.match(read("../vite.config.js"), /'VITE_FEATURE_RUN8_WEB'/);
});

// ---------------------------------------------------------------- 1. /sample pages: no tone, no unvalidated labels
const SAMPLE_DIR = new URL("./data/samples/", import.meta.url);
const UNVALIDATED = /"(Curiosity|Excitement|Calm|Concern|Promotion|Time-based|Seasonal|Limited Timeframe|Reward-based|Behavioral triggers|Context)"/;

test("R8-2: sample snapshots carry no tone and no label views", () => {
  for (const f of readdirSync(SAMPLE_DIR).filter((x) => x.endsWith(".json") && x !== "meta.json")) {
    const raw = readFileSync(new URL(f, SAMPLE_DIR), "utf8");
    assert.doesNotMatch(raw, UNVALIDATED, f);
    for (const b of JSON.parse(raw).brands) {
      assert.deepEqual(b.tabs || [], [], `${f} ${b.slug} tabs`);
      assert.deepEqual(b.tone || [], [], `${f} ${b.slug} tone`);
    }
  }
});

test("R8-2: sampleLabelViews hides tone and label views; the kill switch keeps the old views", () => {
  const b = { tabs: [{ key: "triggers", label: "Behavioral triggers", items: [{ label: "Promotion", share: 0.4 }] }], tone: [{ label: "Curiosity", points: 40 }] };
  assert.deepEqual(sampleLabelViews(b), { tabs: [], tone: [] });
  const off = sampleLabelViews(b, { run8: false, v2: true });
  assert.equal(off.tabs.length, 1);
  assert.equal(off.tone.length, 1);
});

test("R8-2: the sample names only the validated triggers, with the Inferred chip", () => {
  // every sample trigger is validated (seasonal is validated only on industry pages, via the v4 head; the Watchlist
  // rival view does not read it, so the sample does not name it)
  const sample = SAMPLE_VALIDATED_TRIGGERS.map((t) => t.toLowerCase().replace(" ", "_"));
  assert.deepEqual(sample, ["urgency", "social_proof", "reward"]);
  assert.ok(sample.every((k) => VALIDATED_TRIGGERS.includes(k)));
  const page = read("./pages/sample/SampleBrand.jsx");
  assert.match(page, /sampleLabelViews\(b\)/);
  assert.match(page, /<InferredChip (?:kind="push" )?\/>/);
  assert.match(read("./components/explore/InferredChip.jsx"), /INFERRED_HREF/);
  assert.equal(INFERRED_HREF, "/methodology#model-labels");
  assert.match(read("../scripts/build_sample_brands.mjs"), /sampleLabelViews\(/);
});

// ---------------------------------------------------------------- 2. no volume ranking, no per-brand pushes a day
const DEFS = [
  { key: "offer", label: "Most pushes naming a price, % off or code", unit: "share", note: "found by matching the wording (a price, % off, code or free delivery), not a model label" },
  { key: "emoji", label: "Most emoji use", unit: "share", note: "share of pushes with an emoji" },
  { key: "per_day", label: "Most active", unit: "per_day", note: "pushes per day, on average" },
];

test("R8-3: Most active (pushes a day) leaves the rankings; the kill switch keeps it", () => {
  const out = outwardRankingDefs(DEFS);
  assert.deepEqual(out.map((d) => d.key), ["offer", "emoji"]);
  assert.ok(!out.some((d) => /a day|per day|most active/i.test(`${d.label} ${d.note}`)));
  assert.equal(outwardRankingDefs(DEFS, false).length, 3);
  assert.match(read("./components/explore/BrandSections.jsx"), /outwardRankingDefs\(d\.definitions\)/);
});

test("R8-3: no per-brand pushes-a-day figure in the brand strip, Compare or their CSV", () => {
  assert.ok(!BRAND_METRICS.some(([k]) => k === "per_day"));
  assert.ok(ALL_BRAND_METRICS.some(([k]) => k === "per_day"));
  assert.equal(brandMetrics(false).length, ALL_BRAND_METRICS.length);
  const rows = whenTiles({ cadence: 1.2, chars: 60, quiet_share: 0.1 }, { BF: { per_day: 25.8, chars: 50 }, brandName: "X" });
  assert.equal(rows.rows[0].brand, "");
  assert.doesNotMatch(JSON.stringify(rows.rows), /25\.8/);
  assert.match(read("./components/explore/Sections.jsx"), /RUN8_WEB \? null : mine\("per_day"/);
});

// ---------------------------------------------------------------- 3. the offer share is read by a model
test("R8-4: offer copy says the model reads it (Inferred chip), never 'matching the wording'", () => {
  const out = outwardRankingDefs(DEFS);
  assert.equal(out[0].note, OFFER_MODEL_NOTE);
  assert.equal(out[0].source, "model");
  assert.doesNotMatch(JSON.stringify(out), /matching the wording/);
  const src = read("./components/explore/BrandSections.jsx");
  assert.match(src, /RUN8_WEB \? \(\s*<>\s*"Name a price, % off or code" is read by NotiFlow's offer model <InferredChip (?:kind="offer" )?\/>/);
});

// ---------------------------------------------------------------- 4. verify your email
test("R8-1: a plan waiting on email verification says so, with resend only when the API can send", () => {
  assert.equal(verifyState({ access: true, plan: "watchlist" }), null);
  assert.equal(verifyState({ access: false, reason: "not_on_allowlist" }), null);
  assert.equal(verifyState(null), null);
  const v = verifyState({ access: false, reason: "email_not_verified", plan: "free", verify_email: true, resend_verification: true });
  assert.equal(v.text, VERIFY_LINE);
  assert.match(v.text, /^Verify your email to switch on your plan/);
  assert.equal(v.canResend, true);
  assert.equal(verifyState({ access: false, reason: "email_not_verified" }).canResend, false);
  assert.match(resendText(202), /^Sent/);
  assert.match(resendText(429, { retry_after: 61 }), /2 minutes/);
  assert.match(resendText(409), /already verified/);
  assert.match(resendText(503), /hello@empushy\.com/);
  assert.match(read("./redesign/Shell.jsx"), /<VerifyEmailLine \/>/);
  const syui = read("./redesign/syui.jsx");
  assert.match(syui, /r\.status === 403\) j = \{ access: false, \.\.\.\(await r\.json\(\)/);
  assert.match(syui, /\/web\/watchlist\/resend-verification/);
});

// ---------------------------------------------------------------- 5. quiet brands: a line, never dashes or a bare "How sure"
const ZARA_PROFILE = {
  blank: { reason: "quiet" },
  offers: { enough: true, now: null, weeks: [{ share: null, state: "gap" }, { share: null, state: "quiet" }] },
  timing: { withheld: "not_enough_pushes" },
  summary: null,
};

test("item 5: ZARA's profile (offers 'enough' but every week empty) is thin; a real offers week is not", () => {
  assert.equal(offersHaveData(ZARA_PROFILE.offers), false);
  assert.equal(isThinBrandR8({ withheld: "not_enough_pushes" }, ZARA_PROFILE), true);
  assert.equal(offersHaveData({ weeks: [{ share: 0.3 }] }), true);
  assert.equal(isThinBrandR8({ withheld: "not_enough_pushes" }, { offers: { enough: true, weeks: [{ share: 0.2 }] } }), false);
  assert.equal(isThinBrandR8({ offer: 0.3 }, {}), false);
  assert.equal(isThinBrandR8({}, { withheld: "not_built_yet" }), false);
});

test("item 5: a Your brands row with nothing to show gets the quiet line; no confidence word without figures", () => {
  assert.equal(brandRowBlank({ figures: { withheld: "not_enough_pushes" }, change: null, busy: null }), true);
  assert.equal(brandRowBlank({ figures: { offer: 0.2 }, change: null, busy: null }), false);
  assert.equal(brandRowBlank({ figures: { withheld: "x" }, change: 12, busy: null }), false);
  assert.equal(brandRowBlank({ figures: { withheld: "x" }, change: null, busy: { weekday: 1, hour: 9 } }), false);
  assert.equal(sureShown("high", { thin: true }), "");
  // ZARA's page: offers calendar has weeks, but every tile is empty -> no "How sure"
  assert.equal(figuresEmpty({ withheld: "not_enough_pushes" }), true);
  assert.equal(figuresEmpty({ offer: null, emoji: null }), true);
  assert.equal(figuresEmpty({ offer: 0 }), false);
  assert.equal(sureShown("high", { thin: false }), "high");
  assert.doesNotMatch(QUIET_ROW_LINE, /\d+ (pushes|apps)/);
  const dash = read("./redesign/pages/Dashboard.jsx");
  assert.match(dash, /brandRowBlank\(\{ figures: F, change, busy \}\)/);
  assert.match(dash, /data-quiet-brand/);
  assert.match(read("./redesign/pages/BrandProfile.jsx"), /sureShown\(sureWord\(b\?\.history\), \{ thin: thinH \}\)/);
  assert.match(read("./redesign/pages/BrandProfile.jsx"), /figuresEmpty\(figH\.data\.figures\)/);
  assert.match(read("./redesign/pages/Brands.jsx"), /sureShown\(sureWord\(hit\?\.history\), \{ thin: blank \}\)/);
  assert.match(read("./redesign/pages/ClientBrief.jsx"), /sureShown\(sureWord\(b\?\.history\), \{ thin: thin \|\| figuresEmpty\(F\) \}\)/);
});
