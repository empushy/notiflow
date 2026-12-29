import test from "node:test";
import assert from "node:assert/strict";
import { buildDigest, utcDataTo, utcWhen } from "./trackerDigest.js";

const days = Array.from({ length: 30 }, (_, i) => new Date(Date.UTC(2026, 10, 29 + i)).toISOString().slice(0, 10));
const per = Array.from({ length: 30 }, (_, i) => (i >= 16 && i < 23 ? 2 : i >= 23 ? 3 : 1));
const page = {
  name: "Shop A",
  slug: "shop-a",
  days,
  per_day: per,
  hours: Array.from({ length: 24 }, (_, h) => (h === 9 ? 10 : h === 18 ? 5 : 0)),
  offers: { with_pct_off: 12, free_delivery: 3, promo_code: 0, max_pct_off: 50 },
  recent: [{ when: "Mon 28 Dec 09:05", at: "2026-12-28T09:05", title: "Sale", body: "50% off" }],
};
const data = { data_to: "2026-12-28 05:59 Dublin", caveat: "Pushes tracked by NotiFlow.", brand_pages: { "shop-a": page } };

test("digest uses an index and shares, never push counts or a zone name", () => {
  const d = buildDigest(data, ["shop-a"], { appUrl: "https://x.invalid/tracker" });
  for (const out of [d.text, d.html]) {
    assert.match(out, /\+50% vs the week before/);
    assert.match(out, /% of its pushes named a % off \(up to 50%\)/);
    assert.doesNotMatch(out, /\b\d+ pushes\b|\b\d+ push\b|Irish|Dublin/);
    assert.match(out, /09:00 and 18:00 UTC/);
    assert.match(out, /Data to 2026-12-28 05:59 UTC/);
  }
});

test("collector clock converts to UTC in summer time", () => {
  assert.equal(utcWhen("2026-07-01T09:05"), "Wed 01 Jul 08:05 UTC");
  assert.equal(utcWhen("2026-12-28T09:05"), "Mon 28 Dec 09:05 UTC");
  assert.equal(utcDataTo("2026-07-01 00:30 Dublin"), "2026-06-30 23:30 UTC");
});
