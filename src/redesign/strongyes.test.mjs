// Persona run 7 "strong yes" (STRONGYES_WEB, AGENCY_UI): pure helpers and source checks.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import * as S from "./strongyes.js";
import { buyOr, checkoutAction } from "../utils/checkout.js";
import { reportMailto } from "../utils/cohort.js";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const read = (p) => fs.readFileSync(path.join(DIR, p), "utf8");

test("one time zone: UK & Irish time, with a date on every card", () => {
  assert.equal(S.TZ_LABEL, "UK & Irish time");
  assert.equal(S.timeLocal("2026-12-31T21:24:42Z"), "21:24");          // winter: same as UTC
  assert.equal(S.timeLocal("2026-07-01T21:24:42Z"), "22:24");          // summer time
  assert.equal(S.hourLocal("2026-07-01T23:30:00Z"), 0);
  const now = Date.parse("2026-12-31T12:00:00Z");
  assert.equal(S.whenLocal("2026-12-31T08:05:00Z", now), "Today, 08:05");
  assert.equal(S.whenLocal("2026-12-30T23:59:00Z", now), "Yesterday, 23:59");
  assert.equal(S.whenLocal("2026-12-29T18:40:00Z", now), "29 Dec, 18:40");
  assert.equal(S.whenLocal("", now), "");
});

test("country filter: six countries, URL value checked, the line says what happened", () => {
  assert.deepEqual(S.COUNTRIES.map((c) => c.key), ["GB", "IE", "FR", "ES", "IT", "BE"]);
  assert.equal(S.normCountry("uk"), "GB");
  assert.equal(S.normCountry("ie"), "IE");
  assert.equal(S.normCountry("DE"), "");
  assert.equal(S.withCountry("/web/x?sector=retail", "GB"), "/web/x?sector=retail&country=GB");
  assert.equal(S.withCountry("/web/x", "IE"), "/web/x?country=IE");
  assert.equal(S.withCountry("/web/x", ""), "/web/x");
  assert.equal(S.withCountry("", "GB"), "");
  assert.equal(S.countryApplied({ filters: { country: "GB" } }, "GB"), true);
  assert.equal(S.countryApplied({ filters: { country: "GB", not_applied: [{ filter: "country" }] } }, "GB"), false);
  assert.equal(S.countryApplied({ filters: {} }, "GB"), false);
  assert.equal(S.countryApplied({ market: "FR", filters: { country: "FR" } }, "FR"), true);
  assert.equal(S.countryLine("GB", { applied: true }), "Showing United Kingdom only.");
  assert.match(S.countryLine("GB", { soon: [{ key: "GB", from: "2027-01-08" }] }), /United Kingdom figures start 2027-01-08/);
  assert.match(S.countryLine("FR", {}), /being added/);
  assert.equal(S.countryLine("", {}), "");
  for (const cc of ["GB", "FR"]) assert.doesNotMatch(S.countryLine(cc, {}), /not enough|too few|withheld|not shown/i);
});

test("tips are plain words and never name counts or the panel", () => {
  for (const k of ["usual", "sure", "pts", "gaps", "observed", "inferred", "overnight"]) {
    assert.ok(S.TIPS[k].length > 20, k);
    assert.doesNotMatch(S.TIPS[k], /\bpanel\b|\d+ (apps|brands)|Dublin|click|open rate/i, k);
  }
});

test("not tracked: country words dropped for a second search, tracked similar brands first", () => {
  assert.deepEqual(S.similarQueries("sephora-uk"), ["sephora uk", "sephora"]);
  assert.deepEqual(S.similarQueries("cult-beauty"), ["cult beauty"]);
  assert.deepEqual(S.similarQueries("uk-shop"), ["uk shop", "uk"]);
  assert.deepEqual(S.similarQueries(""), []);
  const miss = { similar: [{ key: "boots", name: "Boots", market: { label: "Shopping & beauty" } }, { key: null, name: "Elemis" }, { key: "lookfantastic", name: "lookfantastic" }] };
  const cohort = { sector: { label: "Shopping & beauty" }, members: [{ key: "haibu", name: "Haibu", channels: ["Email"] }, { key: "boots", name: "Boots", channels: ["Mobile push"] }, { key: "notino", name: "Notino", channels: ["Mobile push"] }] };
  const out = S.pickSimilar([miss, null], cohort, 4);
  assert.deepEqual(out.map((x) => x.key), ["boots", "lookfantastic", "notino", "haibu"]);
  assert.equal(S.pickSimilar([], null).length, 0);
});

test("thin brand: withheld figures with no summary, grid or calendar", () => {
  assert.equal(S.isThinBrand({ withheld: true }, {}), true);
  assert.equal(S.isThinBrand({}, {}), true);
  assert.equal(S.isThinBrand({ withheld: true }, { summary: { text: "x" } }), false);
  assert.equal(S.isThinBrand({ offer: 0.2 }, {}), false);
  assert.equal(S.isThinBrand({ withheld: true }, { withheld: "not_built_yet" }), false);
  assert.equal(S.isThinBrand({ withheld: true }, { offers: { enough: true } }), false);
});

test("week bars get month labels at the first week of each month", () => {
  const rows = ["2026-11-03", "2026-11-10", "2026-12-01", "2026-12-08"].map((label) => ({ label }));
  assert.deepEqual(S.monthMarks(rows), [{ i: 0, text: "Nov" }, { i: 2, text: "Dec" }]);
  assert.deepEqual(S.monthMarks([{ label: "x" }]), []);
});

test("agency client sets: five clients of five brands, safe ids, logo checked", () => {
  let st = S.normalizeClients({});
  assert.deepEqual(st, { active: "", sets: [], agency: { name: "", logo: "" } });
  st = S.addClient(st, "Acme Retail");
  assert.equal(st.sets[0].id, "acme-retail");
  assert.equal(st.active, "acme-retail");
  st = S.addClient(st, "Acme Retail");
  assert.equal(st.sets[1].id, "acme-retail-2");
  for (const b of ["a", "b", "c", "d", "e", "f"]) st = S.addBrandTo(st, "acme-retail", b);
  assert.equal(st.sets[0].brands.length, S.MAX_CLIENT_BRANDS);
  for (let i = 0; i < 8; i++) st = S.addClient(st, `C${i}`);
  assert.equal(st.sets.length, S.MAX_CLIENTS);
  st = S.removeClient(st, st.active);
  assert.ok(st.sets.every((s) => s.id !== "c2"));
  assert.ok(st.sets.some((s) => s.id === st.active));
  assert.equal(S.normalizeClients({ agency: { logo: "javascript:alert(1)" } }).agency.logo, "");
  assert.equal(S.normalizeClients({ agency: { logo: "data:image/png;base64,AAAA" } }).agency.logo, "data:image/png;base64,AAAA");
  assert.equal(S.isAgency({ access: true, plan: "agency" }), true);
  assert.equal(S.isAgency({ access: true, max_clients: 5 }), true);
  assert.equal(S.isAgency({ access: true, plan: "watchlist" }), false);
  assert.equal(S.isAgency({ access: false, plan: "agency" }), false);
  assert.equal(S.isAgency(null), false);
});

test("buy buttons: a Payment Link when set, else the page's own email; reports name five brands", () => {
  const link = "https://buy.stripe.com/test_abc123";
  assert.equal(buyOr("report", "mailto:x", { report: link }), link);
  assert.equal(buyOr("report", "mailto:x", { report: "" }), "mailto:x");
  assert.equal(buyOr("report", "mailto:x", { report: "https://evil.example/pay" }), "mailto:x");
  assert.equal(checkoutAction("agency", { enabled: true, urls: { agency: link } }).kind, "buy");
  assert.equal(checkoutAction("agency", { enabled: true, urls: {} }).kind, "invoice");
  const six = ["A", "B", "C", "D", "E", "F"].map((name) => ({ name }));
  assert.doesNotMatch(decodeURIComponent(reportMailto("x", six)), /\bF\b/);
});

test("pages: country filter on Dashboard, Brands, Industries and Notifications; agency gated", () => {
  for (const p of ["pages/Dashboard.jsx", "pages/Brands.jsx", "pages/Industries.jsx", "pages/Notifications.jsx"]) {
    const s = read(p);
    assert.match(s, /<CountrySelect country=\{country\} \/>/, p);
    assert.match(s, /<CountryNote /, p);
  }
  assert.match(read("pages/Pricing.jsx"), /white-label PDF brief per client/);
  assert.match(read("pages/Clients.jsx"), /tier\.agency/);
  assert.match(read("pages/ClientBrief.jsx"), /tier\.agency/);
  assert.doesNotMatch(read("pages/ClientBrief.jsx"), /NotiFlow<\/span>|alt="NotiFlow/);
  const routes = fs.readFileSync(path.join(DIR, "..", "routes.jsx"), "utf8");
  assert.match(routes, /path: "\/clients", flag: AGENCY_UI/);
  assert.match(routes, /path: "\/clients\/brief", flag: AGENCY_UI/);
  assert.doesNotMatch(fs.readFileSync(path.join(DIR, "..", "components/layout/CommandPalette.jsx"), "utf8"), /^\s*\{ label: "What tone works/m);
  assert.doesNotMatch(read("checkoutStub.js".replace("checkoutStub.js", "pages/Pricing.jsx")), /checkoutStub/);
});

test("Mom-test words: the signed-out app pages explain NotiFlow with Start free; jargon has an (i)", () => {
  const sy = read("syui.jsx");
  assert.match(sy, /NotiFlow shows the push notifications and emails brands send/);
  assert.match(sy, /Start free/);
  assert.match(read("Shell.jsx"), /<SignedOutIntro \/>/);
  assert.match(read("pages/Dashboard.jsx"), /tip="usual"/);
  assert.match(read("pages/Industries.jsx"), /tip="sure"/);
  assert.match(read("pages/Industries.jsx"), /tip="gaps"/);
  assert.doesNotMatch(read("pages/BrandProfile.jsx").replace(/STRONGYES_WEB \? [^:]+: `[^`]*sent too little[^`]*`/g, ""), /: `\$\{name\} sent too little/);
});
