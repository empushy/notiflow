// Persona run 9 fixes (RUN9_WEB; REPLY-2027-01-02-persona-run9, Kieran "Fix all!" 2 Jan 2027): helpers and source checks.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import * as flags from "../flags.js";
import { GUIDE_ITEMS } from "../content/guide.js";
import { TRIGGERS_ZERO_LINE, freshFirst, isStaleTerm, triggersAllZero, webInIndustry, yearAgoCaveat } from "./lib.js";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const read = (p) => fs.readFileSync(path.join(DIR, p), "utf8");

test("RUN9_WEB is launched (default on) and pinned in the Vite build", () => {
  assert.equal(flags.RUN9_WEB, true);
  assert.ok(flags.DEFAULT_ON.includes("RUN9_WEB"));
  assert.match(read("../../vite.config.js"), /'VITE_FEATURE_RUN9_WEB'/);
});

test("R9-1: the guide names only the validated tone-3 set, read by a model, and no tone share", () => {
  const tone = GUIDE_ITEMS.find((it) => it.id === "explore-tone");
  assert.ok(tone, "tone entry (TONE3 on)");
  const text = [tone.what, tone.how, tone.value, tone.example, tone.limits].join(" ");
  for (const t of ["Urgent", "Teaser", "Informative", "tone model", "Inferred"]) assert.ok(text.includes(t), t);
  const all = JSON.stringify(GUIDE_ITEMS);
  assert.doesNotMatch(all, /excitement|\bcalm\b|\bconcern\b|read as excitement/i);
  assert.doesNotMatch(all, /emoji, timing and tone|offers, tone and subject/);
  assert.doesNotMatch(read("../pages/Methodology.jsx"), /personalisation markers/);
});

test("R9-2: Copy check says a model reads the offer, never 'rules'", () => {
  const src = read("../components/tracker/CopyCheck.jsx");
  assert.doesNotMatch(src, /Rules only|Read by rules/);
  assert.match(src, /NotiFlow&rsquo;s offer model/);
  assert.match(src, /Your draft is never stored/);
});

test("R9-6: a web push row under an industry must carry that industry", () => {
  const rows = [{ id: 1, site: "gatorcountry.com", industry: "news" }, { id: 2, site: "diy.com", industry: "retail" }, { id: 3, site: "x.com", industry: null }];
  assert.deepEqual(webInIndustry(rows, "retail").map((r) => r.id), [2]);
  assert.deepEqual(webInIndustry(rows, "all").map((r) => r.id), [1, 2, 3]);
  assert.deepEqual(webInIndustry(rows, "retail", false).map((r) => r.id), [1, 2, 3]);      // "0" = run 8
  assert.deepEqual(webInIndustry(null, "retail"), []);
  const home = read("./pages/WebHome.jsx");
  assert.match(home, /!RUN9_WEB && !!shop\.data/);                                          // no other-industry fallback
  assert.match(read("./pages/Notifications.jsx"), /webInIndustry\(cleanPushes/);
  assert.match(read("./WebPush.jsx"), /webInIndustry\(cleanPushes/);
});

test("R9-10: one /me request per page, and client sets only for Agency callers", () => {
  const src = read("./syui.jsx");
  assert.match(src, /meFlight \|\|= ask\(\)/);
  assert.match(src, /const wait = RUN9_WEB && \(tier\.loading \|\| !tier\.agency\)/);
  assert.match(src, /clientsFlight/);
});

test("R9-12 / R9-13: unused filters leave the bar, chips name the offer or push model", () => {
  const bar = read("../components/explore/FilterBar.jsx");
  assert.match(bar, /RUN9_WEB \? null : <Off label="Brand"/);
  assert.match(bar, /RUN9_WEB \? null : <Off label="Compare"/);
  assert.match(read("../pages/explore/Explore.jsx"), /"Who leads on offers, emoji and timing\."/);
  assert.match(read("../components/explore/BrandSections.jsx"), /<InferredChip kind="offer" \/>/);
  assert.match(read("../pages/sample/SampleBrand.jsx"), /<InferredChip kind="push" \/>/);
  const chip = read("../components/explore/InferredChip.jsx");
  assert.match(chip, /offer: "Read by NotiFlow's offer model/);
  assert.doesNotMatch(chip.match(/CHIP_TIPS = \{[\s\S]*?\};/)[0], /mentions/);
});

test("R9-15: signed-in Rankings opens on the sidebar industry; ?sector=all still shows every market", () => {
  const src = read("../pages/explore/Explore.jsx");
  assert.match(src, /pathname === "\/explore\/rankings"/);
  assert.match(src, /sector=\$\{savedIndustry\(\)\}/);
  assert.match(src, /sector=all/);
});

test("R9-16: no withheld-style wording on the calendar or Moments", () => {
  assert.doesNotMatch(read("../pages/tools/RetailCalendar.jsx"), /Not enough data/);
  assert.doesNotMatch(read("./pages/Moments.jsx"), /Too few brands/);
});

test("R9-17: Pricing names the company on the card statement", () => {
  assert.match(read("../pages/Pricing.jsx"), /EmPushy is the name on your card statement/);
});

test("R9-18: a year-ago finding carries the rough-guide caveat once", () => {
  const f = "The average shopping & beauty app sent an offer in 46% of its pushes, against 25% the same weeks last year.";
  assert.match(yearAgoCaveat(f), /\(rough guide: last year's figures come from our earlier data source\)$/);
  assert.equal(yearAgoCaveat("Offers rose to 46%."), "Offers rose to 46%.");
  assert.equal(yearAgoCaveat(`${f} (rough guide)`), `${f} (rough guide)`);
  assert.equal(yearAgoCaveat(f, false), f);
  assert.match(read("../components/watch/MarketWeek.jsx"), /yearAgoCaveat\(s\.finding\)/);
});

test("R9-19: current terms lead; a passed peak or Fading goes last, nothing dropped", () => {
  const today = new Date("2027-01-02T10:00:00Z");
  const xmas = { term: "merry christmas", status: "seasonal", peak: "2026-12-25" };
  const ny = { term: "new year", status: "seasonal", peak: null };
  const fade = { term: "boxing day", status: "fading" };
  assert.equal(isStaleTerm(xmas, today), true);
  assert.equal(isStaleTerm(ny, today), false);
  assert.equal(isStaleTerm({ ...xmas, peak: "2026-12-30" }, today), false);
  assert.deepEqual(freshFirst([xmas, fade, ny], today).map((t) => t.term), ["new year", "merry christmas", "boxing day"]);
  assert.deepEqual(freshFirst([xmas, ny], today, false).map((t) => t.term), ["merry christmas", "new year"]);
  // the home hero and the dashboard tiles ask for the last 14 days (window=day), which ends at data_to
  assert.match(read("./pages/WebHome.jsx"), /tab=trending\$\{RUN9_WEB \? "&window=day" : ""\}/);
  assert.match(read("./pages/Dashboard.jsx"), /const win = RUN9_WEB \? "&window=day" : ""/);
});

test("R9-20: triggers keep their bars in every industry; all-0% gets one plain caption", () => {
  const src = read("./pages/Industries.jsx");
  assert.doesNotMatch(src, /TRIGGER_SCOPE|are read for shopping/);
  assert.match(src, /triggersAllZero\(/);
  assert.equal(triggersAllZero([{ key: "urgency", share: 0 }, { key: "reward", share: 0.004 }]), true);
  assert.equal(triggersAllZero([{ key: "urgency", share: 0.02 }, { key: "reward", share: 0 }]), false);
  assert.equal(triggersAllZero([]), false);
  assert.doesNotMatch(TRIGGERS_ZERO_LINE, /\d|apps?\b/i);
});
