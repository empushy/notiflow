// node --test src/utils/marketView.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { comeWith } from "./emailDash.js";
import { dayText, earliestSince, findMarketCard, historyState, longTrend, marketViewLabel, monthText, possessive, thinCoverageLine, weekChangeLine } from "./marketView.js";

test("possessive: names ending in s take the apostrophe alone (persona re-run item 12)", () => {
  assert.equal(possessive("The Irish Times"), "The Irish Times'");
  assert.equal(possessive("Etsy"), "Etsy's");
  assert.equal(possessive("ASOS"), "ASOS'");
  assert.equal(possessive(""), "");
  const read = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
  for (const f of ["../pages/Coverage.jsx", "../components/explore/BrandSections.jsx", "../pages/Watchlist.jsx"])
    assert.doesNotMatch(read(f), /\}&apos;s|\}'s /, f);
});

test("view names agree with the verb: Your brands come, The first week comes", () => {
  assert.equal(comeWith(["Your brands"]), "come");
  assert.equal(comeWith(["The first week"]), "comes");
  assert.equal(comeWith(["A", "B"]), "come");
});

test("thin history: label, coverage line, API fields win", () => {
  assert.equal(monthText("2026-12"), "Dec 2026");
  assert.equal(dayText("2027-03-23"), "23 Mar 2027");
  assert.equal(
    marketViewLabel({ market: "News & weather", brand: "The Irish Times", since: "2026-12" }),
    "Market view: News & weather \u00b7 The Irish Times joins as history builds (since Dec 2026)",
  );
  const s = historyState({ since: "2026-12" }, "2026-12-29");
  assert.equal(s.thin, true);
  assert.equal(dayText(s.until), "23 Feb 2027");
  assert.equal(thinCoverageLine(s), "Tracked \u00b7 thin history (since Dec 2026) \u00b7 market view used until 23 Feb 2027");
  assert.equal(historyState({ since: "2023-10" }, "2026-12-29").thin, false);
  assert.equal(thinCoverageLine(historyState({ since: "2023-10" }, "2026-12-29")), "");
  assert.equal(historyState({ since: "2023-10", thin: true, market_view_until: "2027-01-31" }, "2026-12-29").thin, true);
  assert.equal(earliestSince([{ since: "2026-12" }, { since: "2025-02" }]), "2025-02");
});

test("market teasers: card lookup, week change in words, long trend needs 26 points", () => {
  const ov = { markets: [{ key: "news", label: "News & weather", weekly_index: [{ week: "2026-12-14", index: 95 }, { week: "2026-12-21", index: 118 }] }] };
  assert.equal(findMarketCard(ov, "news").key, "news");
  assert.equal(findMarketCard(ov, "News & weather").key, "news");
  assert.equal(findMarketCard(ov, "all"), null);
  assert.equal(weekChangeLine(ov.markets[0], "News & weather"), "The average news & weather app sent 18% more pushes in the week of 21 Dec than in its usual week.");
  assert.equal(weekChangeLine({ weekly_index: [{ week: "2026-12-21", index: 104 }] }, "News"), "");
  assert.equal(longTrend([{ week: "2026-01-05", index: 100 }]), null);
  assert.equal(longTrend(Array.from({ length: 52 }, (_, i) => ({ week: `w${i}`, index: 100 }))).length, 52);
});
