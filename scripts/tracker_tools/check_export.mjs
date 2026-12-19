// Checks the tracker export mappers (src/utils/trackerExport.js) against the outward rules the API enforces:
// typed columns only, shares 0-1, no count/click/open keys, no push text (persuasion keys allowed, decision 9).
//   node scripts/tracker_tools/check_export.mjs                      self-test on a synthetic brand page
//   node scripts/tracker_tools/check_export.mjs --data <tracker data JSON> --picks a,b --out <file>
//     builds the whole-tracker export document from a tracker data file (e.g. the synthetic sample) and writes it.
import { readFileSync, writeFileSync } from "node:fs";
import { brandExportDoc, trackerExportDoc } from "../../src/utils/trackerExport.js";

const UNITS = new Set(["label", "date", "hour", "share", "index", "pct_off", "chars"]); // no "rate": no per-day push rates
const BAD_KEY =
  /count|(^|_)n($|_)|(^|_)pushes($|_)|(^|_)apps?($|_)|users?|click|open|ctr|(^|_)code($|_)|rank|total|per_day|per_week/i;   // persuasion / offer-end keys allowed (decision 9)

let failures = 0;
const check = (ok, msg) => {
  if (!ok) {
    failures += 1;
    console.error(`FAIL ${msg}`);
  }
};

function validate(doc, label) {
  check(doc.sections.length > 0, `${label}: has sections`);
  for (const s of doc.sections) {
    for (const c of s.columns) {
      check(UNITS.has(c.unit), `${label}/${s.heading}: unit ${c.unit}`);
      check(!BAD_KEY.test(c.key), `${label}/${s.heading}: key ${c.key}`);
    }
    for (const r of s.rows) {
      check(r.length === s.columns.length, `${label}/${s.heading}: row width`);
      r.forEach((v, i) => {
        const u = s.columns[i].unit;
        if (v == null) return;
        if (u === "share") check(v >= 0 && v <= 1, `${label}/${s.heading}: share ${v}`);
        if (u === "hour") check(Number.isInteger(v) && v >= 0 && v <= 23, `${label}/${s.heading}: hour ${v}`);
        if (u === "date") check(/^\d{4}-\d{2}-\d{2}$/.test(v), `${label}/${s.heading}: date ${v}`);
      });
    }
  }
}

const days = Array.from({ length: 30 }, (_, i) => `2026-11-${String(i + 1).padStart(2, "0")}`);
// A served brand page (GET /web/tracker/data, app/services/tracker_outward.py): indices and shares only.
const hourRaw = Array.from({ length: 24 }, (_, h) => (h === 19 ? 8 : h >= 8 && h <= 21 ? 4 : 0));
const hourSum = hourRaw.reduce((a, b) => a + b, 0);
const perDay = days.map((_, i) => (i % 3) + 1);
const mean = perDay.reduce((a, b) => a + b, 0) / perDay.length;
const page = {
  slug: "demo",
  name: "Demo Brand",
  category: "Shopping",
  days,
  per_day_index: perDay.map((v) => Math.round((100 * v) / mean)),
  active_share: 1,
  week_change: 1.12,
  hour_shares: hourRaw.map((v) => Math.round((v / hourSum) * 1000) / 1000),
  busiest_hours: [19],
  offers: { pct_off_share: 0.333, free_delivery_share: 0.1, promo_code_share: 0.05, max_pct_off: 50, common_pct_off: [30, 50] },
  offers_week: {
    offer_share: 0.4,
    days_with_offer: 5,
    depth_median: 30,
    vs_last_week: { offer_share: 0.3, depth_median: 25 },
    offers: [{ label: "30% off coats", first_seen: "Wed 25 Nov", days_named: 4, end_text: "Sunday" }],
  },
  recent: [{ at: "2026-11-30T10:00:00Z", title: "SECRET PUSH TEXT", body: "never exported" }],
};

const doc = brandExportDoc(page);
validate(doc, "brand");
const flat = JSON.stringify(doc);
check(!flat.includes("SECRET PUSH TEXT") && !flat.includes("Sunday"), "push text and offer end are not exported");
const hours = doc.sections.find((s) => s.heading.startsWith("Send hours"));
check(Math.abs(hours.rows.reduce((a, r) => a + r[1], 0) - 1) < 0.01, "hour shares sum to 1");
const idx = doc.sections.find((s) => s.heading.startsWith("Daily activity"));
check(Math.abs(idx.rows.reduce((a, r) => a + r[1], 0) / idx.rows.length - 100) < 2, "activity index averages 100");
check(doc.sections.length <= 40, "section cap");

const tdoc = trackerExportDoc({
  pages: { demo: page, other: { ...page, slug: "other", name: "Other Brand" } },
  picks: ["demo", "other"],
  alerts: { alerts: [{ headline: "Demo Brand sent more often than its usual week" }] },
});
validate(tdoc, "tracker");
check(tdoc.sections[0].heading.startsWith("Changes"), "alerts first");
check(tdoc.sections.some((s) => s.heading.startsWith("Other Brand:")), "brand headings prefixed");

const arg = (k) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : null;
};
if (arg("--data")) {
  const data = JSON.parse(readFileSync(arg("--data"), "utf8"));
  const pages = data.brand_pages || data.brands || {}; // API shape, or the synthetic sample file
  const picks = (arg("--picks") || Object.keys(pages).slice(0, 1).join(",")).split(",");
  const out = picks.length === 1 ? brandExportDoc(pages[picks[0]]) : trackerExportDoc({ pages, picks });
  validate(out, "data");
  if (arg("--out")) writeFileSync(arg("--out"), JSON.stringify(out, null, 1));
  console.log(`built ${out.sections.length} sections for ${picks.join(", ")}`);
}

if (failures) {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("trackerExport checks passed");
