import test from "node:test";
import assert from "node:assert/strict";
import { sparkPoints, summariseTone, topLabels } from "./toneFeed.js";

const TODAY = new Date("2026-12-08T10:00:00Z");   // Tue; the current %U week starts Sun 6 Dec = 2026-W49
const API = {
  "2026-W47": { Excitement: { share: 0.6, avg_intensity: 0.8, example_posted: "2026-11-23", example_appName: "A" },
                Urgency: { share: 0.4, avg_intensity: 0.6, example_posted: "2026-11-24", example_appName: "B" } },
  "2026-W48": { Excitement: { share: 0.2, avg_intensity: 0.4, example_posted: "2026-11-30", example_appName: "C" },
                None: { share: 0.8 } },
  "2026-W49": { Excitement: { share: 1, example_posted: "2026-12-07" } },   // current week: dropped
};

test("cards are mean weekly shares, newest example, no current week", () => {
  const { data, labels, stats } = summariseTone(API, TODAY);
  assert.deepEqual(data.map((d) => d.date), ["2026-W47", "2026-W48"]);
  assert.deepEqual(labels, ["Excitement", "Urgency"]);
  assert.equal(stats.Excitement.share, 0.4);              // (0.6 + 0.2) / 2
  assert.equal(stats.Urgency.share, 0.2);                 // (0.4 + 0) / 2
  assert.equal(stats.Excitement.avg_intensity, "0.70");   // (0.6*0.8 + 0.2*0.4) / 0.8
  assert.equal(stats.Excitement.example_appName, "C");
  assert.equal(data[1].Excitement, 0.2);
});

test("no counts ever reach the cards; empty input is empty", () => {
  const { stats } = summariseTone(API, TODAY);
  assert.ok(!JSON.stringify(stats).includes("count"));
  assert.deepEqual(summariseTone({}, TODAY), { data: [], labels: [], stats: {} });
  assert.deepEqual(summariseTone(undefined, TODAY).labels, []);
});

test("sparkline points span the box, flat series sit mid-height", () => {
  assert.equal(sparkPoints([0, 1], 10, 10, 0), "0,10 10,0");
  assert.equal(sparkPoints([0.5, 0.5, 0.5], 10, 10, 0), "0,5 5,5 10,5");
  assert.equal(sparkPoints([], 10, 10), "");
});

test("topLabels keeps the top three with a full weekly series", () => {
  const top = topLabels(summariseTone(API, TODAY), 3);
  assert.deepEqual(top.map((t) => t.label), ["Excitement", "Urgency"]);
  assert.deepEqual(top[1].series, [0.4, 0]);
  assert.equal(top[0].share, 0.4);
});

test("relativeTime reads like a push timestamp", async () => {
  const { relativeTime } = await import("./toneFeed.js");
  assert.equal(relativeTime("Sun, 06 Dec 2026 10:00:00 GMT", TODAY), "2d ago");
  assert.equal(relativeTime("2026-12-08T07:00:00Z", TODAY), "3h ago");
  assert.equal(relativeTime("2026-11-10T10:00:00Z", TODAY), "4w ago");
  assert.equal(relativeTime("2026-04-16T09:30:00Z", TODAY), "7mo ago");
  assert.equal(relativeTime(null, TODAY), "");
  assert.equal(relativeTime("nope", TODAY), "");
});

test("examples: newest first, distinct, English and non-sensitive only, no sender", async () => {
  const { labelExamples, parseMatches, highlightParts, isShowable } = await import("./toneFeed.js");
  const T = {
    "2026-W46": { CTA: { share: 0.3, example_notification: "Check in to unlock more chapters!", matches: "['Check in']", example_appName: "A" } },
    "2026-W47": { CTA: { share: 0.3, example_notification: "Breaking News. Leader shot while returning", matches: "['shot']" } },
    "2026-W48": { CTA: { share: 0.3, example_notification: "Bravo. Your new look is here: shop the edit now", matches: ["shop the edit"], example_appName: "Bravo" } },
    "2026-W49": { CTA: { share: 0.3, example_notification: "Current week, never shown" } },
  };
  const ex = labelExamples(T, "CTA", 2, TODAY);
  assert.deepEqual(ex.map((e) => e.text), ["Your new look is here: shop the edit now", "Check in to unlock more chapters!"]);
  assert.ok(!JSON.stringify(ex).includes("appName"));
  assert.deepEqual(parseMatches("['Check in', \"it's here\"]"), ["Check in", "it's here"]);
  assert.equal(isShowable("Detienen a Pablo, en el aeropuerto de Barajas"), false);
  assert.equal(isShowable("Get the new template now", "Chrome"), false);
  assert.equal(isShowable("Aapki life me kab hogi dhan varsha. Join Free Yogi Live now"), false);
  const { stripSender, namesBrand } = await import("./toneFeed.js");
  assert.equal(stripSender("TwinCoconuts. Top tips for your week", "YouTube"), "Top tips for your week");
  assert.equal(stripSender("Pause — Read This. A fresh perspective is waiting."), "Pause — Read This. A fresh perspective is waiting.");
  assert.equal(namesBrand("Come back to Chatdi and continue chatting"), true);
  assert.equal(namesBrand("Top 5 Times The Simpsons Referenced Toy Story"), true);
  assert.equal(namesBrand("Ready when you are. Take 2 minutes to review"), false);
  assert.equal(namesBrand("Your order from shopnow is ready", "ShopNow"), true);
  assert.deepEqual(highlightParts("Check in to unlock", ["check in"]), [{ text: "Check in", hit: true }, { text: " to unlock", hit: false }]);
});
