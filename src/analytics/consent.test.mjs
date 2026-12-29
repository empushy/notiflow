// node --test src/analytics/consent.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  CONSENT_KEY, CONSENT_VERSION, GA_ID, applyConsent, initConsent, readConsent, writeConsent,
} from "./consent.js";
import { consentHtml } from "../../scripts/consent_html.mjs";
import { COOKIE_CONSENT, FLAGS, DEFAULT_ON } from "../flags.js";

function memStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), _m: m };
}

// Minimal window/document: records every script the code tries to add.
function fakePage(storage = memStorage()) {
  const scripts = [];
  const doc = {
    title: "T",
    cookie: "",
    createElement: (tag) => ({ tag }),
    head: { appendChild: (el) => scripts.push(el) },
  };
  const win = { localStorage: storage, location: { hostname: "notiflow.empushy.com", href: "https://x/", pathname: "/", search: "", hash: "" } };
  return { win, doc, scripts };
}

test("default is no choice (ask), and nothing counts as granted", () => {
  assert.equal(readConsent(memStorage()), null);
  assert.equal(readConsent(memStorage({ [CONSENT_KEY]: "granted" })), null, "bare legacy string is not a valid choice");
  assert.equal(readConsent(memStorage({ [CONSENT_KEY]: "{bad json" })), null);
  assert.equal(readConsent(memStorage({ [CONSENT_KEY]: JSON.stringify({ v: CONSENT_VERSION, choice: "yes" }) })), null);
  assert.equal(readConsent(null), null);
});

test("accept and reject persist", () => {
  const s = memStorage();
  writeConsent(s, "granted");
  assert.equal(readConsent(s), "granted");
  writeConsent(s, "denied");
  assert.equal(readConsent(s), "denied");
  assert.throws(() => writeConsent(s, "maybe"));
  const stored = JSON.parse(s.getItem(CONSENT_KEY));
  assert.equal(stored.v, CONSENT_VERSION);
});

test("a version bump asks again", () => {
  const s = memStorage({ [CONSENT_KEY]: JSON.stringify({ v: CONSENT_VERSION - 1, choice: "granted" }) });
  assert.equal(readConsent(s), null);
  const { win, doc, scripts } = fakePage(s);
  assert.equal(initConsent(true, win, doc), "ask");
  assert.equal(scripts.length, 0);
});

test("flag on: no analytics loader runs before consent", () => {
  for (const s of [memStorage(), memStorage({ [CONSENT_KEY]: JSON.stringify({ v: CONSENT_VERSION, choice: "denied" }) })]) {
    const { win, doc, scripts } = fakePage(s);
    initConsent(true, win, doc);
    assert.equal(scripts.length, 0);
    assert.equal(win.gtag, undefined);
    assert.equal(win.dataLayer, undefined);
  }
});

test("flag on: Accept loads GA4 once and sends the current page view; Reject after Accept turns it off", () => {
  const { win, doc, scripts } = fakePage();
  initConsent(true, win, doc);
  applyConsent("granted", win, doc);
  assert.equal(scripts.length, 1);
  assert.match(scripts[0].src, new RegExp(`googletagmanager\\.com/gtag/js\\?id=${GA_ID}$`));
  const calls = win.dataLayer.map((a) => [...a]);
  assert.deepEqual(calls[0].slice(0, 2), ["consent", "default"]);
  assert.ok(calls.some((c) => c[0] === "event" && c[1] === "page_view"));
  applyConsent("granted", win, doc);
  assert.equal(scripts.length, 1, "not loaded twice");

  doc.cookie = "_ga=1; _ga_ABC=2; other=3";
  const set = [];
  Object.defineProperty(doc, "cookie", { get: () => "_ga=1; _ga_ABC=2; other=3", set: (v) => set.push(v) });
  applyConsent("denied", win, doc);
  assert.equal(win[`ga-disable-${GA_ID}`], true);
  assert.equal(readConsent(win.localStorage), "denied");
  assert.ok(set.some((c) => c.startsWith("_ga=;") && c.includes("domain=.empushy.com")));
  assert.ok(set.some((c) => c.startsWith("_ga_ABC=;")));
  assert.ok(!set.some((c) => c.startsWith("other=")));
});

test("stored grant loads GA4 at start", () => {
  const s = memStorage();
  writeConsent(s, "granted");
  const { win, doc, scripts } = fakePage(s);
  assert.equal(initConsent(true, win, doc), "granted");
  assert.equal(scripts.length, 1);
});

test("flag off: initConsent does nothing (index.html keeps loading GA4 as before)", () => {
  const { win, doc, scripts } = fakePage();
  assert.equal(initConsent(false, win, doc), "off");
  assert.equal(scripts.length, 0);
  assert.equal(COOKIE_CONSENT, false, "default OFF");
  assert.equal(FLAGS.COOKIE_CONSENT, false);
  assert.ok(!DEFAULT_ON.includes("COOKIE_CONSENT"));
});

test("index.html: unchanged with the flag off, no tag at all with it on", () => {
  const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  assert.match(html, /googletagmanager\.com\/gtag\/js\?id=G-T1QWX2CGDL/);
  for (const v of [undefined, "", "0", "true"]) assert.equal(consentHtml(html, v), html, String(v));
  const on = consentHtml(html, "1");
  assert.doesNotMatch(on, /googletagmanager|gtag|dataLayer|fbq|facebook/);
  assert.match(on, /<script type="module" src="\/src\/main\.jsx"><\/script>/);
  assert.match(on, /localStorage\.theme === 'dark'/, "other inline scripts stay");
  assert.throws(() => consentHtml("<html><head></head></html>", "1"), /not found/);
});

test("the banner has equal Accept/Reject, links the privacy notice, and the footer can reopen it", () => {
  const banner = readFileSync(new URL("./CookieConsent.jsx", import.meta.url), "utf8");
  assert.match(banner, /className=\{choiceBtn\} onClick=\{\(\) => choose\("denied"\)\}>\s*Reject/);
  assert.match(banner, /className=\{choiceBtn\} onClick=\{\(\) => choose\("granted"\)\}>\s*Accept/);
  assert.match(banner, /href=\{PRIVACY_PATH\}/);
  const footer = readFileSync(new URL("../partials/Footer.jsx", import.meta.url), "utf8");
  assert.match(footer, /COOKIE_CONSENT \? \([\s\S]*openCookieSettings\(window\)[\s\S]*Cookie settings/);
  const app = readFileSync(new URL("../App.jsx", import.meta.url), "utf8");
  assert.match(app, /\{COOKIE_CONSENT \? <CookieConsent \/> : null\}/);
});
