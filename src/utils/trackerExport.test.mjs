// node --test src/utils/trackerExport.test.mjs
// Exports are built from the served tracker pages (API tracker_outward: indices and shares only), so they carry no
// push counts and no per-day push rates (2026-12-19 real-data check).
import test from "node:test";
import assert from "node:assert/strict";

import { brandExportDoc, trackerExportDoc } from "./trackerExport.js";

const days = Array.from({ length: 30 }, (_, i) => `2026-11-${String(i + 1).padStart(2, "0")}`);
const page = {
  slug: "demo",
  name: "Demo Brand",
  category: "Fashion",
  days,
  per_day_index: days.map((_, i) => [50, 100, 150][i % 3]),
  active_share: 0.37,
  week_change: 2.14,
  hour_shares: Array.from({ length: 24 }, (_, h) => (h === 19 ? 0.5 : h === 12 ? 0.5 : 0)),
  offers: { pct_off_share: 0.4, free_delivery_share: 0.1, promo_code_share: 0, max_pct_off: 60, common_pct_off: [30, 50] },
  offers_week: { offer_share: 0.5, days_with_offer: 5, depth_median: 30, vs_last_week: { offer_share: 0.2, depth_median: 20 },
    offers: [{ label: "30% off coats", first_seen: "Wed 25 Nov", days_named: 4 }] },
  recent: [{ at: "2026-11-30T10:00:00Z", title: "SECRET PUSH TEXT", body: "never exported" }],
};
const UNITS = new Set(["label", "date", "hour", "share", "index", "pct_off", "chars"]);

test("a served brand page exports indices and shares only", () => {
  const doc = brandExportDoc(page);
  const flat = JSON.stringify(doc);
  assert.ok(!flat.includes("SECRET PUSH TEXT"));
  assert.doesNotMatch(flat, /per[_ ]day"|per[_ ]week|pushes per|"rate"/i);
  for (const s of doc.sections) for (const c of s.columns) assert.ok(UNITS.has(c.unit), `${s.heading}: ${c.unit}`);
  const cadence = doc.sections[0];
  assert.deepEqual(cadence.rows[0], ["Demo Brand", 0.37, 214]);
  assert.equal(doc.sections.find((s) => s.heading.startsWith("Send hours")).rows[19][1], 0.5);
  assert.equal(doc.sections.find((s) => s.heading === "Daily activity").rows.length, 30);
  assert.deepEqual(doc.sections.find((s) => s.heading === "Offers").rows.map((r) => r[1]), [0.4, 0.1, 0]);
  assert.deepEqual(doc.sections.find((s) => s.heading === "% off named").rows, [["Biggest % off named", 60], ["Often named", 30], ["Often named", 50]]);
});

test("missing fields leave sections out instead of exporting zeros", () => {
  const doc = brandExportDoc({ slug: "x", name: "X", days: [], week_change: null });
  assert.equal(doc.sections.length, 1);
  assert.deepEqual(doc.sections[0].rows[0], ["X", null, null]);
});

test("whole tracker: alerts first, then each brand with its name", () => {
  const doc = trackerExportDoc({ pages: { demo: page, b: { ...page, slug: "b", name: "B" } }, picks: ["demo", "b"],
    alerts: { alerts: [{ headline: "Demo Brand is sending more since Mon 16 Nov: about 2.1x its usual daily rate." }] } });
  assert.ok(doc.sections[0].heading.startsWith("Changes"));
  assert.ok(doc.sections.some((s) => s.heading.startsWith("B: ")));
});
