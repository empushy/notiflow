// Channel switch + brand hints (channels, 2026-12-20). node --test.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { CHANNELS, CHANNEL_WHY, channelHref, channelMarkets, channelNote, marketFor, readChannel } from "./channels.js";
import { _resetExploreCache, filterSummary, needsAccount, openFilters, readFilters, searchExploreBrands, topExploreBrands, webLocked, writeFilters } from "./explore.js";
import { BANNED_WORDS, fetchEmailBrands } from "./emailDash.js";

const MK = [{ key: "retail", label: "Shopping & beauty" }, { key: "news", label: "News & weather" }, { key: "web", label: "Web push (browser)" }];
const META = { default_window: "8w", windows: { "8w": { markets: MK }, "4w": { markets: MK.slice(0, 2) } } };
const src = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("the switch lists Mobile push, Web push and Email, plus All push", () => {
  assert.deepEqual(CHANNELS.map((c) => c.label), ["All push", "Mobile push", "Web push", "Email"]);
  assert.equal(readChannel("?channel=web"), "web");
  assert.equal(readChannel("?channel=mobile"), "mobile");
  assert.equal(readChannel("?channel=email"), "all");          // email is its own pages, never a push value
  assert.equal(readChannel("", "/explore/email/offers"), "email");
  assert.equal(readChannel("?channel=bogus"), "all");
});

test("markets follow the channel: web push is one market, mobile push every other", () => {
  assert.deepEqual(channelMarkets(MK, "web").map((m) => m.key), ["web"]);
  assert.deepEqual(channelMarkets(MK, "mobile").map((m) => m.key), ["retail", "news"]);
  assert.deepEqual(channelMarkets(MK, "all").map((m) => m.key), ["retail", "news", "web"]);
  assert.equal(marketFor("web", "retail"), "web");
  assert.equal(marketFor("mobile", "web"), "all");
  assert.equal(marketFor("mobile", "retail"), "retail");
});

test("filters read and write the channel in the URL", () => {
  assert.deepEqual(readFilters("?channel=web&sector=retail", META), { channel: "web", market: "web", window: "8w", compare: true, brand: "" });
  assert.equal(readFilters("?channel=mobile&sector=web", META).market, "all");
  assert.equal(readFilters("?channel=web&window=4w", META).channel, "all");   // no web market in that window
  assert.equal(writeFilters({ channel: "web", market: "web", window: "8w", compare: true }, META), "?channel=web");
  assert.equal(writeFilters({ channel: "mobile", market: "retail", window: "4w", compare: true }, META), "?channel=mobile&sector=retail&window=4w");
  assert.equal(writeFilters({ channel: "all", market: "all", window: "8w", compare: true }, META), "");
  assert.match(filterSummary("when", { channel: "web", market: "web", window: "8w", compare: true }, META), /^Showing: Web push · last 8 weeks/);
});

test("signed-out gating: all, mobile and (web push as a channel, 2026-12-31) web push are open", () => {
  const base = { market: "all", window: "8w", compare: true, brand: "" };
  assert.equal(needsAccount({ ...base, channel: "all" }, META), false);
  assert.equal(needsAccount({ ...base, channel: "mobile" }, META), false);
  assert.equal(needsAccount({ ...base, channel: "web", market: "web" }, META), false);
  assert.equal(openFilters({ ...base, channel: "web", market: "web" }, META).channel, "web");
  // a look-back or a brand still needs an account on web push
  assert.equal(needsAccount({ ...base, channel: "web", market: "web", window: "4w" }, META), true);
  // kill switch (VITE_FEATURE_WEBPUSH_CHANNEL=0): web push needs an account, as before
  assert.equal(webLocked({ channel: "web" }, false), true);
  assert.equal(webLocked({ channel: "web" }, true), false);
  assert.equal(webLocked({ channel: "mobile" }, false), false);
});

test("the switch keeps the filters that still apply", () => {
  assert.equal(channelHref("web", "?sector=retail&window=4w", "/explore/when"), "/explore/when?channel=web&window=4w");
  assert.equal(channelHref("mobile", "?sector=retail", "/explore/tone"), "/explore/tone?channel=mobile&sector=retail");
  assert.equal(channelHref("all", "?channel=web", "/explore"), "/explore");
  assert.equal(channelHref("email", "?sector=retail&window=4w", "/explore/rankings"), "/explore/email?window=4w");
  assert.equal(channelHref("mobile", "?market=FR&sector=retail", "/explore/email"), "/explore?channel=mobile&sector=retail");
  assert.equal(channelHref("all", "?market=FR"), "/explore");                  // an email country is not a push market
});

test("a view wider than the channel says why in one line", () => {
  assert.equal(channelNote({ not_applied: [] }), "");
  assert.equal(channelNote({ not_applied: [{ filter: "market", reason: "x" }] }), "");
  assert.equal(channelNote({ not_applied: [{ filter: "channel", reason: "these include web push" }] }), "These include web push.");
  for (const why of Object.values(CHANNEL_WHY)) assert.ok(why.length < 90 && /\.$/.test(why));
});

function fakeFetch(body, seen) {
  return async (url, init) => {
    seen.push({ url, auth: init?.headers?.Authorization || "" });
    return { ok: true, status: 200, json: async () => body, blob: async () => null };
  };
}

test("top 8 hints: signed in only, top=1 with the channel and market, never more than 8, no counts", async () => {
  _resetExploreCache();
  const seen = [];
  const brands = Array.from({ length: 8 }, (_, i) => ({ key: `b${i}`, name: `B${i}`, market: "retail", icon: null }));
  assert.deepEqual(await topExploreBrands("https://api", META, { channel: "mobile", market: "retail" }, {}), []);
  const got = await topExploreBrands("https://api", META, { channel: "mobile", market: "retail" }, { token: "t", fetchImpl: fakeFetch({ brands }, seen) });
  assert.equal(got.length, 8);
  assert.match(seen[0].url, /\/web\/explore\/brands\?top=1&channel=mobile&market=retail$/);
  assert.equal(seen[0].auth, "Bearer t");
  for (const b of got) assert.deepEqual(Object.keys(b).sort(), ["icon", "market", "marketKey", "name", "slug"]);
  await searchExploreBrands("https://api", META, "s", { channel: "web", token: "t", fetchImpl: fakeFetch({ brands: [] }, seen) });
  assert.match(seen[1].url, /brands\?q=s&channel=web$/);
});

test("email hints: signed in only, shared filters, at most 8 names", async () => {
  const seen = [];
  assert.deepEqual(await fetchEmailBrands("https://api", { market: "FR" }, {}), []);
  const many = Array.from({ length: 12 }, (_, i) => ({ key: `k${i}`, name: `N${i}` }));
  const got = await fetchEmailBrands("https://api", { market: "FR", sector: "retail", segment: "consumer_commercial", window: "4w", brand: "x" },
    { q: "n", token: "t", fetchImpl: fakeFetch({ brands: many }, seen) });
  assert.equal(got.length, 8);
  assert.match(seen[0].url, /\/web\/email\/brands\?sector=retail&market=FR&segment=consumer_commercial&q=n$/);
});

test("new and changed sources: no counts, no browse-all, no capture words, email no longer a market value", () => {
  const files = ["../components/explore/ChannelSwitch.jsx", "../components/explore/FilterBar.jsx", "../components/ui/BrandCombobox.jsx",
    "./channels.js", "../pages/explore/ExploreEmail.jsx"];
  for (const f of files) {
    const s = src(f).replace(/^\s*\/\/.*$/gm, "");                        // code and copy, not the comments
    assert.doesNotMatch(s, /brands tracked|\bN brands\b|browse all|see all brands|show all brands/i, f);
    assert.doesNotMatch(s, /\bDublin\b/, f);
  }
  // capture words in what the visitor reads (FilterBar's `panel` variable is code, so only the new files' whole text)
  for (const f of ["../components/explore/ChannelSwitch.jsx", "./channels.js"])
    for (const w of BANNED_WORDS) assert.doesNotMatch(src(f).replace(/^\s*\/\/.*$/gm, ""), w, `${f} ${w}`);
  const bar = src("../components/explore/FilterBar.jsx");
  assert.doesNotMatch(bar, /Email newsletters/);
  assert.match(bar, /suggest=\{topBrands/);
  assert.match(src("../pages/explore/Explore.jsx"), /<ChannelSwitch current=/);
  assert.match(src("../pages/explore/ExploreEmail.jsx"), /<ChannelSwitch current="email"/);
});
