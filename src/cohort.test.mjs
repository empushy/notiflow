// Similar-brands cohort (REQUEST-2026-12-29-every-persona-buys B): helpers, copy rules and the page/teaser source.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

import * as C from "./utils/cohort.js";
import * as flags from "./flags.js";

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), "utf8");

test("COHORT is default on and needs the coverage check", () => {
  assert.equal(flags.COHORT, true);
  assert.ok(flags.DEFAULT_ON.includes("COHORT"));
  assert.match(read("./flags.js"), /COHORT = COVERAGE_CHECK && onByDefault\(\(\) => import\.meta\.env\.VITE_FEATURE_COHORT\)/);
});

test("headline and explainer never say the searched brand is tracked", () => {
  const h = C.cohortHeadline("Candy Crush");
  assert.equal(h, "We don't track Candy Crush yet. Here are similar brands we do track.");
  const e = C.cohortExplainer("Candy Crush", "Match-3 and puzzle games");
  assert.match(e, /similar-brands cohort/);
  assert.match(e, /not Candy Crush itself/);
  for (const s of [h, e]) assert.doesNotMatch(s, /we track Candy Crush|\d+ (?:similar )?brands/i);
});

test("run 3 item 1: a tracked brand gets 'we track' plus a cohort, never 'we don't track'", () => {
  const h = C.cohortHeadline("Brown Thomas", true);
  assert.equal(h, "We track Brown Thomas. Here are similar brands we also track.");
  assert.doesNotMatch(h, /don't track/);
  const page = read("./pages/Cohort.jsx");
  assert.doesNotMatch(page, /Good news/);
  assert.match(page, /cohortHeadline\(tracked \? v\.brand\?\.name \|\| q : archive \? archive\.name \|\| q : q, tracked, !!archive\)/);
  assert.match(page, /to=\{`\/watch\/\$\{v\.brand\.slug\}`\}/);
  assert.match(page, /view\.status === "done" && members\.length > 0 && \(/);
  assert.match(page, /\{!tracked && <AskToAdd/);
});

test("run 3 items 2 + 14: promise only what every cohort shows; market view and email window labelled", () => {
  assert.doesNotMatch(C.COHORT_PROMISE, /push next to email|subject lines|tone|offers|when/i);
  assert.match(read("./components/cohort/SimilarBrands.jsx"), /COHORT_PROMISE/);
  assert.match(read("./pages/Cohort.jsx"), /cohortPromise\(v\)/);
  // A push-only cohort never promises email; a both-channel cohort lists push next to email.
  const pushOnly = C.cohortPromise({ push: { when: {}, offers: {}, tone: [{ label: "x", share: 0.5 }] } });
  assert.equal(pushOnly, "See when they send, their offers and tone, for the typical brand in the cohort.");
  const emailNoWhen = C.cohortPromise({ email: { offers: {}, subjects: {} } });
  assert.equal(emailNoWhen, "See their offers and subject lines, for the typical brand in the cohort.");
  const both = C.cohortPromise({ push: { offers: {} }, email: { when: {} }, push_vs_email: { push: {}, email: {} } });
  assert.match(both, /push next to email/);
  assert.equal(C.cohortPromise({ members: [] }), C.COHORT_PROMISE);
  const page = read("./pages/Cohort.jsx");
  assert.match(page, /members\.length === 0 && v\?\.push_market_view && <Charts v=\{v\} \/>/);
  assert.match(page, /Market view: \$\{marketLabel\(mv\.key\)\}/);
  assert.match(page, /last 12 weeks/);
  assert.match(page, /v\.push_vs_email\?\.push && v\.push_vs_email\?\.email/);
});

test("run 3 item 3: /coverage lists the similar names once (the cohort card), not twice", () => {
  assert.match(read("./pages/Coverage.jsx"), /\{!COHORT && a\.similar\?\.length > 0 && \(/);
});

test("member list edits: no duplicates, capped, removable", () => {
  let m = [];
  for (let i = 0; i < 15; i += 1) m = C.addMember(m, { key: `k${i}`, name: `K${i}` });
  assert.equal(m.length, C.MAX_MEMBERS);
  assert.equal(C.addMember(m.slice(0, 3), { key: "k1", name: "K1" }).length, 3);
  assert.deepEqual(C.removeMember(m.slice(0, 2), "k0").map((x) => x.key), ["k1"]);
  assert.ok(C.sameMembers([{ key: "a" }, { key: "b" }], [{ key: "b" }, { key: "a" }]));
});

test("formatting helpers", () => {
  assert.equal(C.pct(0.153), "15%");
  assert.equal(C.pct(null), "–");
  assert.equal(C.hourLabel(9), "09:00");
  assert.deepEqual(C.toneRows([{ key: "calm", share: 0.1 }, { key: "urgency", share: 0.3 }]).map((r) => r.label),
    ["Urgency & alerts", "Calm & supportive"]);
  assert.equal(C.weekdayRows([0.1, 0.2]).length, 2);
  assert.equal(C.cohortHref("Royal Match"), "/cohort?q=Royal%20Match");
  assert.equal(C.marketLabel("games"), "Games");
});

test("report mailto names the cohort, not a count", () => {
  const href = C.reportMailto("Sephora", [{ key: "a", name: "Brand A" }, { key: "b", name: "Brand B" }]);
  assert.match(href, /^mailto:hello@empushy\.com\?subject=/);
  assert.match(decodeURIComponent(href), /Brand A, Brand B/);
  assert.doesNotMatch(decodeURIComponent(href), /\b\d+ brands\b/);
});

test("fetches hit the cohort API with the right parameters", async () => {
  const calls = [];
  const fetchImpl = async (url, opts = {}) => {
    calls.push({ url, opts });
    return { ok: true, status: 200, json: async () => ({ brands: [], members: [] }) };
  };
  await C.fetchSimilar("https://api", "Candy Crush", { sector: "games", fetchImpl });
  await C.fetchCohortView("https://api", { members: [{ key: "a" }, { key: "b" }], fetchImpl, getToken: async () => "t" });
  await C.saveCohortSlot("https://api", { members: [{ key: "a" }], query: "X", getToken: async () => "t", fetchImpl });
  assert.equal(calls[0].url, "https://api/web/cohort/similar?q=Candy+Crush&sector=games");
  assert.equal(calls[1].url, "https://api/web/cohort/view?window=8w&members=a%2Cb");
  assert.equal(calls[1].opts.headers.Authorization, "Bearer t");
  assert.equal(calls[2].opts.method, "PUT");
  assert.deepEqual(JSON.parse(calls[2].opts.body), { name: C.SLOT_NAME, query: "X", members: ["a"] });
});

test("cohort page and teaser: labelled, aggregates only, nothing about capture or panel size", () => {
  const banned = /\b(?:panel|device|phone|emulator|collector|captured|subscribed)\b|members?\.length\s*\}\s*(?:brands|similar)|\{members\.length\}/i;
  for (const p of ["./pages/Cohort.jsx", "./components/cohort/SimilarBrands.jsx", "./utils/cohort.js"]) {
    const src = read(p).split("\n").filter((l) => !/^\s*\/\//.test(l)).join("\n");
    assert.doesNotMatch(src, banned, p);
    assert.doesNotMatch(src, /too few|not enough data|insufficient/i, p);
  }
  const page = read("./pages/Cohort.jsx");
  assert.match(page, /cohortHeadline\(/);
  assert.match(page, /AskToAdd/);
  assert.match(page, /reportMailto/);
  assert.match(page, /saveCohortSlot/);
  assert.match(read("./routes.jsx"), /path: "\/cohort", flag: COHORT/);
  assert.match(read("./pages/Coverage.jsx"), /COHORT && <SimilarBrands/);
  assert.match(read("./pages/Search.jsx"), /COHORT && missTerm && <div className="text-left"><SimilarBrands/);
});

// ------------------------------------------------------------------------------------- persona run 4 (2026-12-30)
test("run 4 item 3: a channel under 5 brands is named in Kieran's words, no other count", () => {
  assert.equal(C.fewLine("push"), "Fewer than 5 brands use push here.");
  assert.equal(C.fewLine("email"), "Fewer than 5 brands use email here.");
  for (const s of [C.fewLine("push"), C.fewLine("email"), C.FEW_EMAIL_WHEN, C.FEW_EMAIL_DEPTH]) {
    assert.doesNotMatch(s.replace("Fewer than 5 brands", ""), /\d/);
  }
  const page = read("./pages/Cohort.jsx");
  assert.match(page, /(?:pushFew|pf) && <Few>\{fewLine\("push"\)\}<\/Few>/);  // run 5 item 2: pf = said in sections unless once at the top
  assert.match(page, /(?:emailFew|ef) && <Few>\{fewLine\("email"\)\}<\/Few>/);
  assert.match(page, /email\.when_few && <Few>\{FEW_EMAIL_WHEN\}<\/Few>/);
  assert.match(page, /(?:email\.offers\?\.depth_few|L\.depthFew) && <Few>\{FEW_EMAIL_DEPTH\}<\/Few>/);  // run 5 item 3: cohortLayout.depthFew
});

test("run 4 item 12: games offer shares read 'at least', market figure next to the cohort's", () => {
  assert.equal(C.offerPct(0.064, true), "at least 6%");
  assert.equal(C.offerPct(0.064, false), C.pct(0.064));
  assert.equal(C.offerPct(null, true), C.pct(null));
  assert.equal(C.offerPct(0, true), C.pct(0));
  assert.match(read("./pages/Cohort.jsx"), /view\.status !== "done" \? `Brands similar to \$\{q\}`/);
  assert.match(read("./pages/Cohort.jsx"), /possessive\(v\.brand\?\.name \|\| q\)/);
  const page = read("./pages/Cohort.jsx");
  assert.match(page, /offerPct\(push\.offers\.offer_share, push\.offers\.at_least\)/);
  assert.match(page, /offerPct\(push\.market\.offer_share, push\.market\.offer_at_least\)/);
});

test("run 4 items 4, 13, 15 + Jonas: links, input box, under-5 card, archive, member kinds", () => {
  const cov = read("./pages/Coverage.jsx");
  assert.match(cov, /COHORT && \(\s*<Link to=\{cohortHref\(a\.brand\.name\)\}[^>]*>\s*See similar brands/);
  const page = read("./pages/Cohort.jsx");
  assert.match(page, /\{!q && <CohortSearch \/>\}/);
  assert.match(page, /role="search"/);
  assert.match(page, /to=\{`\/archive\/\$\{archive\.slug\}`\}/);
  assert.match(page, /\{m\.kind && <span/);
  assert.equal(C.cohortHeadline("Homescapes", false, true), "Homescapes is in our archive. Here are similar brands we track now.");
  assert.doesNotMatch(C.cohortHeadline("Homescapes", false, true), /don't track/);
  const card = read("./components/cohort/SimilarBrands.jsx");
  assert.match(card, /under \? \(/);
  assert.match(card, /fewLine\("push"\)/);
  assert.match(card, /\{m\.kind && <span/);
});
