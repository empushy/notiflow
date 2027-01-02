// node --test src/utils/briefState.test.mjs  (persona run 9 R9-3 / R9-4 / R9-9)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { briefState, dayName, firstBriefLine } from "./briefState.js";
import { starCountText } from "./starred.js";

const code = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("the day the first brief lands reads as a weekday and date", () => {
  assert.equal(dayName("2027-01-04"), "Monday 4 Jan");
  assert.equal(dayName("nope"), "");
  assert.equal(firstBriefLine("Monday 4 Jan"), "Your first brief arrives Monday 4 Jan.");
  assert.equal(firstBriefLine("", true), "Your first full brief arrives Monday.");
});

test("every brief answer maps to a state; no_brief is 'first', never 'no brief'", () => {
  assert.deepEqual(briefState(404, { error: "no_brief", next_brief: "2027-01-04" }), { kind: "first", next: "Monday 4 Jan" });
  assert.equal(briefState(404, { error: "no_brands" }).kind, "no_brands");
  assert.equal(briefState(200, { provisional: true, next_brief: "2027-01-04" }).kind, "provisional");
  assert.equal(briefState(200, { lines: [] }).kind, "ready");
  assert.equal(briefState(403, {}).kind, "no_access");
  assert.equal(briefState(500, {}).kind, "error");
});

test("the brief page never says there is no brief when run 9 is on", () => {
  const src = code("../pages/watch/Brief.jsx");
  assert.match(src, /RUN9_BRIEF/);
  assert.match(src, /firstBriefLine/);
});

test("paid star count names the Watchlist limit, free keeps free stars", () => {
  assert.equal(starCountText(["a", "b"], 5, "paid"), "2 of 5 Watchlist brands");
  assert.equal(starCountText(["a", "b"], 3), "2 of 3 free stars");
  assert.equal(starCountText(["a"], null, "paid"), null);
});

test("nothing promises alerts that are not sent (R9-4)", () => {
  assert.match(code("../routes.jsx"), /RUN9_BRIEF && !PUSH_ALERTS \? \[\{ from: "\/alerts", to: "\/watch\/brief" \}\]/);
  const watch = code("../pages/watch/Watch.jsx");
  assert.match(watch, /!RUN9_BRIEF && s\.me\.alerts_enabled/);
  assert.match(code("../components/ui/LandingDetail.jsx"), /RUN9_BRIEF\s*\?\s*"[^"]*weekly brief every Monday\."/);
  // the links to the /alerts sign-up page stay behind the off-by-default PUSH_ALERTS flag
  for (const p of ["../pages/push/ThisWeek.jsx", "../pages/push/BrandPushes.jsx"]) {
    const src = code(p);
    const i = src.indexOf("/alerts");
    assert.ok(i > 0 && src.lastIndexOf("FEATURE_PUSH_ALERTS &&", i) > 0, p);
  }
});
