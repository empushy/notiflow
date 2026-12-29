// node --test src/utils/sampleBrand.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  SAMPLE_MARKETS,
  SAMPLE_PATH,
  coverageLabel,
  isPersonalised,
  maskCodes,
  pickPushes,
  pickSample,
  quotable,
  quoteWhen,
  spread,
  windowText,
} from "./sampleBrand.js";

const DATA = JSON.parse(readFileSync(new URL("../data/sampleBrands.json", import.meta.url), "utf8"));

test("voucher codes are masked, prices and % off kept", () => {
  assert.equal(maskCodes("Use code: BHMYSTERY to reveal."), "Use code: {CODE} to reveal.");
  assert.equal(maskCodes("FLASH EXTRA 15% OFF. USE CODE: 15EXTRA."), "FLASH EXTRA 15% OFF. USE CODE: {CODE}.");
  assert.equal(maskCodes("an extra 10% off with code EXTRA"), "an extra 10% off with code {CODE}");
  assert.equal(maskCodes("Voucher OMIOX10NC inside"), "Voucher {CODE} inside");
  assert.equal(maskCodes("Use code: GRAB10!"), "Use code: {CODE}!");
  // Lower-case words after "code" are not codes; nothing else changes.
  assert.equal(maskCodes("Use the code to unlock £10 off"), "Use the code to unlock £10 off");
  assert.equal(maskCodes("Up to 70% off, from £16"), "Up to 70% off, from £16");
});

test("personalised pushes are never quoted", () => {
  for (const t of [
    "For you: giggle animals.",
    "You haven't finished your last drama. Continue Watching",
    "Continue watching the episode where you left off!",
    "Unfinished? Unlock the next episode now",
    "Wishlist update. Your saved favourites are back.",
    "Good morning! Your check-in coins are ready.",
    "YAY, you're officially in the club. Enjoy 10% off",
    "Still thinking about the items in your basket?",
    "Recommended: a new series",
  ]) {
    assert.equal(isPersonalised(t), true, t);
    assert.equal(quotable(t), null, t);
  }
  for (const t of ["40% to 70% off the winter edit", "All 72 episodes free for a limited time", "Your wallet will thank you."]) {
    assert.equal(isPersonalised(t), false, t);
  }
});

test("pickPushes dedupes, filters, masks and spreads over the weeks", () => {
  const recs = [
    { at: "2026-12-27T18:05:00Z", text: "Use code: BHMYSTERY to reveal." },
    { at: "2026-12-27T18:05:01Z", text: "Use code: BHMYSTERY to reveal." },
    { at: "2026-12-27T09:00:00Z", text: "Continue watching where you left off" },
    { at: "2026-12-26T09:00:00Z", text: "Boxing Day deals" },
    { at: "2026-12-25T09:00:00Z", text: "Merry Christmas" },
    { at: "2026-12-18T09:00:00Z", text: "Week two" },
    { at: "2026-12-01T09:00:00Z", text: "Week four" },
    { at: "2026-11-20T09:00:00Z", text: "Too old" },
  ];
  const out = pickPushes(recs, { to: "2026-12-27", weeks: 4, perWeek: 2 });
  assert.deepEqual(out.map((r) => r.text), ["Use code: {CODE} to reveal.", "Boxing Day deals", "Week two", "Week four"]);
});

test("spread picks evenly spaced items", () => {
  assert.deepEqual(spread(["a", "b", "c", "d", "e", "f"], 3), ["a", "c", "e"]);
  assert.deepEqual(spread(["a", "b"], 3), ["a", "b"]);
});

test("coverage label, window and quote time", () => {
  assert.match(coverageLabel(0.93), /^Coverage: good/);
  assert.match(coverageLabel(0.6), /^Coverage: fair/);
  assert.match(coverageLabel(0.2), /^Coverage: thin/);
  assert.equal(coverageLabel(undefined), "Coverage: not graded");
  assert.equal(windowText("2026-12-27"), "4 weeks to 27 Dec 2026");
  assert.equal(quoteWhen("2026-12-27T18:05:53Z"), "Sun 27 Dec, 18:05");
});

test("pickSample: unknown market is null, unknown brand falls back to the first", () => {
  assert.equal(pickSample(DATA, "nope", ""), null);
  const r = pickSample(DATA, "short-drama", "reelshort");
  assert.equal(r.brand.slug, "reelshort");
  assert.equal(pickSample(DATA, "short-drama", "zzz").brand.slug, DATA.markets["short-drama"].brands[0].slug);
  assert.equal(SAMPLE_PATH, `/sample/${SAMPLE_MARKETS[0].key}`);
});

test("the shipped snapshot: every market present, dated, no counts, quotes clean", () => {
  assert.match(DATA.to, /^\d{4}-\d{2}-\d{2}$/);
  for (const { key } of SAMPLE_MARKETS) {
    const m = DATA.markets[key];
    assert.ok(m && m.brands.length, key);
    for (const b of m.brands) {
      assert.equal(b.days.length, 28, `${b.slug} has 4 weeks of days`);
      assert.ok(b.days.every((d) => d.date >= DATA.from && d.date <= DATA.to), b.slug);
      assert.ok(b.pushes.length > 0, `${b.slug} has quotes`);
      for (const p of b.pushes) {
        assert.equal(quotable(p.text), p.text, `${b.slug} quote is filtered and masked: ${p.text}`);
      }
      for (const t of b.tabs) for (const i of t.items) assert.ok(i.share >= 0 && i.share <= 1, `${b.slug} ${i.label} is a share`);
      // No count-like fields (decision 47).
      assert.doesNotMatch(JSON.stringify(b), /"(count|n|total|pushes_count|volume)":/);
    }
  }
});
