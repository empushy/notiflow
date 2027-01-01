// Web push as a channel (WEBPUSH_CHANNEL): pure helpers and source checks.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import * as W from "./webpush.js";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const read = (p) => fs.readFileSync(path.join(DIR, p), "utf8");
const INDUSTRIES = [{ key: "news", label: "News & weather" }, { key: "retail", label: "Shopping & beauty" }];

test("three outward channels, web push never in app push", () => {
  assert.deepEqual(W.CHANNELS.map((c) => c.label), ["App push", "Web push", "Email"]);
  assert.equal(W.channelOf("web"), "web");
  assert.equal(W.channelOf("desktop"), "mobile");
  assert.equal(W.channelOf(null), "mobile");
});

test("industry column: never 'Web push' as an industry", () => {
  assert.equal(W.industryText({ channel: "web", market: "news" }, INDUSTRIES), "News & weather");
  assert.equal(W.industryText({ channel: "web", market: null, industry_label: "Industry: being assigned" }, INDUSTRIES), "Industry: being assigned");
  assert.equal(W.industryText({ channel: "web", market: null }, INDUSTRIES), "Industry: being assigned");
  assert.equal(W.industryText({ market: "web" }, INDUSTRIES), "Industry: being assigned"); // an old API answer
  assert.equal(W.industryText({ channel: "mobile", market: null }, INDUSTRIES, { market: { key: "web", label: "Web push" } }), "");
  assert.equal(W.industryText({ channel: "mobile", market: "retail" }, INDUSTRIES), "Shopping & beauty");
});

test("brand channels from the typeahead and coverage", () => {
  const hit = { channels: [{ channel: "email" }, { channel: "web_push" }] };
  assert.deepEqual(W.brandChannels({ channel: "mobile" }, hit), ["mobile", "web", "email"]);
  assert.ok(W.inChannel({ channel: "web" }, "web"));
  assert.ok(!W.inChannel({ channel: "web" }, "mobile"));
  assert.ok(W.inChannel({ channel: "web" }, "all"));
});

test("channel split: live figures or 'Web push: being added'", () => {
  const live = W.splitRows({ channels: [
    { channel: "mobile", state: "live", figures: { offer: 0.3, emoji: 0.5, question: 0.1, overnight: 0.07 } },
    { channel: "web", state: "being_added", line: "Web push: being added" }] });
  assert.equal(live.mobile.live, true);
  assert.equal(live.web.live, false);
  assert.equal(live.web.line, "Web push: being added");
  assert.deepEqual(live.rows.map((r) => r.key), ["offer", "emoji", "question", "overnight"]);
  assert.equal(live.rows[0].mobile, 0.3);
  assert.equal(live.rows[0].web, null);
  assert.equal(W.splitRows(null).web.line, W.BEING_ADDED);
});

test("latest lists merge newest first, capped per channel", () => {
  const app = [{ id: "a", posted: "2026-12-30T10:00:00Z" }, { id: "b", posted: "2026-12-30T08:00:00Z" }];
  const web = [{ id: "w", channel: "web", sent_at: "2026-12-30T09:00:00Z" }];
  assert.deepEqual(W.mergeLatest(app, web).map((n) => n.id), ["a", "w", "b"]);
  assert.equal(W.mergeLatest(app, web)[0].channel, "mobile");
  assert.equal(W.mergeLatest(app, web, 1).length, 2);
  assert.equal(W.siteOf({ site: "https://www.TMZ.com/x" }), "tmz.com");
});

test("pages use the channel, never a 'web' industry, and show no counts", () => {
  const files = ["WebPush.jsx", "webpush.js", "pages/Notifications.jsx", "pages/Brands.jsx", "pages/Dashboard.jsx", "pages/Industries.jsx", "pages/Trends.jsx", "pages/WebHome.jsx", "ui.jsx"];
  for (const f of files) {
    const s = read(f);
    assert.ok(!/industry=web\b|sector=web\b|"Web push \(browser\)"/.test(s), f);
    assert.ok(!/\b(desktop push|desktop web push)\b/i.test(s), `${f}: no desktop split`);
    assert.ok(!/\bsites? tracked\b|\bnumber of sites\b/i.test(s), `${f}: no panel size`);
  }
  assert.match(read("ui.jsx"), /Web push \{"\\u00b7"\} browser/);
  assert.match(read("ui.jsx"), /App push \{"\\u00b7"\} lock screen/);
  assert.match(read("pages/Notifications.jsx"), /\/web\/webpush\/latest/);
  assert.match(read("pages/Dashboard.jsx"), /ChannelPicker/);
  assert.match(read("pages/Industries.jsx"), /ChannelSplit/);
});

test("the flag is pinned for the build and defaults on", () => {
  const vite = fs.readFileSync(path.join(DIR, "../../vite.config.js"), "utf8");
  assert.match(vite, /'VITE_FEATURE_WEBPUSH_CHANNEL'/);
  const flags = fs.readFileSync(path.join(DIR, "../flags.js"), "utf8");
  assert.match(flags, /export const WEBPUSH_CHANNEL = STRONGYES_WEB && onByDefault\(\(\) => import\.meta\.env\.VITE_FEATURE_WEBPUSH_CHANNEL\)/);
});
