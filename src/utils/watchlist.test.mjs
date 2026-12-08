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
  assert.match(withheldText("min_apps"), /too few brands/);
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

test("usual week label says how many weeks the 100 averages (never a fixed 12)", () => {
  assert.equal(usualWeekLabel(7), "usual week = 100, average of the last 7 weeks");
  assert.equal(usualWeekLabel(1), "usual week = 100, from 1 week of data so far");
  assert.equal(usualWeekLabel(undefined), "usual week = 100");
  assert.equal(usualWeekLabel(0), "usual week = 100");
});
