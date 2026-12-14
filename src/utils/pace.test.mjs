// Week pace wording (Kieran 2026-12-14): changes against the usual pace, never index numbers or counts.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import {
  barGeometry, barsAria, brandPace, cutOff, dateSpan, dayShort, dayTick, dayVsAverage, indexVsUsual, paceSentence,
  paceWords, signedPct, sparkLabel, weekdaySpan,
} from "./pace.js";

const D = "–";
const M = "−";

test("dates: weekday spans, date spans, cut-off", () => {
  assert.equal(weekdaySpan("2026-12-14", "2026-12-16"), `Mon${D}Wed`);
  assert.equal(weekdaySpan("2026-12-14", "2026-12-14"), "Mon");
  assert.equal(dateSpan("2026-12-07", "2026-12-13"), `7${D}13 Dec`);
  assert.equal(dateSpan("2026-11-30", "2026-12-06"), `30 Nov${D}6 Dec`);
  assert.equal(cutOff({ data_to: "2026-12-16" }), "Counted to the end of Wed 16 Dec, Irish time.");
  assert.equal(cutOff({}), "");
});

test("pace words: on track within 10%, ahead, behind", () => {
  assert.equal(paceWords(10), "on track with");
  assert.equal(paceWords(-10), "on track with");
  assert.equal(paceWords(18), "18% ahead of");
  assert.equal(paceWords(-23), "23% behind");
  assert.equal(signedPct(12), "+12%");
  assert.equal(signedPct(-8), `${M}8%`);
  assert.equal(signedPct(0), "0%");
});

test("market sentence: so far this week, or last week with its dates", () => {
  const so = { mode: "so_far", from: "2026-12-14", to: "2026-12-16", days: 3, pct: 18 };
  assert.equal(paceSentence(so, "Shopping & beauty"), `So far this week (Mon${D}Wed): Shopping & beauty is running 18% ahead of its usual pace.`);
  assert.equal(paceSentence({ ...so, pct: -4 }, "News & weather"), `So far this week (Mon${D}Wed): News & weather is on track with its usual pace.`);
  assert.equal(paceSentence({ ...so, pct: -31 }, "Games"), `So far this week (Mon${D}Wed): Games is running 31% behind its usual pace.`);
  const last = { mode: "last_week", from: "2026-12-07", to: "2026-12-13", days: 7, pct: 17 };
  assert.equal(paceSentence(last, "Shopping & beauty"), `Last week (7${D}13 Dec): Shopping & beauty ran 17% ahead of its usual pace.`);
  assert.equal(paceSentence({ ...last, pct: 2 }, "Games"), `Last week (7${D}13 Dec): Games was on track with its usual pace.`);
  assert.equal(paceSentence(null, "x"), "");
});

test("brand pace: big figure + when; new and quiet brands say so without numbers", () => {
  const so = { pace: { mode: "so_far", from: "2026-12-14", to: "2026-12-16", pct: 42 } };
  assert.deepEqual(brandPace(so), {
    big: "+42%", small: "so far this week", sentence: `So far this week (Mon${D}Wed): 42% ahead of its usual pace.`,
  });
  assert.equal(brandPace({ pace: { ...so.pace, pct: 6 } }).big, "On track");
  const lw = brandPace({ pace: { mode: "last_week", from: "2026-12-07", to: "2026-12-13", pct: -30 } });
  assert.equal(lw.big, `${M}30%`);
  assert.equal(lw.small, `last week (7${D}13 Dec)`);
  assert.deepEqual(brandPace({ status: "new", ready: "2027-01-04" }), { big: null, small: "Weekly pace from 4 Jan", sentence: "" });
  assert.equal(brandPace({ status: "quiet" }).small, "No steady weekly rhythm");
});

test("bars: complete weeks only, this week so far flagged as current (hatched), never on last_week", () => {
  const weeks = [{ week: "2026-11-23", pct: 0 }, { week: "2026-11-30", pct: -50 }, { week: "2026-12-07", pct: 100 }];
  const g = barGeometry(weeks, { mode: "so_far", from: "2026-12-14", pct: 20 }, 4);
  assert.deepEqual(g.bars.map((b) => [b.week, b.current]), [["2026-11-23", false], ["2026-11-30", false], ["2026-12-07", false], ["2026-12-14", true]]);
  assert.equal(g.usual, 0.5);                       // top = 2x usual
  assert.equal(g.bars[2].h, 1);
  const g2 = barGeometry(weeks, { mode: "last_week", from: "2026-12-07", pct: 100 }, 4);
  assert.equal(g2.bars.some((b) => b.current), false);
  assert.equal(barGeometry([{ week: "w", pct: null }], null).bars[0].h, null);
  assert.equal(barsAria(g.bars, "Zara"), `Zara, last 3 full weeks against the usual week: 0%, ${M}50%, +100%; this week so far +20%`);
});

test("index numbers become changes", () => {
  assert.equal(indexVsUsual(85), `${M}15% vs usual`);
  assert.equal(indexVsUsual(102), "about usual");
  assert.equal(dayVsAverage(240), "2.4× its average day");
  assert.equal(dayVsAverage(130), "+30% vs its average day");
  assert.equal(dayVsAverage(95), "about its average day");
  assert.equal(dayShort(320), "3.2×");
  assert.deepEqual([0, 100, 200, 300].map(dayTick), ["0", "avg", "2×", "3×"]);
  assert.equal(sparkLabel("Games", [{ week: "a", index: 90 }, { week: "b", withheld: "x" }]), `Games: last 1 full weeks against its usual week; latest full week ${M}10% vs usual`);
});

// Decision 47 guard: no "= 100" / "usual week 100" / "index ${...}" in anything the dashboard renders.
test("no '= 100' index wording left in src", () => {
  const bad = /(?:=\s*100\b(?![\d.%])(?=[\s)"'`.,]))|usual week 100|index \$\{|\(100\)/;
  const hits = [];
  const walk = (dir) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(jsx?|mjs)$/.test(f) && !/\.test\.mjs$/.test(f)) {
        readFileSync(p, "utf8").split(/\r?\n/).forEach((line, i) => {
          const code = line.replace(/\/\/.*$/, "");
          if (bad.test(code) && !/[<>]=\s*100|===?\s*100|-\s*100|\/\s*100|\*\s*100|y\(100\)|y=\{100\}/.test(code)) hits.push(`${p}:${i + 1}: ${line.trim()}`);
        });
      }
    }
  };
  walk(new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
  assert.deepEqual(hits, []);
});
