// node --test src/run9Rivals.test.mjs
// Persona run 9 R9-5 + R9-7 (R9_RIVALS, default ON, VITE_FEATURE_R9_RIVALS=0 = run 8): long-window figures are labelled,
// a truly thin brand gets the thin-brand line (never "too few"), and one "How sure" word per brand comes from the API.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { DEFAULT_ON, R9_RIVALS } from "./flags.js";
import { longBasis, longMark, noSummaryText, noWeeksText, oneSure, thinRowText, windowNote } from "./redesign/run9.js";

const BANNED = /too few|too little|not shown|one app|\b\d+ (pushes|apps|brands)\b|panel/i;
const LONG = { basis: { window: "26w", weeks: 26, label: "last 26 weeks" }, figures: { offer: 0.15 } };

test("R9_RIVALS is default on", () => {
  assert.equal(R9_RIVALS, true);
  assert.ok(DEFAULT_ON.includes("R9_RIVALS"));
});

test("one confidence word: the API's sure wins over the history rule, null means no word", () => {
  const oldHigh = { comparisons_from: "2020-01-01" };
  assert.equal(oneSure({ sure: "medium" }, oldHigh), "medium");          // lookfantastic: was header high vs summary medium
  assert.equal(oneSure({ sure: "low" }, { thin_history: false, comparisons_from: "2020-01-01" }), "low");  // DramaBox / ZARA
  assert.equal(oneSure({ sure: null }, oldHigh), "");                     // a brand with no figures: no word
  // an older API (no sure key) or the flag off: the run 8 rule
  assert.equal(oneSure({}, oldHigh), "high");
  assert.equal(oneSure({ sure: "low" }, oldHigh, { on: false }), "high");
  assert.equal(oneSure({}, oldHigh, { thin: true }), "");
});

test("long-window figures say which weeks and how sure", () => {
  assert.equal(longBasis(LONG), "last 26 weeks");
  assert.equal(longMark(LONG), "26 wk");
  assert.match(windowNote(LONG), /^Last 26 weeks: .*How sure we are: low\.$/);
  assert.equal(windowNote({ figures: {} }), "Last 8 weeks.");
  assert.equal(longBasis(LONG, { on: false }), "");
  assert.equal(windowNote(LONG, "Last 8 weeks.", { on: false }), "Last 8 weeks.");
  assert.equal(longBasis({ basis: { label: "last 8 weeks", weeks: 8 } }), "");
});

test("thin-brand wording: latest push word for word, no banned notes or counts", () => {
  const t = thinRowText("Notino", { text: "  Up to 50% off   beauty favourites today only  " });
  assert.equal(t, "Sends now and then. Latest: \u201cUp to 50% off beauty favourites today only\u201d");
  assert.ok(thinRowText("X", { text: "a".repeat(200) }).length < 125);
  for (const s of [thinRowText("Primark", null), noSummaryText("Brown Thomas"), noWeeksText("ZARA"), windowNote(LONG)]) {
    assert.doesNotMatch(s, BANNED, s);
  }
});

test("pages read the one word and the long-window helpers; the old quiet line is not shown when on", () => {
  const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
  const dash = read("./redesign/pages/Dashboard.jsx");
  assert.match(dash, /quiet && R9_RIVALS/);
  assert.match(dash, /thinRowText\(/);
  assert.match(dash, /noSummaryText\(/);
  const bp = read("./redesign/pages/BrandProfile.jsx");
  assert.match(bp, /R9_RIVALS \? oneSure\(b, b\?\.history/);
  assert.match(bp, /windowNote\(fig\.data\)/);
  assert.match(bp, /R9_RIVALS \? noWeeksText\(name\)/);
  const brief = read("./redesign/pages/ClientBrief.jsx");
  assert.match(brief, /R9_RIVALS \? oneSure\(b, b\?\.history/);
  assert.match(brief, /longBasis\(fig\.data\)/);
  assert.match(read("./components/explore/BrandSections.jsx"), /mark: longMark\(r\)/);
  assert.match(read("../vite.config.js"), /'VITE_FEATURE_R9_RIVALS'/);
});
