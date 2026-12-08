// Regression tests for the shared push signals (Push Decoder + Grade your push): node --test src/utils/tools/pushSignals.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { CASES } from "./pushSignals.cases.mjs";
import { decodePush, detectPromoCode, eventsIn, pushSignals } from "./pushSignals.js";
import { bench } from "./toolsCore.js";
import { predict } from "./decoderCore.js";
import { grade } from "./gradeCore.js";

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), "utf8"));
const B = bench.normalise(read("../../../public/tools/data/benchmarks.json"));
const M = read("../../../public/tools/data/decoder-model.json");
const name = (c) => `${c.t} | ${c.b}`;

test(`regression set has at least 25 cases (${CASES.length})`, () => {
  assert.ok(CASES.length >= 25);
});

for (const c of CASES) {
  test(`signals: ${name(c)}`, () => {
    const s = pushSignals(c.t, c.b);
    assert.equal(s.personal.personalised, c.pers, "personalised");
    assert.equal(s.discount.named, c.disc, "discount named");
    assert.equal(s.discount.headlinePct, c.pct, "headline %");
    assert.equal(s.promo.found, c.code, "promo code");
    assert.equal(s.discount.offerType, c.type, "offer type");
    if (c.events) assert.deepEqual(s.events, c.events, "events");
  });

  // What the two pages actually read: bench.features (Grade + Decoder) and the decoder's final offer reading.
  test(`tools agree: ${name(c)}`, () => {
    const f = bench.features(B, c.t, c.b);
    assert.equal(f.personalised, c.pers, "personalised");
    assert.equal(f.discountNamed, c.disc, "discount named");
    assert.equal(f.headlinePct, c.pct, "headline %");
    assert.equal(f.promoCode, c.code, "promo code");
    const d = decodePush(M, predict(M, bench.joined(c.t, c.b)), f);
    assert.equal(d.offerType, c.type, "decoder offer type");
    assert.equal(d.discount, c.disc, "decoder discount");
  });
}

test("Kieran's case: greeting, welcome back, 50% sale, Christmas", () => {
  const s = pushSignals("Merry Christmas", "Hi Kieran, welcome back. Enjoy a 50% sale in store today.");
  assert.equal(s.personal.name, "Kieran");
  assert.deepEqual(s.personal.reasons, ["first-name greeting", "welcome back"]);
  assert.equal(s.discount.headlinePct, 50);
  assert.deepEqual(s.events, ["Christmas"]);
});

test("Grade your push reads Kieran's cases like the decoder", () => {
  const b = "Hi Kieran, welcome back. Enjoy a 50% sale in store today.";
  const r = grade(B, "Merry Christmas", b, "");
  const heads = r.rows.map((x) => x.head).join(" | ");
  assert.match(heads, /Names a % discount \(50%\)/);
  assert.match(heads, /Personalised, like/);
  assert.match(heads, /seasonal moment \(Christmas\)/);
  assert.doesNotMatch(r.tip, /Name the offer/);
  const r2 = grade(B, "Merry Christmas", b + " Use 'xmas'", "");
  assert.match(r2.rows.map((x) => x.head).join(" | "), /a promo code \(xmas\)/);
  const r3 = grade(B, "Weekend sale", "BOGOF on all snacks", "");
  assert.match(r3.rows.map((x) => x.head).join(" | "), /Names an offer: buy one, get one/);
});

test("promo code forms, any case, any quotes", () => {
  for (const [txt, code] of [
    ["Use 'xmas'", "xmas"], ["use code XMAS", "XMAS"], ["code: xmas", "xmas"], ['with code "XMAS10"', "XMAS10"],
    ["Use “xmas” at checkout", "xmas"], ["Use ‘Xmas’", "Xmas"], ["voucher XMAS", "XMAS"], ["CODE: Xmas10", "Xmas10"],
  ]) {
    const r = detectPromoCode(txt);
    assert.equal(r.found, true, txt);
    assert.equal(r.code, code, txt);
  }
  for (const txt of ["promo code xmas", "Enter your voucher code at checkout"]) assert.equal(detectPromoCode(txt).found, true, txt);
  for (const txt of ["Code of conduct update", "Code red", "Dress code: black tie", "Your QR code is ready", "Use APPLE PAY", "Use NFC to pay"])
    assert.equal(detectPromoCode(txt).found, false, txt);
});

test("names: greetings and 'Name, ...' but not places or generic greetings", () => {
  const p = (t, b = "") => pushSignals(t, b).personal.personalised;
  assert.equal(p("Merry Christmas, Kieran!"), true);
  assert.equal(p("Thanks Paul", "Your order is on its way"), true);
  assert.equal(p("James, it's back in stock"), true);
  assert.equal(p("Hello Summer"), false);
  assert.equal(p("Hi friend"), false);
  assert.equal(p("Cork, Galway and Limerick", "Same-day delivery now live"), false);
  assert.equal(p("Monday, sorted"), false);
});

test("events: one shared list", () => {
  assert.deepEqual(eventsIn("Santa's sale"), ["Christmas"]);
  assert.deepEqual(eventsIn("Order in time for Christmas"), ["Christmas", "Christmas delivery"]);
  assert.deepEqual(eventsIn("Black Friday week"), ["Black Friday"]);
});
