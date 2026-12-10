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

test("examples: every card gets one; API _examples first, backstop never empties a card", async () => {
  const { labelExamples } = await import("./toneFeed.js");
  const T = {
    "2026-W48": { A: { share: 0.5 }, B: { share: 0.5 } },
    _examples: {
      A: [{ text: "Watch The Simpsons tonight", matches: ["tonight"] }, { text: "Your weekend deals are here", matches: [] },
          { text: "New in: fresh picks for you" }],
      B: [{ text: "Come back to Chatdi tonight", matches: "['Come back']" }],
    },
  };
  assert.deepEqual(labelExamples(T, "A", 2, TODAY).map((e) => e.text), ["Your weekend deals are here", "New in: fresh picks for you"]);
  assert.deepEqual(labelExamples(T, "B", 2, TODAY), [{ text: "Come back to Chatdi tonight", matches: ["Come back"] }]);
  assert.deepEqual(labelExamples(T, "C", 2, TODAY), []);
  // older per-tab response: a brand-naming but safe example is still shown when it is the only one
  const old = { "2026-W48": { X: { share: 1, example_notification: "Come back to Chatdi and continue chatting" } },
    "2026-W47": { X: { share: 1, example_notification: "Leader shot while returning" } } };
  assert.deepEqual(labelExamples(old, "X", 2, TODAY).map((e) => e.text), ["Come back to Chatdi and continue chatting"]);
});

test("tone feed data: one shared request for all tabs, cached, per-tab fallback on an older API", async () => {
  const D = await import("./toneFeedData.js");
  D._resetToneFeedCache();
  const urls = [];
  const bundle = { months: 3, tabs: { emotional_tone: { "2026-W48": { Joy: { share: 1 } } } } };
  const ok = (body) => ({ ok: true, json: async () => body });
  const fetchImpl = async (u) => { urls.push(u); return ok(bundle); };
  const [a, b] = await Promise.all([D.loadToneFeed("https://api", { fetchImpl }), D.loadToneFeed("https://api", { fetchImpl })]);
  assert.equal(a, b);
  assert.deepEqual(urls, ["https://api/web/tone-feed?months=3"]);
  await D.loadToneFeed("https://api", { fetchImpl });            // fresh copy: no new request
  assert.equal(urls.length, 1);
  assert.equal(D.cachedToneFeed().data, bundle);
  assert.equal(D.tabKey("Call-to-Emotion"), "call_to_emotion");
  assert.equal(D.tabKey("Promotions"), "promotions");

  D._resetToneFeedCache();
  const seen = [];
  const older = async (u) => {
    seen.push(u);
    return u.includes("/tone-feed") ? { ok: false, status: 404 } : ok({ "2026-W48": { X: { share: 1 } } });
  };
  const data = await D.loadToneFeed("https://api", { fetchImpl: older, force: true });
  assert.deepEqual(Object.keys(data.tabs).sort(), [...D.TAB_KEYS].sort());
  assert.equal(seen.length, 6);
  assert.ok(seen.some((u) => u.includes("filter=Call-To-Emotion&months=3")));
});

test("tone feed data: a warming API (503) is retried, never replaced by empty tabs", async () => {
  const D = await import("./toneFeedData.js");
  D._resetToneFeedCache();
  const seen = [];
  const warm = (n) => async (u) => {
    seen.push(u);
    return seen.length <= n
      ? { ok: false, status: 503, headers: { get: () => "5" } }
      : { ok: true, status: 200, json: async () => ({ months: 3, tabs: { promotions: {} } }) };
  };
  const data = await D.loadToneFeed("https://api", { fetchImpl: warm(2), force: true, delayMs: 1 });
  assert.deepEqual(Object.keys(data.tabs), ["promotions"]);
  assert.equal(seen.length, 3);
  assert.ok(seen.every((u) => u.endsWith("/web/tone-feed?months=3")));     // no per-tab fallback on 503

  D._resetToneFeedCache();
  seen.length = 0;
  await assert.rejects(D.loadToneFeed("https://api", { fetchImpl: warm(99), force: true, delayMs: 1 }));
  assert.equal(seen.length, D.WARM_TRIES);
  assert.equal(D.cachedToneFeed(), null);                                    // nothing cached after a failure
});

// Live bug 2026-12-10 (Explore > Tone "loads nothing"): right after an API restart the tone builder serves a
// partial first build (newest weeks only, often just the current, incomplete week, which the chart drops). The
// per-tab loader cached that answer for the whole session, so Tone stayed empty until a full reload.
test("tone tab: an answer with no complete week is not cached; the next load asks again", async () => {
  const D = await import("./toneFeedData.js");
  D._resetToneFeedCache();
  const today = new Date(Date.UTC(2026, 11, 10));                 // Thu 10 Dec 2026, week 2026-W49
  const partial = { "2026-W49": { Joy: { share: 1 } }, _featured: {} };
  const full = { "2026-W47": { Joy: { share: 0.5 } }, "2026-W48": { Joy: { share: 0.4 } }, "2026-W49": { Joy: { share: 1 } } };
  assert.equal(D.hasCompleteWeek(partial, today), false);
  assert.equal(D.hasCompleteWeek(full, today), true);
  assert.equal(D.hasCompleteWeek({}, today), false);
  let n = 0;
  const fetchImpl = async () => ({ ok: true, status: 200, json: async () => (++n === 1 ? partial : full) });
  const first = await D.loadToneTab("https://api", "Emotional Tone", { fetchImpl, today });
  assert.equal(first, partial);
  const second = await D.loadToneTab("https://api", "Emotional Tone", { fetchImpl, today });
  assert.equal(second, full);                                     // asked again, not the cached partial answer
  await D.loadToneTab("https://api", "Emotional Tone", { fetchImpl, today });
  assert.equal(n, 2);                                             // a complete answer is cached
});
