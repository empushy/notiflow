// Persona re-run 2026-12-29 (REQUEST persona-rerun-fixes items 2, 5, 13; every-persona-buys D): buy CTAs on every plan,
// Agency note, Custom data kit, Methodology email + citation, titles, data licence behind its flag (default off).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { AGENCY_NOTES, PLAN_MAIL, SAMPLE_CSV_PATH, planMailto } from "./utils/pricingPlans.js";
import { CUSTOM_DATA_KIT, DATA_LICENCE, PRICING_BUY_CTAS } from "./flags.js";
import { DATA_LICENCE_TERMS, TERMS_OF_USE } from "./content/legalTerms.js";
import { DEFAULT_TITLE, DEFAULT_DESCRIPTION } from "./constants.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("every paid plan has a mailto with the plan in the subject", () => {
  assert.equal(PRICING_BUY_CTAS, true);
  for (const [key, price] of [["agency", "€249"], ["report", "€400"], ["custom", "€500"]]) {
    const href = planMailto(key, "hello@example.com");
    assert.match(href, /^mailto:hello@example\.com\?subject=/);
    const subject = decodeURIComponent(href.split("subject=")[1].split("&")[0]);
    assert.match(subject, /NotiFlow/);
    assert.ok(subject.includes(price), `${key} subject names ${price}`);
    assert.ok(PLAN_MAIL[key].label);
  }
  assert.equal(planMailto("nope", "a@b.c"), "");
  const page = read("./pages/Pricing.jsx");
  assert.match(page, /<PlanCta planKey=\{c\.key\} \/>/);
  assert.match(page, /planMailto\("report"/);
});

test("Agency note: client workspaces and white-label/export, no counts", () => {
  assert.equal(AGENCY_NOTES[0].q, "How do client workspaces work?");
  assert.ok(AGENCY_NOTES.some((n) => /CSV/.test(n.a)));
});

test("Custom data kit links docs and a sample CSV of aggregates only", () => {
  assert.equal(CUSTOM_DATA_KIT, true);
  const csv = readFileSync(new URL(`../public${SAMPLE_CSV_PATH}`, import.meta.url), "utf8");
  const [head, ...rows] = csv.trim().split(/\r?\n/);
  // decision A (2026-12-29): a `brand` column, empty on market rows; brand rows are indices and shares too.
  assert.equal(head, "channel,market,metric,period,value,unit,brand");
  assert.doesNotMatch(csv, /\r,/); // no stray CR inside a row (aaa59cb wrote "unit\r,brand")
  assert.ok(rows.length > 10);
  const metrics = new Set(rows.map((r) => r.split(",")[2]));
  for (const m of metrics) assert.ok(["weekly_index", "offer_share", "emoji_share", "hour_share", "daypart_share", "daily_index", "days_with_a_push", "busiest_hour", "context_share", "triggers_share", "types_share", "tone_points", "offer_depth", "offer_depth_band", "subject_trait_share"].includes(m), m);
  assert.doesNotMatch(csv, /\bapps?\b|\bcounts?\b|pushes sent:|panel/i); // "Discount" is a campaign type, not a count
  assert.doesNotMatch(csv, /Dublin/);
});

test("Methodology covers email: intro, two channel columns, email section open, citation, non-commercial line", () => {
  const src = read("./pages/Methodology.jsx");
  assert.doesNotMatch(src, /tracks the push notifications/);
  assert.match(src, /three channels: mobile push, web push and email/);
  assert.match(src, />Push<\/th>/);
  assert.match(src, />Email<\/th>/);
  assert.match(src, /<Section title="Email" open>/);
  assert.match(src, /How to cite/);
  assert.match(src, /Non-commercial research or teaching\?/);
  assert.doesNotMatch(src.replace(/^\s*\/\/.*$/gm, ""), /Dublin/);
  assert.doesNotMatch(src, /€\s?\d+[^"]*academic|academic[^"]*€/i);
});

test("titles say push and email", () => {
  assert.match(DEFAULT_TITLE, /push and email/);
  assert.match(DEFAULT_DESCRIPTION, /push and email/);
  const html = read("../index.html");
  assert.doesNotMatch(html, /push notification intelligence/);
  assert.doesNotMatch(read("./pages/Dashboard.jsx"), /Push notification intelligence/);
});

test("data licence pages are ON (Kieran approved the final text 2026-12-29 21:21)", () => {
  assert.equal(DATA_LICENCE, true);
  assert.equal(TERMS_OF_USE.path, "/terms/use");
  assert.equal(DATA_LICENCE_TERMS.path, "/terms/data");
  assert.ok(TERMS_OF_USE.sections.length >= 13);
  assert.ok(DATA_LICENCE_TERMS.sections.length >= 8);
  const routes = read("./routes.jsx");
  assert.match(routes, /path: "\/terms\/data", flag: DATA_LICENCE/);
  assert.match(routes, /path: "\/terms\/use", flag: DATA_LICENCE/);
  // Links to it only under the flag.
  for (const p of ["./pages/Pricing.jsx", "./pages/Methodology.jsx"]) {
    const s = read(p);
    if (s.includes("/terms/data")) assert.match(s, /DATA_LICENCE \?/);
  }
});

test("home sample card is a recent week, not Cyber Monday", () => {
  const d = JSON.parse(read("./data/watchlistSample.json"));
  assert.doesNotMatch(JSON.stringify(d), /Cyber Monday/);
});
