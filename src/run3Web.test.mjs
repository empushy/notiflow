// Persona run 3 (REQUEST-2026-12-30-persona-run3-fixes): /auth links real documents (21), one API scope sentence (9),
// sandbox note, academic form (Dr Byrne), bulk coverage (Priya).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { API_SCOPE_LINE, API_SCOPE_LINES, CUSTOM_DATA_LINE, CUSTOM_DATA_LINES, SANDBOX_LINE, SANDBOX_LINES } from "./utils/pricingPlans.js";
import { fetchCoverageBrand, pageEmailBlock } from "./utils/coverage.js";
import { academicMailto } from "./utils/academic.js";
import { BULK_MAX, agencyMailto, checkBulk, parseNames, rowFromCheck, tableCsv, tableRow } from "./utils/bulkCoverage.js";
import { ACADEMIC_FORM, BRAND_API, BULK_COVERAGE, DATA_LICENCE } from "./flags.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("/auth names no Terms page that does not exist (21); legal wording kept (9a88d44)", () => {
  assert.equal(DATA_LICENCE, true);
  const src = read("./pages/Auth.jsx");
  assert.doesNotMatch(src, /href="\/terms"/);
  assert.match(src, /href="\/privacy"/);
  assert.match(src, /href="\/terms\/use"/);
  assert.match(src, /By signing in or signing up, you agree to our/);
});

test("decision A: the paid API offers brand figures by name, within the data rules (9)", () => {
  assert.equal(BRAND_API, true);
  assert.equal(API_SCOPE_LINE, API_SCOPE_LINES.brand);
  assert.equal(CUSTOM_DATA_LINE, CUSTOM_DATA_LINES.brand);
  assert.equal(SANDBOX_LINE, SANDBOX_LINES.brand);
  for (const l of [API_SCOPE_LINES.brand, CUSTOM_DATA_LINES.brand]) {
    assert.match(l, /by name/);
    assert.match(l, /up to 25/);
    assert.match(l, /Indices and shares only/);
  }
  assert.match(API_SCOPE_LINES.brand, /30 days/);
  assert.match(SANDBOX_LINES.brand, /sample brands/);
  // off: the run 3 market-level wording
  assert.match(API_SCOPE_LINES.market, /^Market-level figures only/);
  assert.match(CUSTOM_DATA_LINES.market, /Market-level/);
  for (const l of [...Object.values(API_SCOPE_LINES), ...Object.values(CUSTOM_DATA_LINES), ...Object.values(SANDBOX_LINES)]) {
    // run 4 A3 (approved 30 Dec): the test key line says "free for 14 days"; prices live in API_PRICE_BANDS
    assert.doesNotMatch(l, /€|\bapps\b|panel|\bcounts?\b|rank/i);
  }
  const docs = read("./pages/partner/BenchmarkDocs.jsx");
  assert.match(docs, /\{API_SCOPE_LINE\}/);
  assert.match(docs, /\/bench\/v1\/brands\/&#123;name&#125;/);
  assert.match(docs, /\/bench\/v1\/brands\/mine/);
  assert.match(docs, /brand_limit/);
  assert.match(docs, /swap_locked/);
  assert.match(docs, /Sandbox keys read the sample brands only/);
  assert.match(docs, /there is no list of brands/);
});

test("brand pages read GET /web/coverage/brand first, the check while it is not deployed", async () => {
  const calls = [];
  const ok = (body) => ({ ok: true, status: 200, json: async () => body });
  const f = async (u) => {
    calls.push(u);
    return ok({ found: true, brand: { name: "Wonderbox", slug: "wonderbox", channels: [] }, push: null, email: { source: "brand", block: { ready: true, busiest_hour: 9 } }, archive: true });
  };
  const b = await fetchCoverageBrand("https://x", "wonderbox", f);
  assert.match(calls[0], /\/web\/coverage\/brand\?slug=wonderbox$/);
  assert.equal(b.name, "Wonderbox");
  assert.equal(b.page.archive, true);
  assert.equal(pageEmailBlock(b).busiest_hour, 9);
  assert.equal(pageEmailBlock({ page: { email: { source: "market", line: "Market view" } } }), null);
  assert.equal(await fetchCoverageBrand("https://x", "nope", async () => ({ ok: false, status: 404, json: async () => ({ found: false }) })), null);
  assert.equal(await fetchCoverageBrand("https://x", "x", async () => { throw new Error("down"); }), null);
  const src = read("./components/watch/BrandPreview.jsx");
  assert.match(src, /fetchCoverageBrand\(API_URL, slug\)[\s\S]*checkBrand\(API_URL, slugQuery\(slug\)\)/);
});

test("archive view labels market_figures as the market, never as how the brand pushed (api item 16)", () => {
  const src = read("./pages/ArchiveView.jsx");
  assert.match(src, /view\?\.source === "market"/);
  assert.match(src, /f=\{view\.market_figures\} title=\{`Market view: \$\{marketLabel\} in the archive`\}/);
  assert.match(src, /marketOnly \? `\$\{name\} in our archive` : `How \$\{name\} pushed`/);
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
  // run 4 (Aoife, EMAIL_ADDING): Primark is on the email capture list, so its email cell says so until it expires
  assert.equal(t.email, Date.now() < Date.parse("2027-01-29T00:00:00Z") ? "Being added" : "");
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
