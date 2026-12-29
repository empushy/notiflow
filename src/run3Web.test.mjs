// Persona run 3 (REQUEST-2026-12-30-persona-run3-fixes): /auth links real documents (21), one API scope sentence (9),
// sandbox note, academic form (Dr Byrne), bulk coverage (Priya).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { API_SCOPE_LINE, CUSTOM_DATA_LINE, SANDBOX_LINE } from "./utils/pricingPlans.js";
import { academicMailto } from "./utils/academic.js";
import { BULK_MAX, agencyMailto, checkBulk, parseNames, rowFromCheck, tableCsv, tableRow } from "./utils/bulkCoverage.js";
import { ACADEMIC_FORM, BULK_COVERAGE, DATA_LICENCE } from "./flags.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("/auth names no Terms page that does not exist (21)", () => {
  assert.equal(DATA_LICENCE, false);
  const src = read("./pages/Auth.jsx");
  assert.doesNotMatch(src, /href="\/terms"/);
  assert.match(src, /href="\/privacy"/);
  assert.match(src, /href="\/terms\/watchlist"/);
  assert.match(src, /DATA_LICENCE \?/);
});

test("Pricing and the API page say market-level only (9)", () => {
  assert.doesNotMatch(CUSTOM_DATA_LINE, /brand figures/);
  assert.match(CUSTOM_DATA_LINE, /Market-level/);
  assert.match(API_SCOPE_LINE, /^Market-level figures only/);
  assert.match(read("./pages/partner/BenchmarkDocs.jsx"), /\{API_SCOPE_LINE\}/);
  assert.doesNotMatch(SANDBOX_LINE, /€|free|\d+ days/);
});

test("academic form: email with every answer, no price", () => {
  assert.equal(ACADEMIC_FORM, true);
  const href = academicMailto("a@b.c", { name: "Ann Byrne", email: "ann@uni.ie", title: "Push timing", needs: ["Account access"], agree: true });
  assert.match(href, /^mailto:a@b\.c\?subject=NotiFlow%20non-commercial%20research%3A%20Push%20timing/);
  const body = decodeURIComponent(href.split("body=")[1]);
  assert.match(body, /Email: ann@uni\.ie/);
  assert.match(body, /What I need: Account access/);
  assert.match(body, /: yes$/);
  const form = read("./components/AcademicForm.jsx");
  assert.doesNotMatch(form.replace(/^\s*\/\/.*$/gm, ""), /€|\bprice\b|\bfree\b/i);
  assert.match(read("./pages/Methodology.jsx"), /<AcademicForm \/>/);
});

test("bulk coverage: parse, rows, CSV, fallback", async () => {
  assert.equal(BULK_COVERAGE, true);
  const many = Array.from({ length: 30 }, (_, i) => `Brand ${i}`).join("\n");
  assert.equal(parseNames(many).names.length, BULK_MAX);
  assert.equal(parseNames(many).more, true);
  assert.deepEqual(parseNames("Zara\nzara, ASOS; \n\nPrimark").names, ["Zara", "ASOS", "Primark"]);

  const t = tableRow({ query: "Penneys", status: "thin", name: "Primark", slug: "primark", alias_of: "Primark",
    channels: [{ channel: "mobile_push", label: "Mobile push", since_label: "December 2026" }], line: "Tracked · thin history (since December 2026) · market view used until 23 Feb 2027" });
  assert.equal(t.brand, "Primark");
  assert.equal(t.push, "Since December 2026");
  assert.equal(t.email, "");
  assert.equal(t.get, "Thin history: market view");
  assert.equal(t.alias, "Penneys -> Primark");
  const a = tableRow({ query: "Homescapes", status: "archive", name: "Homescapes", slug: "homescapes", archive: [{ channel: "mobile_push", label: "Mobile push", until_label: "November 2023" }], line: "In our archive to November 2023" });
  assert.equal(a.push, "Archive to November 2023");
  assert.equal(a.get, "Archive view");
  const n = tableRow({ query: "Candy Crush", status: "not_tracked", similar: [{ name: "Fishdom" }] });
  assert.deepEqual(n.similar, ["Fishdom"]);
  const csv = tableCsv([t, a, n]);
  assert.match(csv, /^Brand,Push,Email,Since,What you get\n/);
  assert.doesNotMatch(csv, /\b\d+ (pushes|emails|apps|brands)\b/);
  assert.match(decodeURIComponent(agencyMailto("a@b.c", [t, n])), /Candy Crush \(not tracked yet\)/);

  // bulk route 404 -> one /check per name
  const calls = [];
  const fetchImpl = async (url, opts) => {
    calls.push(url);
    if (opts?.method === "POST") return { ok: false, status: 404, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => ({ found: true, brand: { name: "Zara", slug: "zara", channels: [] } }) };
  };
  const rows = await checkBulk("https://x", ["Zara", "ASOS"], fetchImpl);
  assert.equal(rows.length, 2);
  assert.equal(calls.filter((c) => c.includes("/check?")).length, 2);
  assert.equal(rowFromCheck("x", null).status, "not_tracked");
  // bulk route live -> its rows
  const live = await checkBulk("https://x", ["Zara"], async () => ({ ok: true, status: 200, json: async () => ({ rows: [{ query: "Zara", status: "tracked" }] }) }));
  assert.equal(live[0].status, "tracked");
  assert.match(read("./routes.jsx"), /path: "\/coverage\/bulk", flag: COVERAGE_CHECK && BULK_COVERAGE/);
});
