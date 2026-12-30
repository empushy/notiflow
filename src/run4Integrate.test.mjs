// Run 4 integration (2026-12-30): the api engineer's "for the web engineer" items not covered by audit/run4-web-1230,
// behind RUN4_WEB: push.archive on brand pages, light archive bands, BenchmarkDocs schema 1.5 wording, history CSV
// link on methodology (guide and the API page already link it).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { RUN4_WEB } from "./flags.js";
import { archiveLightLines, pushArchive } from "./utils/coverage.js";
import { HISTORY_CSV_PATH, HISTORY_CSV_URL } from "./utils/pricingPlans.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

const LIGHT = { length: "51 to 100 characters", traits: [{ label: "Emoji", level: "often" }, { label: "A question", level: "sometimes" }], week: "mostly weekdays", note: "few archive pushes: bands only" };

test("light archive view reads as bands and words, never the internal note", () => {
  assert.deepEqual(archiveLightLines(LIGHT), ["Typical length: 51 to 100 characters", "Emoji: often \u00b7 A question: sometimes", "Mostly weekdays"]);
  assert.deepEqual(archiveLightLines(null), []);
  assert.ok(!archiveLightLines(LIGHT).join(" ").includes("few"));
});

test("push.archive is used only when the source is archive and it carries figures or light", () => {
  assert.equal(RUN4_WEB, true);
  const page = (push) => ({ name: "GetYourGuide", page: { push } });
  const a = pushArchive(page({ source: "archive", line: "Few pushes lately \u00b7 how GetYourGuide pushed October 2023 to August 2024 (archive)", archive: { period: {}, light: LIGHT } }));
  assert.equal(a.light, LIGHT);
  assert.match(a.line, /^Few pushes lately/);
  assert.equal(pushArchive(page({ source: "market", archive: { light: LIGHT } })), null);
  assert.equal(pushArchive(page({ source: "archive", archive: { period: {} } })), null);
  assert.equal(pushArchive({ name: "x" }), null);
});

test("brand page and archive page render the shared archive block", () => {
  const bp = read("./components/watch/BrandPreview.jsx");
  assert.match(bp, /const arch = pushArchive\(brand\)/);
  assert.match(bp, /data-push-archive/);
  assert.match(bp, /<ArchiveFigures f=\{arch\.figures\} \/> : <ArchiveLight/);
  const av = read("./pages/ArchiveView.jsx");
  assert.match(av, /import \{ ArchiveFigures, ArchiveLight \} from "..\/components\/coverage\/ArchiveFigures"/);
  assert.match(av, /RUN4_WEB && view\.light \? <ArchiveLight/);
  assert.doesNotMatch(av, /function ArchiveFigures/);
  assert.match(read("./components/coverage/ArchiveFigures.jsx"), /export function ArchiveFigures\(/);
});

test("BenchmarkDocs: neutral reason codes and schema 1.5", () => {
  const d = read("./pages/partner/BenchmarkDocs.jsx");
  assert.match(d, /<code>small_cell<\/code>/);
  assert.match(d, /<code>schema_version<\/code>, now <code>(?:1\.5|\{BENCH_SCHEMA\})<\/code>/);  // run 5: BENCH_SCHEMA (1.6 with EMAIL_LIVE, else 1.5)
  assert.doesNotMatch(d, /too_few_apps|too few apps/i);
});

test("history CSV: methodology links both files; guide and the API page link it", () => {
  assert.equal(HISTORY_CSV_PATH, "/samples/notiflow-market-history.csv");
  const m = read("./pages/Methodology.jsx");
  assert.match(m, /RUN4_WEB \? \(\s*<p[^>]*data-history-csv/);
  assert.match(m, /href=\{HISTORY_CSV_PATH\}/);
  assert.match(m, /href=\{HISTORY_CSV_URL\}/);
  assert.ok(read("./content/guide.js").includes(HISTORY_CSV_URL));
  assert.match(read("./pages/partner/BenchmarkDocs.jsx"), /href=\{HISTORY_CSV_URL\}/);
  const csv = read("../public/samples/notiflow-market-history.csv");
  assert.match(csv.split(/\r?\n/)[0], /^week_start,market,market_label,era,index,status,note$/);
});
