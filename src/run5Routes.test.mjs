// Run 5 web, routes fork (REQUEST-2026-12-30-persona-run5-fixes items 9, 17, 18, 19, 20; Jonas, Claire, Aoife).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { possessive, slugName, TRACKED_FITNESS } from "./utils/marketView.js";
import { SAMPLE_MARKETS } from "./utils/sampleBrand.js";
import { TEACHING_CONTENTS } from "./utils/pricingPlans.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (p) => fs.readFileSync(path.join(here, p), "utf8");
const json = (p) => JSON.parse(read(p));

test("item 9: /brand/:slug redirects to /watch/:slug, keeping the slug", () => {
  const routes = read("routes.jsx");
  assert.match(routes, /from: "\/brand\/:slug", to: \(\{ slug \}\) => `\/watch\/\$\{encodeURIComponent\(slug \|\| ""\)\}`/);
  assert.match(routes, /path: "\/brand\/:slug", flag: PUSH_PAGES && !RUN5_WEB/);
  const app = read("App.jsx");
  assert.match(app, /PARAM_REDIRECTS\.map/);
  assert.match(app, /to\(params\) \+ search \+ hash/);
});

test("item 9: /licence and /license land on the data licence", () => {
  const routes = read("routes.jsx");
  assert.match(routes, /\["\/licence", "\/license"\]\.map\(\(from\) => \(\{ from, to: DATA_LICENCE \? "\/terms\/data" : "\/terms" \}\)\)/);
});

test("item 19: possessive of a name ending in s takes the apostrophe alone", () => {
  assert.equal(possessive("Games"), "Games'");
  assert.equal(possessive("Lifestyle & health"), "Lifestyle & health's");
  assert.doesNotMatch(read("pages/ArchiveView.jsx"), /\{marketLabel\}&apos;s/);
});

test("item 19: archive pages name the brand from its slug while loading", () => {
  assert.equal(slugName("strava"), "Strava");
  assert.equal(slugName("myfitnesspal"), "MyFitnessPal");
  assert.equal(slugName("the-irish-times"), "The Irish Times");
  assert.equal(slugName("house-of-fraser"), "House of Fraser");
  assert.equal(slugName("brown-thomas"), "Brown Thomas");
  assert.equal(slugName(""), "");
  const page = read("pages/ArchiveView.jsx");
  assert.match(page, /RUN5_WEB \? slugName\(slug\) : slugQuery\(slug\)/);
  // no waterfall: the archive answer draws without waiting for the coverage check, and is kept 12 hours
  assert.match(page, /readKeptArchive\(slug\)/);
  assert.match(page, /if \(viewDone && \(view \|\| answerDone\)\) setState/);
});

test("item 17: similar brands from an archive page never lead to an empty list", () => {
  // ArchiveView is JSX (not importable in node): check the rule in the source and the fitness list.
  const page = read("pages/ArchiveView.jsx");
  assert.match(page, /if \(sameMarket\(marketKey, "lifestyle"\)\) return \{ kind: "members", brands: TRACKED_FITNESS \}/);
  assert.match(page, /We don&apos;t track brands like \{name\} live yet/);
  assert.ok(TRACKED_FITNESS.length >= 3 && TRACKED_FITNESS.length <= 5);
  for (const b of TRACKED_FITNESS) assert.match(b.slug, /^[a-z0-9-]+$/);
});

test("item 18: the fitness sample leads with a coaching app and quotes its pushes", () => {
  const m = json("data/samples/fitness.json");
  assert.equal(m.brands[0].slug, "lose-weight-app-for-men"); // run 6 item 19: pushes every week
  assert.ok(m.brands[0].pushes.length >= 2);
  for (const p of m.brands[0].pushes) assert.ok(p.text && p.at);
});

test("Jonas: Fishdom (thin) is swapped for the best covered games brand", () => {
  const m = json("data/samples/games.json");
  assert.equal(m.brands[0].slug, "f1-clash");
  assert.ok(!m.brands.some((b) => b.slug === "fishdom"));
  assert.ok(m.brands[0].active_day_share >= 0.5);
  const csv = fs.readFileSync(path.join(here, "../public/samples/notiflow-sample-aggregates.csv"), "utf8");
  assert.doesNotMatch(csv, /,Fishdom\r?\n/);
  assert.match(csv, /,Fitness Coach\r?\n/);
});

test("Claire: the experiences sample tab says Travel & experiences", () => {
  assert.equal(SAMPLE_MARKETS.find((m) => m.key === "experiences").label, "Travel & experiences");
  assert.equal(json("data/samples/experiences.json").label, "Travel & experiences");
});

test("item 20: the teaching dataset cut states the real coverage", () => {
  const cut = TEACHING_CONTENTS.find(([h]) => h.startsWith("A dataset cut"))[1];
  assert.doesNotMatch(cut, /2023 to now/);
  assert.match(cut, /January 2025 to April 2026/);
  assert.match(cut, /mid-October 2026/);
  assert.match(cut, /gap between them marked/);
});

test("Aoife: the Irish fashion brief is an honest line, not made-up lines", () => {
  const page = read("pages/sample/SampleBrief.jsx");
  assert.match(page, /full brand pages start 23 Feb 2027/);
  assert.match(page, /\/explore\?market=retail/);
  const data = json("data/sampleBrief.json");
  // run 6: the Irish set is the brief job's real week (no line passed the rules), never composed lines
  for (const b of data.briefs.filter((x) => /irish/i.test(x.key + x.title))) {
    assert.deepEqual(b.lines, []);
    assert.deepEqual(b.coming_up, []);
  }
});
