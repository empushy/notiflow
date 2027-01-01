// Regression tests for the push detectors (Push Decoder + Grade your push): node --test src/utils/tools/pushSignals.test.mjs
// Gold set: detector-gold.jsonl, one push per line {id, title, body, labels, spans:[{field,start,end,label,text}]}.
// Labels were written by hand; spans were drafted from the rules and checked by hand. Score any detector
// (e.g. a language model) with scoreDetector(gold, results) from detectors.js.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { detectPromoCode, eventsIn, pushSignals } from "./pushSignals.js";
import { parseJsonl, rulesDetector, scoreDetector, spanSegments } from "./detectors.js";
import { bench } from "./toolsCore.js";
import { grade } from "./gradeCore.js";

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), "utf8"));
const B = bench.normalise(read("../../../public/tools/data/benchmarks.json"));
const GOLD = parseJsonl(fs.readFileSync(new URL("./detector-gold.jsonl", import.meta.url), "utf8"));
const name = (g) => `${g.id} ${g.title} | ${g.body}`;

test(`gold set has at least 25 pushes (${GOLD.length}) and spans match their text`, () => {
  assert.ok(GOLD.length >= 25);
  for (const g of GOLD) for (const s of g.spans) assert.equal(g[s.field].slice(s.start, s.end), s.text, `${g.id} ${s.text}`);
});

test("rules detector scores 1.0 on the gold set (labels and exact spans)", () => {
  const sc = scoreDetector(GOLD, GOLD.map((g) => rulesDetector.detect(g.title, g.body)));
  for (const k of Object.keys(sc.labels)) {
    assert.equal(sc.labels[k].precision, 1, `${k} precision`);
    assert.equal(sc.labels[k].recall, 1, `${k} recall`);
  }
  assert.equal(sc.offer_type_accuracy, 1);
  assert.equal(sc.headline_pct_accuracy, 1);
  assert.equal(sc.spans_exact.precision, 1);
  assert.equal(sc.spans_exact.recall, 1);
});

test("features read labels only from the detector Result passed in; none = no labels (no rule fallback)", () => {
  const s = { labels: { discount: false, personalised: true }, spans: [] };
  assert.equal(bench.features(B, "x", "y", s).personalised, true);
  const none = bench.features(B, "Hi Aoife, welcome back", "Use code XMAS for Christmas");
  assert.equal(none.personalised, false);
  assert.equal(none.promoCode, false);
  assert.deepEqual(none.events, []);
  assert.deepEqual(none.spans, []);
});

for (const g of GOLD) {
  const L = g.labels;
  test(`signals: ${name(g)}`, () => {
    const s = pushSignals(g.title, g.body);
    assert.equal(s.personal.personalised, L.personalised, "personalised");
    assert.equal(s.discount.named, L.discount, "discount named");
    assert.equal(s.discount.headlinePct, L.headline_pct, "headline %");
    assert.equal(s.promo.found, L.promo_code, "promo code");
    assert.equal(s.discount.offerType, L.offer_type, "offer type");
    assert.deepEqual(s.events, L.seasonal, "events");
  });

  // What the two pages read from a detector Result: bench.features (Grade + Decoder). The rules stand in for the model.
  test(`tools agree: ${name(g)}`, () => {
    const f = bench.features(B, g.title, g.body, rulesDetector.detect(g.title, g.body));
    assert.equal(f.personalised, L.personalised, "personalised");
    assert.equal(f.discountNamed, L.discount, "discount named");
    assert.equal(f.headlinePct, L.headline_pct, "headline %");
    assert.equal(f.promoCode, L.promo_code, "promo code");
    assert.equal(f.discountInfo.offerType, L.offer_type, "offer type");
  });
}

test("Reported case: greeting, welcome back, 50% sale, Christmas", () => {
  const s = pushSignals("Merry Christmas", "Hi Aoife, welcome back. Enjoy a 50% sale in store today.");
  assert.equal(s.personal.name, "Aoife");
  assert.deepEqual(s.personal.reasons, ["first-name greeting", "welcome back"]);
  assert.equal(s.discount.headlinePct, 50);
  assert.deepEqual(s.events, ["Christmas"]);
});

test("Grade your push reads the reported cases like the decoder", () => {
  const b = "Hi Aoife, welcome back. Enjoy a 50% sale in store today.";
  const det = (t, x) => rulesDetector.detect(t, x); // a fixed stand-in for the model's Result
  const r = grade(B, "Merry Christmas", b, "", det("Merry Christmas", b), { contract: false });
  const heads = r.rows.map((x) => x.head).join(" | ");
  assert.match(heads, /Names a % discount \(50%\)/);
  assert.match(heads, /Personalised, like/);
  assert.match(heads, /seasonal moment \(Christmas\)/);
  // outward data contract (default on): no Personalised row; the seasonal moment stays (seasonal v4 is validated)
  const on = grade(B, "Merry Christmas", b, "", det("Merry Christmas", b)).rows.map((x) => x.head).join(" | ");
  assert.doesNotMatch(on, /Personalised/);
  assert.match(on, /seasonal moment \(Christmas\)/);
  assert.match(on, /Names a % discount \(50%\)/);
  assert.doesNotMatch(r.tip, /Name the offer/);
  const r2 = grade(B, "Merry Christmas", b + " Use 'xmas'", "", det("Merry Christmas", b + " Use 'xmas'"));
  assert.match(r2.rows.map((x) => x.head).join(" | "), /a promo code \(xmas\)/);
  const r3 = grade(B, "Weekend sale", "BOGOF on all snacks", "", det("Weekend sale", "BOGOF on all snacks"));
  assert.match(r3.rows.map((x) => x.head).join(" | "), /Names an offer: buy one, get one/);
});

test("promo code forms, any case, any quotes", () => {
  for (const [txt, code] of [
    ["Use 'xmas' for 20% off", "xmas"], ["use code XMAS", "XMAS"], ["code: xmas", "xmas"], ['with code "XMAS10"', "XMAS10"],
    ["Use “xmas” at checkout", "xmas"], ["Use ‘Xmas’ at checkout", "Xmas"], ["voucher XMAS", "XMAS"], ["CODE: Xmas10", "Xmas10"],
  ]) {
    const r = detectPromoCode(txt);
    assert.equal(r.found, true, txt);
    assert.equal(r.code, code, txt);
  }
  for (const txt of ["promo code xmas", "Enter your voucher code at checkout"]) assert.equal(detectPromoCode(txt).found, true, txt);
  for (const txt of ["Code of conduct update", "Code red", "Dress code: black tie", "Your QR code is ready", "Use APPLE PAY", "Use NFC to pay", "Use 'Explore' to find more"])
    assert.equal(detectPromoCode(txt).found, false, txt);
});

test("names: greetings and 'Name, ...' but not places or generic greetings", () => {
  const p = (t, b = "") => pushSignals(t, b).personal.personalised;
  assert.equal(p("Merry Christmas, Aoife!"), true);
  assert.equal(p("Thanks Paul", "Your order is on its way"), true);
  assert.equal(p("James, it's back in stock"), true);
  assert.equal(p("Hello Summer"), false);
  assert.equal(p("Hi friend"), false);
  assert.equal(p("Cork, Galway and Limerick", "Same-day delivery now live"), false);
  assert.equal(p("Monday, sorted"), false);
});

// Synthetic texts only (public repo). v3 definition: the reader as an individual, not generic offer framing.
test("personalised v3: generic 'for you' / offer framing is not personalised", () => {
  const p = (t, b = "") => pushSignals(t, b).personal.personalised;
  for (const t of ["Picked for you", "Just for you: new jeans", "Recommended this week", "Your exclusive offer is here",
    "Your 20% off is waiting", "Use your coupon today", "20% off your order", "Free shipping on your purchase",
    "This item is trending", "Hello Kitty collab drops today", "Morning glory sale", "Hi to Milo from the team",
    "Hey, Capricorn: your week ahead", "Don't miss your chance", "Groupon messaged you with deals"])
    assert.equal(p(t), false, t);
});
test("personalised v3: the reader's own items, account and activity", () => {
  const p = (t, b = "") => pushSignals(t, b).personal.personalised;
  for (const t of ["Your basket is waiting", "Items in your bag are selling out", "The dress you viewed is back",
    "Based on your recent searches", "Sam invited you to play", "Pick up where you left off", "Your order has shipped",
    "You have 3 new messages", "We miss you", "Missing u already", "Your points balance is ready", "Hi Aoife, new in",
    "Emma, your wishlist misses you", "{first_name}, it's time"])
    assert.equal(p(t), true, t);
});

test("span segments for highlighting (overlaps keep both labels)", () => {
  // "your voucher" is generic offer framing under the v3 definition, so the overlap is built by hand here
  const body = "Use your voucher code at checkout";
  const r = rulesDetector.detect("", body);
  assert.equal(r.labels.personalised, false);
  const spans = [...r.spans.filter((x) => x.field === "body"), { field: "body", start: 4, end: 16, label: "personalised", text: "your voucher" }];
  const segs = spanSegments(body, spans);
  assert.equal(segs.map((x) => x.text).join(""), body);
  assert.deepEqual(segs.find((x) => x.text === "voucher").labels.sort(), ["personalised", "promo_code"]);
  assert.deepEqual(spanSegments("abc", []), [{ text: "abc", labels: [] }]);
});

test("events: one shared list", () => {
  assert.deepEqual(eventsIn("Santa's sale"), ["Christmas"]);
  assert.deepEqual(eventsIn("Order in time for Christmas"), ["Christmas", "Christmas delivery"]);
  assert.deepEqual(eventsIn("Black Friday week"), ["Black Friday"]);
});

test("discount after an ellipsis or full stop counts; longer numbers and APR don't; decimals do (offer spec 1)", () => {
  for (const b of ["Last day...20% off everything", "Ends tonight.20% off", "Hurry…30% off"]) {
    assert.equal(rulesDetector.detect("", b).labels.discount, true, b);
  }
  assert.equal(rulesDetector.detect("", "Last day...20% off everything").labels.headline_pct, 20);
  for (const b of ["Rates from 1.5% APR off peak", "Up 120% off the charts"]) {
    assert.equal(rulesDetector.detect("", b).labels.headline_pct, null, b);
  }
  assert.equal(rulesDetector.detect("", "Was 2,5% off").labels.headline_pct, 2.5);
});
