// R8-19: /settings/api-keys states the 14-day trial key limits. Run: node --test src/apiKeyTrial.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { TRIAL_DAYS, dayLabel, keyPlanLines } from "./redesign/apiKeyTrial.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("dayLabel gives an absolute date", () => {
  assert.equal(dayLabel("2027-01-15"), "15 Jan 2027");
  assert.equal(dayLabel("2027-12-01T00:00:00Z"), "1 Dec 2027");
  assert.equal(dayLabel(""), "");
  assert.equal(dayLabel("junk"), "");
});

test("active self-serve trial states the 14 days, the daily cap, what it reads and the end date", () => {
  const v = keyPlanLines({ plan: "trial", daily_limit: 50, self_serve_trial: true, trial_active: true, trial_ends_on: "2027-01-15",
    reads: "the benchmark sandbox (market medians and quartiles, sample brands) and the content endpoints" });
  assert.equal(TRIAL_DAYS, 14);
  assert.equal(v.title, "14-day trial key");
  const t = v.lines.join(" ");
  assert.match(t, /50 calls a day/);
  assert.match(t, /benchmark sandbox/);
  assert.match(t, /Trial ends on 15 Jan 2027/);
  assert.match(t, /1 call a day/);
  assert.match(t, /Paid plan/);
});

test("ended trial says so with the date and the free cap", () => {
  const v = keyPlanLines({ plan: "free", daily_limit: 1, self_serve_trial: true, trial_active: false, trial_ends_on: "2026-12-20" });
  assert.equal(v.title, "Trial ended");
  assert.match(v.lines.join(" "), /ended on 20 Dec 2026.*1 call a day/);
});

test("hand-issued and free keys; no block means nothing shown", () => {
  assert.deepEqual(keyPlanLines({ plan: "pro", daily_limit: 1000, self_serve_trial: false }), { title: "Plan: pro", lines: ["1000 calls a day."] });
  assert.equal(keyPlanLines({ plan: "free", daily_limit: 1, self_serve_trial: false }).title, "Free key");
  assert.equal(keyPlanLines(undefined), null);
  assert.equal(keyPlanLines(null), null);
});

test("ApiKeys page renders the plan box from the key block behind RUN8_WEB", () => {
  const src = read("./pages/settings/ApiKeys.jsx");
  assert.match(src, /keyPlanLines\(json\.key\)/);
  assert.match(src, /RUN8_WEB \?/);
  assert.match(src, /data-testid="key-plan"/);
  assert.doesNotMatch(src, /for paid access, email/);
});
