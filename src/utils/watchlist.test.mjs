// node --test src/utils/watchlist.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  FEATURE_WATCHLIST,
  MAX_BRANDS,
  atLeast,
  bannedStrings,
  hourLabel,
  indexLabel,
  isStale,
  dataAgeHours,
  showWeeklyBars,
  staleNotice,
  STALE_HOURS,
  usualWeekLabel,
  pct,
  togglePick,
  webhookKind,
  withheldText,
} from "./watchlist.js";
import { SAMPLE, SAMPLE_ME } from "./watchlistSample.js";

test("flag is on by default (decision 18; VITE_FEATURE_WATCHLIST=0 turns it off)", () => {
  assert.equal(FEATURE_WATCHLIST, true);
});

test("picks stop at five and toggle off", () => {
  let p = [];
  for (const s of ["a", "b", "c", "d", "e", "f"]) p = togglePick(p, s);
  assert.deepEqual(p, ["a", "b", "c", "d", "e"]);
  assert.equal(MAX_BRANDS, 5);
  assert.deepEqual(togglePick(p, "c"), ["a", "b", "d", "e"]);
});

test("formatters", () => {
  assert.equal(pct(0.625), "63%");
  assert.equal(pct(null), "–");
  assert.equal(hourLabel(7), "07:00");
  assert.match(indexLabel(164), /above/);
  assert.match(indexLabel(72), /below/);
  assert.equal(atLeast(0.24), "at least 24%");
  assert.equal(atLeast(">= 1%"), "at least 1%");
  assert.equal(atLeast(null), null);
  assert.equal(withheldText("min_apps"), null); // dropped silently (decision 44)
});

test("webhook check matches the API allowlist", () => {
  assert.equal(webhookKind("https://hooks.slack.com/services/T/B/X"), "slack");
  assert.equal(webhookKind("https://contoso.webhook.office.com/webhookb2/x"), "teams");
  assert.equal(webhookKind("http://hooks.slack.com/x"), null);
  assert.equal(webhookKind("https://evil.example.com/x"), null);
  assert.equal(webhookKind("https://u:p@hooks.slack.com/x"), null);
  assert.equal(webhookKind("not a url"), null);
});

// Persuasion fields are allowed since decision 9 (2026-12-08); capture words, counts and click/open stay out.
test("sample data and page copy carry no banned words or counts", () => {
  const names = SAMPLE.catalogue.map((b) => b.name);
  assert.deepEqual(bannedStrings(SAMPLE, names), []);
  assert.deepEqual(bannedStrings(SAMPLE_ME, names), []);
  const s = JSON.stringify(SAMPLE);
  for (const k of ["pushes\"", "\"count", "touches", "clicked", "open_rate"])
    assert.ok(!s.includes(k), k);
  const page = readFileSync(new URL("../pages/Watchlist.jsx", import.meta.url), "utf-8");
  // visible strings in the JSX (text between tags and quoted copy), not identifiers
  const copy = [...page.matchAll(/>([^<>{}]+)</g)].map((m) => m[1]).concat([...page.matchAll(/"([^"]{12,})"/g)].map((m) => m[1]));
  assert.deepEqual(bannedStrings(copy), []);
});

test("every sample page has at most five brands in the preview watchlist", () => {
  assert.ok(SAMPLE_ME.brands.length <= MAX_BRANDS);
});

test("usual week label says how many weeks it averages (never a fixed 12, never '= 100')", () => {
  assert.equal(usualWeekLabel(7), "usual week (the average of the last 7 weeks)");
  assert.equal(usualWeekLabel(1), "usual week (from 1 week of data so far)");
  assert.equal(usualWeekLabel(undefined), "usual week");
  assert.equal(usualWeekLabel(0), "usual week");
});

// Stale guard (request 2026-12-10 item 1): same 48 h rule as the API.
test("stale notice: fresh, 49 h old and missing data", () => {
  const now = new Date(Date.UTC(2026, 11, 10, 8, 30));
  assert.equal(STALE_HOURS, 48);
  assert.equal(dataAgeHours("2026-12-09", now), 8.5);
  assert.equal(isStale("2026-12-09", false, now), false);
  assert.equal(staleNotice("2026-12-09", false, now), null);
  assert.equal(isStale("2026-12-09", true, now), true, "the API's stale flag wins");
  const old = new Date(Date.UTC(2026, 11, 12, 1, 0)); // 9 Dec ended 10 Dec 00:00 -> 49 h
  assert.equal(dataAgeHours("2026-12-09", old), 49);
  const msg = staleNotice("2026-12-09", false, old);
  assert.match(msg, /runs to Wed,? 9 Dec/);
  // Audit 2026-12-29 R4: alerts are not live, so the notice no longer mentions them.
  assert.equal(/alert/i.test(msg), false);
  for (const missing of [null, undefined, "", "soon"]) {
    assert.equal(isStale(missing, false, now), true);
    assert.match(staleNotice(missing, false, now), /can't confirm how recent/);
  }
  assert.deepEqual(bannedStrings([msg, staleNotice(null)]), []);
});

test("short baselines: bars hidden under 3 weeks (flag default on since 2026-12-28), always shown with it off", () => {
  for (const n of [undefined, 0, 1, 2, 3, 7]) assert.equal(showWeeklyBars(n, false), true, `off ${n}`);
  assert.equal(showWeeklyBars(1), false);
  for (const n of [undefined, null, 0, 1, 2]) assert.equal(showWeeklyBars(n, true), false, `flag ${n}`);
  for (const n of [3, 4, 12]) assert.equal(showWeeklyBars(n, true), true, `flag ${n}`);
});

test("baseline reset shows one neutral line (decision 33)", async () => {
  const { weeklyWithheld, BASELINE_RESET_LINE, BANNED_WORDS } = await import("./watchlist.js");
  assert.equal(weeklyWithheld({ weekly_index_withheld: "baseline_reset" }), "Usual week being rebuilt; back on 28 Dec");
  assert.equal(weeklyWithheld({ weekly_index_withheld: null }), null);
  assert.equal(weeklyWithheld(undefined), null);
  assert.equal(BANNED_WORDS.test(BASELINE_RESET_LINE), false);
});

test("sale in 7 days: on by default (2026-12-28); on = band word + up to 3 reasons, nothing for bad blocks", async () => {
  const { sale7dLine, WATCHLIST_SALE7D } = await import("./watchlist.js");
  const s = { probability: 0.72, band: "high", reasons: ["sale pattern every ~4 weeks", "last sale 26 days ago", "sales picking up across its market", "a fourth"] };
  assert.equal(WATCHLIST_SALE7D, true);
  assert.equal(sale7dLine(s, false), null);
  assert.notEqual(sale7dLine(s), null);
  assert.deepEqual(sale7dLine(s, true), {
    band: "high", label: "Likely", reasons: "sale pattern every ~4 weeks; last sale 26 days ago; sales picking up across its market",
  });
  assert.equal(sale7dLine({ band: "low", reasons: [] }, true).label, "Unlikely");
  assert.equal(sale7dLine({ band: "certain", reasons: [] }, true), null);
  assert.equal(sale7dLine(null, true), null);
  assert.equal(bannedStrings(JSON.stringify(sale7dLine(s, true))).length, 0);
});
