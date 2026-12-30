// Persona run 3 (SAMPLES_RUN3): busiest day only when one stands out (item 17), email block says whose email it is
// (item 7), a real recent brief (item 8), fashion / match-3 / retention / gift-box samples, the white-label PDF.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

import { SAMPLES_RUN3 } from "./flags.js";
import { EMAIL_SECTOR, busiestDay, emailSource, quotable, recentSince, steadyTile } from "./utils/sampleBrand.js";
import { AGENCY_NOTES, WHITE_LABEL_PDF } from "./utils/pricingPlans.js";

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const META = read("./data/samples/meta.json");
const market = (k) => read(`./data/samples/${k}.json`);

test("flag on by default", () => assert.equal(SAMPLES_RUN3, true));

test("busiestDay: none when every active day is equal or nothing stands out; the day when one does", () => {
  const flat = Array.from({ length: 28 }, (_, i) => ({ date: `2026-12-${String(i + 1).padStart(2, "0")}`, index: 100 }));
  assert.equal(busiestDay(flat), null);
  assert.equal(busiestDay([{ date: "a", index: 105 }, { date: "b", index: 100 }, { date: "c", index: 100 }]), null);
  assert.deepEqual(busiestDay([{ date: "a", index: 200 }, { date: "b", index: 100 }, { date: "c", index: 90 }, { date: "d", index: 0 }]), { date: "a", index: 200 });
  assert.equal(busiestDay([{ date: "a", index: 200 }, { date: "b", index: 200 }, { date: "c", index: 50 }]), null);
  assert.equal(busiestDay([]), null);
  assert.equal(steadyTile(1).value, "Every day");
  assert.equal(steadyTile(0.8).value, "Steady");
});

test("the shipped snapshot never shows a fallback busiest day", () => {
  for (const k of Object.keys(META.markets)) {
    for (const b of market(k).brands) {
      if (b.email_only) continue;
      assert.deepEqual(b.busiest_day, busiestDay(b.days), `${b.slug}: busiest day is the one that stands out, or none`);
    }
  }
});

test("emailSource: brand's own, else its market's, else all markets; never all-market under a brand heading", () => {
  const all = { email_market: { from: "2026-11-03", to: "2026-12-28", dayparts: [{ label: "Morning (6-12)", share: 0.5 }] } };
  const own = emailSource({ name: "Smartbox", email: { busiest_hour: 9 } }, {}, all);
  assert.equal(own.kind, "brand");
  assert.equal(own.title, "Smartbox by email");
  const mk = emailSource({ name: "Zara" }, { market_label: "Shopping & beauty", email_market: { dayparts: [{ label: "Morning (6-12)", share: 0.4 }] } }, all);
  assert.equal(mk.kind, "market");
  assert.equal(mk.title, "Shopping & beauty by email");
  assert.match(mk.sub, /^Zara's market, while its own email builds\.$/);
  const fb = emailSource({ name: "Zara" }, { market_label: "Shopping & beauty" }, all);
  assert.equal(fb.kind, "all");
  assert.equal(fb.title, "All markets by email");
  assert.doesNotMatch(fb.title, /Zara/);
  assert.equal(emailSource({ name: "X" }, {}, {}), null);
  for (const k of Object.keys(META.markets)) assert.ok(EMAIL_SECTOR[k], `email sector for ${k}`);
});

test("run 3 samples: fashion leads retail, match-3 leads games, a workout plan app leads fitness, gift boxes by email", () => {
  assert.equal(market("retail").brands[0].slug, "zara");
  assert.ok(market("retail").brands.some((b) => b.slug === "etsy"), "Etsy kept");
  // run 5: the best covered games brand (F1 Clash) and a coaching app with quotable pushes (Fitness Coach) lead
  assert.equal(market("games").brands[0].slug, "f1-clash");
  assert.equal(market("fitness").brands[0].slug, "lose-weight-app-for-men"); // run 6 item 19
  const gift = market("experiences").brands.filter((b) => b.email_only);
  assert.deepEqual(gift.map((b) => b.slug).sort(), ["smartbox", "wonderbox"]);
  for (const b of gift) {
    assert.ok(b.email && b.email.dayparts.length, `${b.slug} has its own email figures`);
    for (const d of b.email.dayparts) assert.equal(Math.round(d.share * 20), d.share * 20, `${b.slug} share to 5 points`);
    assert.equal(b.pushes, undefined);
  }
});

test("sample brief: a real recent week, four rivals' new offers and an upcoming moment", () => {
  const b = read("./data/sampleBrief.json").briefs[0];
  assert.equal(b.week_start, "2026-12-21");
  assert.ok(b.lines.length >= 4);
  assert.ok(new Set(b.lines.map((l) => l.line.split(":")[0])).size >= 4, "several rivals");
  assert.ok(b.coming_up.length >= 1);
});

test("white-label PDF ships and is linked from the brief and the Agency note", () => {
  assert.ok(existsSync(new URL(`../public${WHITE_LABEL_PDF}`, import.meta.url)));
  const note = AGENCY_NOTES.find((n) => n.link);
  assert.equal(note.link.href, WHITE_LABEL_PDF);
  assert.match(readFileSync(new URL("./pages/sample/SampleBrief.jsx", import.meta.url), "utf8"), /WHITE_LABEL_PDF/);
  const src = readFileSync(new URL("../scripts/build_white_label_pdf.mjs", import.meta.url), "utf8");
  assert.match(src, /Rival \$\{LETTERS\[i\]\}/);
});

test("thin-history line only for a recent start; run 3 quote filters", () => {
  assert.equal(recentSince("December 2026", "2026-12-28"), "December 2026");
  assert.equal(recentSince("May 2021", "2026-12-28"), "");
  assert.equal(recentSince(null, "2026-12-28"), "");
  assert.equal(quotable("Teenager convicted of murder in Co Tipperary."), null);
  assert.equal(quotable("🚀1pc Women's Black Sheer-Look.... stands out"), null);
  assert.equal(quotable("Check Your Free Coins. Don't forget to use them!"), null);
  assert.ok(quotable("ZARA. SALE starts now online."));
});

test('crime lines naming people are not quotable', () => {
  assert.equal(quotable('Family tells murderer John Smith they will never forget'), null);
});
