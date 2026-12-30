// Run 5 web, email part (Kieran 30 Dec "email should be live in API and web app"; persona run 5 items 2, 3, 5, 8, 9,
// Marco, Aoife). Pure helpers plus source-text checks.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { EMAIL_LIVE, RUN5_WEB } from "./flags.js";
import { NOT_READY_LINE, fetchPublicMixSubjects, teaserLine, teaserMixSubjects } from "./utils/emailDash.js";
import { SECTOR_NAMES, emailCanonSectors, emailSectorValue } from "./utils/channelFilters.js";
import { EMAIL_NONE_LINE, EMAIL_WORDS, emailBeingAdded, emailStatus, fullPageLine } from "./utils/coverage.js";
import { tableRow } from "./utils/bulkCoverage.js";
import { FEW_EMAIL_DEPTH, cohortLayout, pooledLine } from "./utils/cohort.js";
import { TEST_KEY_REPLY } from "./utils/pricingPlans.js";

const src = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const JAN = Date.parse("2027-01-10T00:00:00Z");

test("flags EMAIL_LIVE and RUN5_WEB are on by default", () => {
  assert.equal(EMAIL_LIVE, true);
  assert.equal(RUN5_WEB, true);
});

test("teaserMixSubjects: draws the public mix and subjects, or nothing", () => {
  assert.equal(teaserMixSubjects(null, null), null);
  const mix = { ready: true, teaser: true, percent_share: 0.27, depth: [{ key: "30_49", label: "30-49%", share: 0.34 }, { label: "bad", share: 7 }], upto_share: 0.2, from: "2026-11-04", to: "2026-12-30" };
  const subjects = { ready: true, features: [{ key: "emoji", label: "Emoji", share: 0.4 }], typical_length: "31 to 50", preheader_share: 0.7 };
  const t = teaserMixSubjects(mix, subjects);
  assert.equal(t.offers.share, 0.27);
  assert.equal(t.offers.depth.length, 1, "an out-of-range share is dropped");
  assert.equal(t.subjects.preheader, 0.7);
  assert.equal(t.notReady, false);
  assert.equal(teaserLine(t), "27% of a typical brand's emails state a % off; most subject lines run 31 to 50 characters.");
});

test("teaserMixSubjects: ready false says so with no number; an error body draws nothing", () => {
  const t = teaserMixSubjects({ ready: false }, { ready: false });
  assert.equal(t.notReady, true);
  assert.equal(teaserLine(t), null);
  assert.equal(teaserMixSubjects({ error: "sign_up" }, undefined), null);
  assert.match(NOT_READY_LINE, /Not enough brands/);
});

test("fetchPublicMixSubjects: 401 keeps the gate, 200 draws, never throws", async () => {
  const mk = (status, body) => async () => ({ ok: status === 200, status, json: async () => body });
  const gated = await fetchPublicMixSubjects("https://x", { market: "FR" }, { fetchImpl: mk(401, { error: "sign_up" }) });
  assert.equal(gated.gated, true);
  assert.equal(gated.teaser, null);
  const urls = [];
  const ok = await fetchPublicMixSubjects("https://x", { market: "ES" }, {
    fetchImpl: async (u) => {
      urls.push(u);
      return { ok: true, status: 200, json: async () => (u.includes("/mix") ? { ready: true, percent_share: 0.3 } : { ready: true, typical_length: "Up to 30" }) };
    },
  });
  assert.ok(urls.every((u) => u.includes("market=ES")));
  assert.ok(urls.some((u) => u.includes("/web/email/mix")) && urls.some((u) => u.includes("/web/email/subjects")));
  assert.equal(ok.teaser.offers.share, 0.3);
  const boom = await fetchPublicMixSubjects("https://x", {}, { fetchImpl: async () => { throw new Error("net"); } });
  assert.equal(boom.teaser, null);
});

const CANON = [
  { key: "retail", label: "Shopping & beauty", aliases: ["shopping"], email: { live: true, keys: ["retail"] } },
  { key: "lifestyle", label: "Lifestyle & health", aliases: ["fitness", "health"], email: { live: true, keys: ["health", "lifestyle"] } },
  { key: "travel", label: "Travel & experiences", aliases: ["experiences"], email: { live: true, keys: ["travel"] } },
  { key: "sports", label: "Sport", aliases: [], email: { live: true, keys: ["sport"] } },
  { key: "home", label: "Home", aliases: [], email: { live: false, keys: [] }, live: false },
  { key: "web", label: "Web push", aliases: [], email: { live: false } },
];

test("item 4 + 5: the email sector list is the canonical list, once per market, not-live markets coming soon", () => {
  const opts = emailCanonSectors(CANON);
  assert.deepEqual(opts.map((o) => o.key), ["retail", "lifestyle", "travel", "sports", "home"]);
  assert.equal(opts.filter((o) => o.label === "Lifestyle & health").length, 1);
  assert.equal(opts.find((o) => o.key === "home").soon, true);
  assert.equal(opts.find((o) => o.key === "travel").soon, false);
  assert.equal(emailSectorValue("health", opts), "lifestyle");
  assert.equal(emailSectorValue("sport", opts), "sports");
  assert.equal(emailSectorValue("all", opts), "all");
});

test("item 5: without the list, no name is offered twice", () => {
  const opts = emailCanonSectors(null);
  const labels = opts.map((o) => o.label);
  assert.equal(new Set(labels).size, labels.length);
  assert.equal(labels.filter((l) => l === "Lifestyle & health").length, 1);
  assert.ok(!opts.some((o) => o.key === "other"));
  assert.equal(SECTOR_NAMES.sports, "Sport");
});

test("item 8: one email word per tracked brand; the API's email_status wins", () => {
  assert.equal(emailStatus({ name: "Boots", slug: "boots", channels: [{ channel: "mobile_push" }] }, JAN), "none");
  assert.equal(emailStatus({ name: "Zara", slug: "zara", channels: [{ channel: "mobile_push" }] }, JAN), "collecting");
  assert.equal(emailStatus({ name: "Beauty Bay", slug: "beauty-bay", channels: [{ channel: "email" }] }, JAN), "live");
  assert.equal(emailStatus({ name: "Boots", slug: "boots", channels: [], email_status: "collecting" }, JAN), "collecting");
  assert.equal(emailBeingAdded({ name: "Zara", slug: "zara", channels: [], email_status: "none" }, JAN), false);
  assert.equal(EMAIL_WORDS.none, "Not tracked yet");
  assert.doesNotMatch(EMAIL_NONE_LINE, /being added/i);
});

test("item 8: the bulk table never shows a bare dash for a tracked brand's email", () => {
  const boots = tableRow({ status: "tracked", name: "Boots", slug: "boots", channels: [{ channel: "mobile_push", since_label: "December 2020" }] });
  const zara = tableRow({ status: "tracked", name: "Zara", slug: "zara", channels: [{ channel: "mobile_push", since_label: "May 2021" }] });
  assert.equal(boots.email, "Not tracked yet");
  assert.ok(zara.email === "Being added" || zara.email === "Not tracked yet");
  const junk = tableRow({ status: "not_tracked", query: "zzz" });
  assert.equal(junk.email, "", "an untracked row keeps both channel cells empty");
});

test("Aoife: Primark and Brown Thomas say when full pages start; other brands do not", () => {
  const pre = [{ channel: "mobile_push", preview: true, until_label: "23 Feb 2027" }];
  assert.equal(fullPageLine({ name: "Primark", slug: "primark", channels: pre }), "Full brand pages for Primark start 23 Feb 2027.");
  assert.equal(fullPageLine({ name: "Brown Thomas", slug: "brown-thomas", channels: [] }), "Full brand pages for Brown Thomas start 23 Feb 2027.");
  assert.equal(fullPageLine({ name: "DramaBox", slug: "dramabox", channels: pre }), "");
});

const CULT = {
  few: ["push"],
  email: { cadence: "Under 1 a week", offers: { percent_share: 0.45, depth_few: true }, subjects: { features: [], length: [] }, when_few: true },
  push_market_view: { key: "retail", offer_share: 0.35, emoji_share: 0.7, night_share: 0.05, tone: [{ key: "excitement", share: 0.5 }] },
};

test("item 3: the % off figure or its fewer-than-5 line, never both", () => {
  const L = cohortLayout(CULT, true);
  assert.equal(L.emailOfferFigure, true);
  assert.equal(L.depthFew, false);
  const noFigure = cohortLayout({ email: { offers: { depth_few: true } } }, true);
  assert.equal(noFigure.depthFew, true);
  assert.equal(cohortLayout(CULT, false).depthFew, true, "flag off: the run 4 layout");
  assert.match(FEW_EMAIL_DEPTH, /Fewer than 5/);
});

test("item 2: push under 5 brands is said once, with the market view as the chart", () => {
  const L = cohortLayout(CULT, true);
  assert.equal(L.pooled, true);
  assert.equal(L.pushFewInSections, false);
  assert.equal(L.marketViewBottom, false);
  assert.match(pooledLine("retail"), /^Fewer than 5 brands in this group use push/);
  assert.match(pooledLine("retail"), /Shopping & beauty/);
  const off = cohortLayout(CULT, false);
  assert.equal(off.pooled, false);
  assert.equal(off.pushFewInSections, true);
  const both = cohortLayout({ few: ["push", "email"], push_market_view: CULT.push_market_view }, true);
  assert.equal(both.pooled, false, "both channels under 5 keeps the run 4 single note");
});

test("item 9 + Marco: no 'available.API', a stated test-key reply time, schema 1.6 with email fields", () => {
  const docs = src("./pages/partner/BenchmarkDocs.jsx");
  assert.match(docs, /\{DATA_LICENCE \? " " : null\}/);
  assert.match(docs, /BENCH_SCHEMA = EMAIL_LIVE \? "1\.6" : "1\.5"/);
  for (const f of ["busiest_hour", "dayparts", "offer_share", "offer_depth", "traits"]) assert.ok(docs.includes(`"${f}"`), f);
  assert.equal(TEST_KEY_REPLY, "We reply within one working day.");
  assert.match(docs, /TEST_KEY_REPLY/);
  assert.match(src("./pages/Pricing.jsx"), /TEST_KEY_REPLY/);
});

test("Methodology: no 'push coming soon' next to a live email market when EMAIL_LIVE is on", () => {
  const m = src("./pages/Methodology.jsx");
  assert.match(m, /const MARKETS = EMAIL_LIVE \? \[\.\.\.MARKETS_ALL\.slice\(0, 6\), \.\.\.MARKETS_RUN5_TAIL\]/);
  const tail = m.slice(m.indexOf("const MARKETS_RUN5_TAIL"), m.indexOf("const MARKETS_ALL"));
  assert.doesNotMatch(tail, /coming soon/i);
  assert.match(src("./components/ui/CoverageChip.jsx"), /tracked: \{ word: "Brands tracked"/);
});

test("Explore > Email wires the public teasers and the canonical sector list", () => {
  const e = src("./pages/explore/ExploreEmail.jsx");
  assert.match(e, /fetchPublicMixSubjects/);
  assert.match(e, /loadCanonMarkets/);
  assert.match(e, /countryLabel/);
  assert.match(e, /data-country-offers/);
  assert.match(e, /\(coming soon\)/);
});

test("api contract s4: being_added maps to Being added, none to Not tracked yet", async () => {
  const { apiEmailStatus } = await import("./utils/coverage.js");
  assert.equal(apiEmailStatus({ email_status: "being_added" }), "collecting");
  assert.equal(apiEmailStatus({ email_status: "none" }), "none");
  assert.equal(apiEmailStatus({}), null);
  assert.equal(emailStatus({ slug: "boots", name: "Boots", channels: [{ channel: "mobile_push" }], email_status: "being_added" }, JAN), "collecting");
  assert.equal(emailStatus({ slug: "zara", name: "Zara", channels: [{ channel: "mobile_push" }], email_status: "none" }, JAN), "none");
});

test("markets s6: email.status coming_soon is a disabled email option", () => {
  const opts = emailCanonSectors([{ key: "sports", label: "Sport", email: { live: true, status: "coming_soon" } }, { key: "retail", label: "Shopping & beauty", email: { live: true, status: "live" } }]);
  assert.deepEqual(opts.map((o) => [o.key, o.soon]), [["sports", true], ["retail", false]]);
});

test("item 14 + s2: the email sentence follows the bars; email hours are never labelled UTC", async () => {
  const { emailPeakPhrase, emailTzText } = await import("./utils/sampleBrand.js");
  assert.match(emailPeakPhrase([{ label: "Morning (6-12)", share: 0.35 }, { label: "Afternoon (12-18)", share: 0.35 }, { label: "Evening (18-24)", share: 0.2 }]), /split evenly between the morning and the afternoon/);
  assert.match(emailPeakPhrase([{ label: "Morning (6-12)", share: 0.54 }, { label: "Evening (18-24)", share: 0.14 }]), /^most of these emails land in the morning/);
  assert.match(emailPeakPhrase([{ label: "Morning (6-12)", share: 0.4 }, { label: "Evening (18-24)", share: 0.3 }]), /most often in the morning/);
  assert.equal(emailTzText({ timezone: "UTC" }), "Times are each sender's local time.");
  assert.equal(emailTzText({ timezone_label: "Paris time" }), "Times are Paris time.");
  const sample = src("./pages/sample/SampleBrand.jsx");
  assert.match(sample, /EMAIL_LIVE \? emailTzText\(e\)/);
});

test("cohort: a 200 that is not JSON is an error, not a null body", async () => {
  const { fetchCohortView } = await import("./utils/cohort.js");
  const fetchImpl = async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError("html"); } });
  await assert.rejects(fetchCohortView("", { q: "Cult Beauty", fetchImpl }), /not JSON/);
});

test("signed-in brand page shows email next to push; expected date only from the API", async () => {
  const { emailExpectedText } = await import("./utils/coverage.js");
  assert.equal(emailExpectedText({ email_expected_from: "2027-01-27" }), "Its email figures are expected from 27 Jan 2027.");
  assert.equal(emailExpectedText({}), "");
  const watch = src("./pages/watch/Watch.jsx");
  assert.match(watch, /EMAIL_LIVE \? <BrandEmailCard/);
  const prev = src("./components/watch/BrandPreview.jsx");
  assert.match(prev, /export function BrandEmailCard/);
  assert.match(prev, /Email: not tracked yet for/);
});

test("twice-failed B: the cohort offer figure uses the API's Under 1% label, never a bare 0%", async () => {
  const { cohortOfferText } = await import("./utils/cohort.js");
  assert.equal(cohortOfferText({ offer_share: 0, offer_share_label: "Under 1%" }), "Under 1%");
  assert.equal(cohortOfferText({ offer_share: 0.12 }), "12%");
  assert.match(src("./pages/Cohort.jsx"), /RUN5_WEB \? cohortOfferText\(push\.offers\)/);
});
