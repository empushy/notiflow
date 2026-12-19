// node --test src/utils/tracker.test.mjs
// Brand tracker live in code (2026-12-19): on by default, in the sidebar, and the page shows no push counts,
// no selection rule and none of the words that say how the data is gathered.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { FLAGS } from "../flags.js";
import { navGroups, sectionOf } from "../nav.js";
import { outwardPage } from "./tracker.js";

const RAW = {
  name: "Harbour & Pine",
  slug: "harbour-and-pine",
  category: "Fashion",
  pushes: 60,
  days: Array.from({ length: 30 }, (_, i) => `2026-11-${String(i + 1).padStart(2, "0")}`),
  per_day: Array.from({ length: 30 }, (_, i) => (i % 3) + 1),
  hours: Array.from({ length: 24 }, (_, h) => (h === 19 ? 30 : h === 8 ? 30 : 0)),
  busiest_hours: [19, 8],
  active_days: 30,
  personalised_not_quoted: 4,
  offers: { with_pct_off: 12, free_delivery: 6, promo_code: 2, max_pct_off: 40, top_pct_off: [{ pct: 20, pushes: 5 }] },
  recent: [{ when: "Mon 30 Nov 19:02", at: "2026-11-30T19:02", title: "Sale", body: "20% off", app: "x" }],
};

function keys(o, out = new Set()) {
  if (Array.isArray(o)) o.forEach((x) => keys(x, out));
  else if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) out.add(k) && keys(v, out);
  return out;
}

test("the tracker is on by default and sits in the Watch group of the sidebar", () => {
  assert.equal(FLAGS.TRACKER, true);
  const watch = navGroups({ TRACKER: FLAGS.TRACKER })[0];
  assert.ok(watch.items.some((i) => i.to === "/tracker" && i.icon === "tracker"));
  assert.equal(navGroups({})[0].items.some((i) => i.to === "/tracker"), false, "only with the flag");
  assert.equal(sectionOf("/tracker")?.label, "Watch");
});

test("the dev preview page has the served shape: indices and shares, no counts", () => {
  const p = outwardPage(RAW);
  const banned = ["pushes", "per_day", "hours", "active_days", "personalised_not_quoted", "with_pct_off", "free_delivery",
    "promo_code", "top_pct_off", "app"];
  for (const k of banned) assert.equal(keys(p).has(k), false, k);
  assert.equal(p.per_day_index.length, 30);
  assert.ok(Math.abs(p.per_day_index.reduce((a, v) => a + v, 0) / 30 - 100) < 2);
  assert.ok(Math.abs(p.hour_shares.reduce((a, v) => a + v, 0) - 1) < 0.01);
  assert.deepEqual(p.offers.common_pct_off, [20]);
});

test("the tracker page shows no counts, rule, withheld notes or capture words", () => {
  const src = readFileSync(new URL("../pages/push/Tracker.jsx", import.meta.url), "utf8");
  const code = src.replace(/^\s*\/\/.*$/gm, "").replace(/\bPanel\b/g, ""); // the <Panel> component is not copy
  for (const field of ["page.pushes", "per_day\\b", "page.hours", "active_days", "with_pct_off", "ruleText", "DataNote"]) {
    assert.doesNotMatch(code, new RegExp(field), field);
  }
  assert.doesNotMatch(
    code,
    /\b(phones?|devices?|emulators?|Pi|panels?|monitored|collectors?|observed|collection|Dublin)\b|not shown|too few|one app|never quoted|enough recent data/i,
  );
  const parts = readFileSync(new URL("../components/push/PushParts.jsx", import.meta.url), "utf8");
  assert.doesNotMatch(parts.match(/export function PushQuote[\s\S]*?\r?\n}\r?\n/)[0], /Dublin/); // CRLF checkouts too
});

test("tracker tools (on since 2026-12-19): no withheld notes, 44 px controls, the tracker's own gate", () => {
  const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, "");
  const cc = read("../components/tracker/CopyCheck.jsx");
  assert.doesNotMatch(cc, /No market figure|not shown|too few|Dublin/);
  assert.match(cc, /className=\{btn\.primary\}/);
  assert.match(read("../components/tracker/ExportButton.jsx"), /\$\{tap\}/);
  const page = read("../pages/tracker/CopyCheckPage.jsx");
  assert.match(page, /<TrackerGate/);
  assert.match(page, /btn\.cta/);
});
