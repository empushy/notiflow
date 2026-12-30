// node --test src/guide.test.mjs
// The feature guide (/guide, growth docs audit 2026-12-29): every entry complete, every link a real route, the
// outward data rules hold, and the guide is linked from the footer, Pricing and Methodology.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { GUIDE_ITEMS, GUIDE_NOTE, GUIDE_SECTIONS } from "./content/guide.js";
import { EMAIL_VIEWS } from "./utils/emailDash.js";
import * as flags from "./flags.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const FIELDS = ["id", "title", "plan", "what", "how", "value", "example"];

test("GUIDE is a launched flag (default on, in DEFAULT_ON)", () => {
  assert.equal(flags.GUIDE, true);
  assert.ok(flags.DEFAULT_ON.includes("GUIDE"));
});

test("every entry says what, how, why and gives an example; anchors are unique", () => {
  const ids = new Set();
  for (const s of GUIDE_SECTIONS) {
    assert.ok(s.id && s.title && s.intro, s.id);
    assert.ok(!ids.has(s.id), s.id);
    ids.add(s.id);
    assert.ok(s.items.length > 0, s.id);
  }
  for (const it of GUIDE_ITEMS) {
    for (const f of FIELDS) assert.ok(typeof it[f] === "string" && it[f].trim().length > 2, `${it.id}.${f}`);
    assert.match(it.id, /^[a-z0-9-]+$/, it.id);
    assert.ok(!ids.has(it.id), `duplicate anchor ${it.id}`);
    ids.add(it.id);
    assert.ok(it.to === null || it.to.startsWith("/"), it.id);
  }
});

test("every guide link opens a real route", () => {
  const routes = read("./routes.jsx");
  const paths = [...routes.matchAll(/path: "([^"]+)"/g)].map((m) => m[1]).map((p) => (p.startsWith("/") ? p : `/settings/${p}`));
  const matches = (to) =>
    paths.some((p) => {
      const re = new RegExp(`^${p.replace(/:[a-z]+/gi, "[^/]+")}$`);
      return re.test(to);
    });
  for (const it of GUIDE_ITEMS) {
    if (!it.to) continue;
    const to = it.to.split("#")[0].split("?")[0];
    assert.ok(matches(to), `${it.id}: ${to}`);
  }
});

test("guide copy keeps the outward data rules", () => {
  const text = [GUIDE_NOTE, ...GUIDE_SECTIONS.flatMap((s) => [s.title, s.intro]), ...GUIDE_ITEMS.flatMap((it) => FIELDS.map((f) => it[f]))].join("\n");
  // nothing about how data is captured, no panel, no location, three channels only
  assert.doesNotMatch(text, /\b(?:panel|device|emulator|collector|captur\w*|scrap\w*|subscribed|desktop)\b/i);
  assert.doesNotMatch(text, /Dublin|Irish time/i);
  // no engagement rates
  assert.doesNotMatch(text, /\bclick|open rate|\bopens\b|tap rate|conversion rate/i);
  // no counts of apps, brands or messages (product limits such as "up to 25 brands" are fine)
  assert.doesNotMatch(text, /(?<!up to |Up to |compare )\b\d[\d,.]*\+?\s*(?:apps|brands|pushes|notifications|emails|messages|senders)\b/);
  assert.doesNotMatch(text, /\bN (?:apps|brands)\b|how many (?:apps|brands)/i);
  // no withheld-data notes
  assert.doesNotMatch(text, /too few|not enough|not shown|withheld|insufficient/i);
  // no live alert promise (alerts are coming soon)
  assert.doesNotMatch(text, /with alerts|alerts you when|alert you when|get an alert/i);
});

test("examples name only the public sample brands", () => {
  const OK = ["Etsy", "DramaBox", "Zara", "Woodoku", "RTE News", "Wonderbox", "Smartbox"];
  const named = new Set();
  for (const it of GUIDE_ITEMS) {
    for (const b of OK) if (it.example.includes(b) || it.what.includes(b)) named.add(b);
  }
  assert.ok(named.size > 0);
  // a capitalised two-word "brand-like" name that is not a sample brand or a product term would be a slip; spot-check
  // the usual suspects instead of guessing every brand.
  const text = GUIDE_ITEMS.map((it) => it.example).join("\n");
  assert.doesNotMatch(text, /\b(?:ASOS|Boots|Zalando|Boden|Temu|Shein|Amazon|Nike)\b/);
});

test("the guide is linked from the footer, Pricing and Methodology, behind its flag", () => {
  assert.match(read("./partials/Footer.jsx"), /GUIDE \? \[\{ label: "Guide", href: "\/guide" \}\]/);
  for (const p of ["./pages/Pricing.jsx", "./pages/Methodology.jsx"]) {
    const src = read(p);
    assert.match(src, /href="\/guide"/, p);
    assert.match(src, /GUIDE/, p);
  }
  assert.match(read("./routes.jsx"), /path: "\/guide", flag: GUIDE/);
});

test("pages that lacked a one-line intro now have one", () => {
  for (const v of EMAIL_VIEWS) assert.ok(v.intro && v.intro.length > 10, v.slug);
  assert.match(read("./pages/explore/ExploreEmail.jsx"), /view \? view\.intro/);
  assert.match(read("./pages/settings/ApiKeys.jsx"), /title="API keys" purpose="/);
  assert.match(read("./pages/Cohort.jsx"), /Type a rival we don't track/);
});

test("API docs carry an example request and response per endpoint", () => {
  const src = read("./pages/partner/BenchmarkDocs.jsx");
  for (const ep of ["/bench/v1/meta", "/bench/v1/retail/emoji_share", "/bench/v1/compare/", "/bench/v1/brands/etsy",
    "/bench/v1/brands/mine", "-X DELETE", "/bench/v1/email/", "/v1/brands/lookalikes", "/v1/brands/send-profile",
    "/v1/copy/typicality", "/v1/copy/labels"]) {
    assert.ok(src.includes(ep), ep);
  }
  for (const id of ["endpoints", "examples", "brands", "email", "ml", "widget"]) assert.match(src, new RegExp(`id(?:=|: )"${id}"`), id);
  // the new examples: indices and shares only, no click or open rates
  const block = src.slice(src.indexOf("const BENCH_EXAMPLES"), src.indexOf("function Example("));
  assert.doesNotMatch(block, /click|open_rate|opens|"count"|"n_|total_/i);
});

test("Trending / Mentions guide entries (flagged) are complete and keep the same rules", async () => {
  const { TREND_GUIDE_ITEMS } = await import("./content/guide.js");
  const routes = read("./routes.jsx");
  for (const it of TREND_GUIDE_ITEMS) {
    for (const f of FIELDS) assert.ok(typeof it[f] === "string" && it[f].trim().length > 2, `${it.id}.${f}`);
    assert.ok(routes.includes(`path: "${it.to}"`), it.id);
  }
  const text = TREND_GUIDE_ITEMS.flatMap((it) => FIELDS.map((f) => it[f])).join("\n");
  assert.doesNotMatch(text, /\b(?:panel|device|emulator|collector|captur\w*|scrap\w*|subscribed|desktop)\b/i);
  assert.doesNotMatch(text, /Dublin|Irish time|\bclick|open rate|\bopens\b|tap rate|conversion rate/i);
  assert.doesNotMatch(text, /\b\d[\d,.]*\+?\s*(?:apps|brands|pushes|notifications|emails|messages|senders)\b/);
});
