// Persona run 6 (REQUEST-2026-12-30-persona-run6-fixes), fork F4: item 5 (one market list on Watch and the Explore
// overview, no "Web push" market), 16 (even 12-month ticks), 17 (cohort report under 5 push brands, bulk cohort link),
// 22 (email under 5 said once), 23 (/academic withheld weeks), Rachel (What changed follows the market), Jonas.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { RUN6_WEB } from "./flags.js";
import { watchOptions, withoutWebMarket } from "./utils/marketList.js";
import { evenMonthTicks, monthTicks } from "./utils/marketView.js";
import { addingLine, cohortReport, marketLabel } from "./utils/cohort.js";
import { tableRow } from "./utils/bulkCoverage.js";
import { TEACHING_CONTENTS } from "./utils/pricingPlans.js";

const src = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

const CANON = [
  { key: "retail", label: "Shopping & beauty", push: { live: true }, email: { live: true, status: "live", keys: ["retail"] } },
  { key: "streaming", label: "Entertainment & video", push: { live: true }, email: { live: false, status: "coming_soon" } },
  { key: "games", label: "Games", push: { live: true }, email: { live: false, status: "coming_soon" } },
  { key: "travel", label: "Travel & experiences", aliases: ["events", "experiences"], push: { live: false, status_line: "Brands tracked on push; market figures start once enough brands have history" }, email: { live: true, status: "live", keys: ["travel"] } },
  { key: "sports", label: "Sport", push: { live: false, status_line: "Coming" }, email: { live: false, status: "coming_soon" } },
  { key: "web", label: "Web push", push: { live: true }, email: { live: false } },
];

test("RUN6_WEB is on by default", () => assert.equal(RUN6_WEB, true));

test("Watch lists every canonical market, Travel included, in the API's order", () => {
  const digest = [{ key: "retail", label: "Shopping & beauty", soon: false }, { key: "streaming", label: "Entertainment & video", soon: false }];
  const o = watchOptions(CANON, digest);
  assert.deepEqual(o.map((x) => x.key), ["retail", "streaming", "games", "travel", "sports"]);
  assert.equal(o.find((x) => x.key === "games").exploreOnly, true);
  const tr = o.find((x) => x.key === "travel");
  assert.equal(tr.emailOnly, true);
  assert.equal(tr.soon, false);
  assert.equal(tr.email_key, "travel");
  assert.match(tr.status_line, /market figures start/);
  assert.equal(o.find((x) => x.key === "sports").soon, true);
  assert.ok(!o.some((x) => x.key === "web"));
  assert.deepEqual(watchOptions(null, digest), digest);
});

test("web push is never a market row", () => {
  assert.deepEqual(withoutWebMarket([{ key: "retail" }, { key: "web" }, { key: "WEB" }]), [{ key: "retail" }]);
  assert.equal(withoutWebMarket(null), null);
  assert.match(src("./components/explore/Sections.jsx"), /withoutWebMarket\(d0\.markets\)/);
  assert.match(src("./components/explore/FilterBar.jsx"), /withoutWebMarket\(listed0\)/);
});

test("12-month ticks: monthly up to 7 months, else even two-monthly steps", () => {
  const weeks = [];
  for (let t = Date.UTC(2025, 11, 29); t <= Date.UTC(2026, 11, 21); t += 7 * 86400000) weeks.push({ week: new Date(t).toISOString().slice(0, 10) });
  const ticks = evenMonthTicks(weeks);
  const months = ticks.map((w) => Number(w.slice(5, 7)));
  assert.ok(ticks.length <= 7 && ticks.length >= 6, String(ticks.length));
  assert.ok(months.every((m) => (m - 1) % 2 === 0), months.join(","));   // Jan, Mar, May ...
  const short = weeks.slice(0, 20);
  assert.deepEqual(evenMonthTicks(short), monthTicks(short));
  assert.match(src("./components/explore/MarketTeaser.jsx"), /ticks: evenMonthTicks\(rows\), interval: 0/);
});

test("cohort under 5 push brands offers a market report, never the five-brand report", () => {
  const few = cohortReport({ members_few: true, few: ["push", "email"], push_market_view: { key: "lifestyle" } }, "Peloton", [{ name: "A" }, { name: "B" }, { name: "C" }, { name: "D" }]);
  assert.equal(few.title, "Market report: Lifestyle & health");
  assert.doesNotMatch(few.line, /five brands,|400/);
  assert.match(few.line, /Fewer than 5 brands use push here/);
  assert.match(few.href, /^mailto:.*market%20report/);
  const m = Array.from({ length: 6 }, (_, i) => ({ name: `G${i}` }));
  const full = cohortReport({ few: ["email"] }, "Royal Match", m);
  assert.equal(full.title, "Competitor report for this cohort");
  assert.match(full.line, /five brands/);
});

test("cohort market names come from the one list", () => {
  assert.equal(marketLabel("news"), "News & weather");
  assert.equal(marketLabel("health"), "Lifestyle & health");
  assert.equal(marketLabel("nope"), "this market");
});

test("titles being added are named, nothing else", () => {
  assert.equal(addingLine({ adding: ["Candy Crush Saga", "Royal Match"] }), "Being added: Candy Crush Saga and Royal Match. They join this cohort once their pushes arrive.");
  assert.equal(addingLine({}), "");
  assert.match(src("./pages/Cohort.jsx"), /addingLine\(v\)/);
});

test("email under 5 brands is said once at the top of the cohort charts", () => {
  const s = src("./pages/Cohort.jsx");
  assert.match(s, /const emailOnce = RUN6_WEB && emailFew && !pushFew;/);
  assert.doesNotMatch(s, /\{emailFew && <Few>/);
});

test("bulk check row links the cohort page the API names", () => {
  const r = tableRow({ query: "Peloton", status: "not_tracked", similar: [{ name: "A" }, { name: "B" }, { name: "C" }, { name: "D" }], cohort: "/cohort?q=Peloton" });
  assert.equal(r.similar.length, 4);
  assert.equal(r.cohort, "/cohort?q=Peloton");
  assert.equal(tableRow({ query: "X", status: "not_tracked", cohort: "https://evil.example" }).cohort, "");
});

test("What changed stays on the picked market", () => {
  const s = src("./components/explore/Sections.jsx");
  assert.match(s, /mine\.length \? mine : RUN6_WEB && one \? \[\] : allFindings/);
  assert.match(s, /Nothing flagged for \{label\.toLowerCase\(\)\} in these weeks\./);
});

test("/academic coverage names the withheld weeks", () => {
  const line = TEACHING_CONTENTS.find(([h]) => h.startsWith("A dataset cut"))[1];
  assert.match(line, /26 Jan to 8 Feb 2026 are withheld/);
});
