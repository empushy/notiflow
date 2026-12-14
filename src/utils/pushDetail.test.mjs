import test from "node:test";
import assert from "node:assert/strict";

import { agoText, labelGroups, localWhen, parseEntry, plainLabel, runs, sourceLine, spansFor, titleLength } from "./pushDetail.js";

// Shaped like a live /web/notification-text row (2026-12-14), brand and text invented.
const ROW = {
  appName: "Harbour & Pine",
  appPackage: "com.example.harbour",
  genre: "Shopping",
  posted: "Sun, 13 Dec 2026 20:00:15 GMT",
  text: "Big Winter Steals!. Save up to 50% on selected favourites. Limited time only. Shop now.",
  context_awareness: [
    { definition: "References a discount offer.", matches: ["Save up to 50%"], strength: 5, value: "Discount" },
    { definition: "Limited time.", matches: ["Limited time only"], strength: 5, value: "Limited Timeframe" },
  ],
  promotions: [{ matches: [], value: "{'value': 'None', 'definition': 'No explicit terms or conditions.', 'strength': 5, 'matches': []}" }],
  specific_promotion_details: { terms_and_conditions: [{ definition: "No explicit terms or conditions.", matches: [], strength: 5, value: "None" }] },
};

test("no raw dicts, no [object Object], no None chips", () => {
  const groups = labelGroups(ROW);
  const all = JSON.stringify(groups.map((g) => g.chips.map((c) => c.label)));
  assert.doesNotMatch(all, /\{|object Object|None/);
  assert.deepEqual(groups.map((g) => g.key), ["context_awareness"]); // empty groups are dropped
  assert.deepEqual(groups[0].chips.map((c) => c.label), ["Discount", "Limited time"]);
  assert.equal(groups[0].chips[0].definition, "References a discount offer.");
});

test("a stringified Python dict with a real value becomes a chip with its matches", () => {
  const e = parseEntry("{'value': 'Free Shipping', 'definition': 'Delivery is free.', 'strength': 4, 'matches': ['free delivery', \"it's free\"]}");
  assert.equal(e.value, "Free Shipping");
  assert.equal(e.definition, "Delivery is free.");
  assert.deepEqual(e.matches, ["free delivery", "it's free"]);
  assert.equal(plainLabel(e.value), "Free delivery");
  const g = labelGroups({ text: "Get free delivery today", promotions: [{ value: "{'value': '20% Off', 'matches': ['free delivery']}", matches: [] }] });
  assert.equal(g[0].label, "Offer");
  assert.equal(g[0].chips[0].label, "20% Off");
  assert.deepEqual(g[0].chips[0].spans, [{ start: 4, end: 17 }]);
});

test("JSON strings and nested objects parse too; tone words never count as offers", () => {
  assert.equal(parseEntry('{"value":"Seasonal","matches":["Christmas"]}').value, "Seasonal");
  assert.equal(parseEntry({ value: { value: "Bundle" } }).value, "Bundle");
  const g = labelGroups({ text: "x", promotions: ["Excitement", "Bundle"], emotional_tone: [{ value: "Excitement", matches: [] }] });
  assert.deepEqual(g.map((x) => [x.label, x.chips.map((c) => c.label)]), [["Offer", ["Bundle"]], ["Tone", ["Excitement"]]]);
});

test("plainLabel: sentence case for Title Case and CAPS, keeps odd casing", () => {
  assert.equal(plainLabel("Limited Timeframe"), "Limited time");
  assert.equal(plainLabel("SEASONAL"), "Seasonal");
  assert.equal(plainLabel("Product Launch"), "Product launch");
  assert.equal(plainLabel("% off"), "% off");
  assert.equal(plainLabel("call_to_action"), "Call to action");
});

test("runs split the title and marks without rewriting the text", () => {
  const t = ROW.text;
  const L = titleLength(t);
  assert.equal(t.slice(0, L), "Big Winter Steals!. ");
  const r = runs(t, spansFor(t, ["Save up to 50%"]), L);
  assert.equal(r.map((x) => x.text).join(""), t);
  assert.deepEqual(r.filter((x) => x.mark).map((x) => x.text), ["Save up to 50%"]);
  assert.ok(r[0].title && !r[1].title);
  assert.equal(titleLength("no title here"), 0);
});

test("time: local wording and coarse ago", () => {
  assert.match(localWhen(ROW.posted, { locale: "en-IE", timeZone: "Europe/Dublin" }), /Sun.*13 Dec.*20:00/);
  assert.match(localWhen(ROW.posted, { locale: "en-US", timeZone: "America/New_York" }), /15:00/);
  const now = Date.parse("2026-12-13T23:00:15Z");
  assert.equal(agoText(ROW.posted, now), "3 hours ago");
  assert.equal(agoText("not a date", now), "");
});

test("source line: web push or the store category", () => {
  assert.equal(sourceLine(ROW), "Shopping");
  assert.equal(sourceLine({ appPackage: "com.android.chrome", genre: "Communication" }), "Web push");
  assert.equal(sourceLine({}), "");
});
