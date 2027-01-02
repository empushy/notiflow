// Kieran GO 2026-12-29 (KIERAN-GO-2026-12-29-legal): terms of use + data licence live, links everywhere, academic
// plans with the eligibility form. Text is the approved LEGAL-FINAL (checked sentence by sentence before commit).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { ACADEMIC_PRICES, DATA_LICENCE, LICENCE_V12 } from "./flags.js";
import { DATA_LICENCE_TERMS, DATA_LICENCE_VERSION, TERMS_OF_USE, TERMS_VERSION } from "./content/legalTerms.js";
import { ACADEMIC_PLANS, ACADEMIC_TERMS_PATH } from "./utils/pricingPlans.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("flags: licence and academic prices on", () => {
  assert.equal(DATA_LICENCE, true);
  assert.equal(ACADEMIC_PRICES, true);
});

test("final text: 14 + 10 sections, terms 1.0 29 December 2026, data licence 1.1 30 December 2026", () => {
  assert.equal(TERMS_VERSION, "Version 1.0, 29 December 2026");
  assert.equal(LICENCE_V12, true); // Kieran OK 2 Jan 2027
  assert.equal(DATA_LICENCE_VERSION, "Version 1.2, 31 December 2026");
  assert.equal(DATA_LICENCE_TERMS.version, DATA_LICENCE_VERSION);
  assert.equal(TERMS_OF_USE.version, undefined);
  if (LICENCE_V12) {
    assert.match(DATA_LICENCE_TERMS.sections[2][1], /credited "Source: NotiFlow"\. Agency white-label briefs, whether we produce them or you make them in the app, may omit the credit\. Agency plans/);
    assert.match(JSON.stringify(DATA_LICENCE_TERMS.sections[3][1]), /present a NotiFlow ranking as a measure of a brand's total sending, audience or results/);
    assert.doesNotMatch(JSON.stringify(DATA_LICENCE_TERMS), /ranking of brands by how much they send/);
  }
  const s9 = JSON.stringify(DATA_LICENCE_TERMS.sections[8][1]);
  assert.match(s9, /deposited in a public repository with a DOI, such as Zenodo/);
  assert.match(s9, /and the data cut's DOI if it has one/);
  assert.doesNotMatch(s9, /not shared beyond/);
  if (LICENCE_V12) assert.match(DATA_LICENCE_TERMS.changes, /^Changes in 1\.2 \(31 December 2026\): section 3.*Changes in 1\.1 \(30 December 2026\): section 3/);
  assert.equal(TERMS_OF_USE.sections.length, 14);
  assert.equal(DATA_LICENCE_TERMS.sections.length, 10);
  assert.equal(TERMS_OF_USE.sections[6][0], "What you may not do.");
  assert.equal(DATA_LICENCE_TERMS.sections[8][0], "Non-commercial research and teaching.");
  assert.match(TERMS_OF_USE.sections[11][1], /breaks section 7/);
  const all = JSON.stringify([TERMS_OF_USE, DATA_LICENCE_TERMS]);
  assert.doesNotMatch(all, /draft|lawyer/i);
});

test("/terms lists the five documents in order", () => {
  const titles = [...read("./pages/Legal.jsx").matchAll(/\{ title: "([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(titles, ["Terms of use", "Data licence", "Watchlist terms of sale", "Privacy notice", "Cookie policy"]);
});

test("links: auth, footer, pricing, methodology, API docs, sample README", () => {
  assert.match(read("./pages/Auth.jsx"), /href="\/terms\/use"/);
  assert.match(read("./partials/Footer.jsx"), /label: "Data licence", href: "\/terms\/data"/);
  const pricing = read("./pages/Pricing.jsx");
  assert.match(pricing, /href="\/terms\/data"/);
  assert.match(pricing, /Reports, exports, Custom data and API responses are covered by our/);
  assert.match(pricing, /href="\/academic"/);
  const meth = read("./pages/Methodology.jsx");
  assert.match(meth, /href="\/terms\/use"/);
  assert.match(meth, /"\/academic"/);
  assert.match(read("./pages/partner/BenchmarkDocs.jsx"), /href="\/terms\/data"/);
  const readme = readFileSync(new URL("../public/samples/README.txt", import.meta.url), "utf8");
  assert.match(readme, /notiflow\.empushy\.com\/terms\/data/);
  assert.match(read("./pages/LegalText.jsx"), /id=\{`section-\$\{i \+ 1\}`\}/);
});

test("academic plans: Kieran's prices, conditions in licence section 9, a form not a mailto", () => {
  assert.deepEqual(ACADEMIC_PLANS.map((p) => [p.price, p.per]), [
    ["Free", "for 6 months, renewable once"],
    ["€490", "a year"],
    ["€250", "per paper"],
    ["€390", "per module-year"],
  ]);
  assert.match(ACADEMIC_PLANS[3].line, /€1,200 per department/);
  assert.match(ACADEMIC_PLANS[0].line, /university email/);
  assert.equal(ACADEMIC_TERMS_PATH, "/terms/data#section-9");
  const page = read("./pages/Academic.jsx");
  assert.match(page, /<AcademicForm\b/);
  assert.match(read("./routes.jsx"), /path: "\/academic", flag: ACADEMIC_PRICES/);
  const form = read("./components/AcademicForm.jsx");
  assert.match(form, /type="email"/);
  assert.match(form, /This is non-commercial research or teaching/);
});
