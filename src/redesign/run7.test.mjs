// node --test src/redesign/run7.test.mjs — persona run 7 fixes (REPLY-2026-12-31-persona-run7).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import * as F from "./fetcher.js";
import * as L from "./lib.js";
import * as flags from "../flags.js";

const src = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

function fakeFetch(script) {
  const calls = [];
  const impl = async (url, opts) => {
    calls.push({ url, opts });
    const r = script.shift();
    return {
      status: r.status,
      ok: r.status >= 200 && r.status < 300,
      headers: { get: (k) => (r.headers || {})[k] ?? null },
      json: async () => r.body,
    };
  };
  return { impl, calls };
}

test("RUN7_WEB is on by default with the redesign; tone stays held until TONE_MODEL", () => {
  assert.equal(flags.RUN7_WEB, true);
  assert.equal(flags.TONE_MODEL, false);
  assert.equal(flags.TONE_HELD, true);
  assert.ok(flags.DEFAULT_ON.includes("RUN7_WEB"));
  assert.ok(!flags.DEFAULT_ON.includes("TONE_MODEL"));
});

test("fetcher: identical calls share one request and the answer is cached", async () => {
  F.clearCache();
  const { impl, calls } = fakeFetch([{ status: 200, body: { a: 1 } }]);
  const [x, y] = await Promise.all([F.getJSON("http://api", "/web/x", { fetchImpl: impl }), F.getJSON("http://api", "/web/x", { fetchImpl: impl })]);
  assert.deepEqual(x, { a: 1 });
  assert.equal(x, y);
  assert.equal(calls.length, 1);
  await F.getJSON("http://api", "/web/x", { fetchImpl: impl });
  assert.equal(calls.length, 1, "served from the cache");
});

test("fetcher: the token is sent and signed-in answers are cached apart from signed-out ones", async () => {
  F.clearCache();
  const { impl, calls } = fakeFetch([{ status: 200, body: { tier: "public" } }, { status: 200, body: { tier: "free" } }]);
  assert.equal((await F.getJSON("http://api", "/web/t", { fetchImpl: impl })).tier, "public");
  assert.equal((await F.getJSON("http://api", "/web/t", { fetchImpl: impl, token: "tok" })).tier, "free");
  assert.equal(calls[1].opts.headers.Authorization, "Bearer tok");
  assert.equal(calls[0].opts.headers.Authorization, undefined);
});

test("fetcher: a 429 waits for Retry-After and tries again; still limited -> HttpError 429, never data", async () => {
  F.clearCache();
  const waits = [];
  const wait = async (ms) => waits.push(ms);
  let s = fakeFetch([{ status: 429, headers: { "Retry-After": "2" }, body: { error: "slow down" } }, { status: 200, body: { ok: true } }]);
  assert.deepEqual(await F.getJSON("http://api", "/web/r", { fetchImpl: s.impl, wait }), { ok: true });
  assert.deepEqual(waits, [2000]);
  F.clearCache();
  s = fakeFetch([0, 1, 2].map(() => ({ status: 429, body: { retry_after: 600 } })));
  await assert.rejects(F.getJSON("http://api", "/web/r", { fetchImpl: s.impl, wait }), (e) => e.status === 429 && e.retryAfter === F.MAX_WAIT_S);
  assert.match(F.errorText({ status: 429 }), /busy/);
  assert.doesNotMatch(F.errorText({ status: 429 }), /\blow\b|nothing|building|connection/i);
});

test("fetcher: a 404 with a JSON body is an answer; other errors carry the status", async () => {
  F.clearCache();
  const s = fakeFetch([{ status: 404, body: { found: false } }, { status: 500, body: null }]);
  assert.deepEqual(await F.getJSON("http://api", "/web/c", { fetchImpl: s.impl }), { found: false });
  await assert.rejects(F.getJSON("http://api", "/web/d", { fetchImpl: s.impl }), (e) => e.status === 500);
  assert.equal(F.retryAfterS(null, null), 3);
  assert.equal(F.retryAfterS("0.4", null), 1);
});

test("Trends filters: only countries the build has, and the URL's value is always an option", () => {
  const fl = {
    sectors: [{ key: "retail", label: "Shopping & beauty" }],
    markets: [{ key: "IE", label: "Ireland", available: true }, { key: "FR", label: "France", available: false }],
    windows: [{ key: "week" }, { key: "day" }],
    channels: ["all", "mobile", "web"],
  };
  const o = L.filterOptions(fl, { sector: "news", market: "all", window: "week", channel: "all" });
  assert.deepEqual(o.market.map((m) => m.key), ["all", "IE"]);
  assert.ok(o.sector.some((x) => x.key === "news"), "the URL's industry stays selectable");
  const kept = L.filterOptions(fl, { market: "FR" });
  assert.deepEqual(kept.market.map((m) => m.key), ["all", "IE", "FR"]);
  assert.equal(kept.market[2].label, "France");
  assert.deepEqual(o.window.map((w) => w.label), ["Last week", "Last 14 days"]);
  assert.deepEqual(L.filterOptions(null, {}).channel, [{ key: "all", label: "All channels" }]);
});

test("brand aliases: the coverage answer's key opens the tracked brand, without loops", () => {
  assert.equal(L.canonicalSlug("rte", { found: true, brand: { key: "rte-news", slug: "rte-news" } }), "rte-news");
  assert.equal(L.canonicalSlug("rte-news", { found: true, brand: { key: "rte-news" } }), "");
  assert.equal(L.canonicalSlug("the-journal", { found: true, brand: { slug: "thejournal-ie" } }), "thejournal-ie");
  assert.equal(L.canonicalSlug("x", { found: false }), "");
  assert.equal(L.canonicalSlug("zara", { found: true, brand: { key: "zara-x" } }, { brands: [{ key: "zara" }] }), "", "explore knows the key");
  assert.equal(L.canonicalSlug("a", { found: true, brand: { key: "../evil" } }), "");
});

test("triggers: only those that passed the hand-label check, with validated on", () => {
  const rows = [{ key: "seasonal" }, { key: "urgency" }, { key: "curiosity" }, { key: "reward" }, { key: "social_proof" }, { key: "personalised" }];
  assert.deepEqual(L.validatedTriggers(rows).map((r) => r.key), ["seasonal", "urgency", "reward", "social_proof"]);
  const lab = { urgency: true, curiosity: true, seasonal: ["xmas"], headline_pct: 20 };
  // validated Seasonal needs the API's word that the v4 head read it (PUSH_TRIGGERS_V4=seasonal); v3 seasonal never shows
  assert.equal(L.tagRows(lab, { validated: true }).trigger, "Urgency");
  const v4 = { trigger_models: { seasonal: "trig-v4-seasonal-1" } };
  assert.equal(L.tagRows({ ...lab, ...v4 }, { validated: true }).trigger, "Urgency, Seasonal");
  assert.equal(L.tagRows(lab, { contract: false }).trigger, "Urgency, Curiosity");   // data contract kill switch
  assert.equal(L.tagRows(lab).trigger, "Urgency");                                  // contract on: validated always
  assert.equal(L.tagRows({ curiosity: true, seasonal: ["x"], ...v4 }, { validated: true }).trigger, "Seasonal");
  assert.equal(L.tagRows({ curiosity: true, seasonal: ["x"] }, { validated: true }).trigger, "None");
  assert.equal(L.tagRows({ curiosity: true, personalised: true, ...v4 }, { validated: true }).trigger, "None");
  assert.match(L.triggerNotes([{ key: "seasonal" }, { key: "urgency" }]), /right about 8 in 10/);
  assert.doesNotMatch(L.triggerNotes([{ key: "seasonal" }]), /at least|floor/);
  assert.equal(L.triggerNotes([{ key: "urgency" }]), "");
});

test("KPI tiles: a mean-of-weeks window is used as served; the pooled findings give way beside it", () => {
  const K = { window: { to: "2026-12-30", offer: 0.25, emoji: 0.53, basis: "mean_of_weeks" } };
  assert.equal(L.sameWindowKpis(K, { offer: 0.38, emoji: 0.66 }, "2026-12-30"), K);
  assert.equal(L.sameWindowKpis(K, { offer: 0.38 }, "2026-12-31"), null, "other window");
  assert.equal(L.sameWindowKpis({ window: { to: "2026-12-30", offer: 0.34 } }, { offer: 0.38 }, "2026-12-30"), null, "old pooled tile still guarded");
  const finds = [{ kind: "offers", text: "38%" }, { kind: "wording", text: "66%" }, { kind: "timing", text: "19:00" }, { kind: "tone", text: "t" }];
  assert.deepEqual(L.findingsBeside(finds, K, { toneHeld: true }).map((f) => f.kind), ["timing"]);
  assert.deepEqual(L.findingsBeside(finds, null).map((f) => f.kind), ["offers", "wording", "timing", "tone"]);
});

test("how sure comes from the weekly series, never from a fetch", () => {
  const wk = (n) => Array.from({ length: n }, (_, i) => ({ week: String(i), index: 100 }));
  assert.equal(L.sureFromWeeks(wk(27)), "medium", "27 of 52 is not high (run 7 bug 16)");
  assert.equal(L.sureFromWeeks(wk(40)), "high");
  assert.equal(L.sureFromWeeks(wk(3)), "low");
  assert.equal(L.sureFromWeeks(null), "low");
  const ind = src("./pages/Industries.jsx");
  assert.match(ind, /sureFromWeeks\(weeks\)/);
});

test("shell: phones get a menu with every link, the avatar stays in view, and Sign out exists", () => {
  const s = src("./Shell.jsx");
  assert.match(s, /aria-label="Open menu"/);
  assert.match(s, /function Drawer/);
  assert.match(s, /<NavBody industry=\{industry\} q=\{q\} onNavigate=\{onClose\}/, "the drawer holds the whole sidebar");
  assert.match(s, /min-w-0 flex-1 items-center gap-2 rounded-xl/, "the search box can shrink");
  assert.match(s, /ml-auto flex-none"><Account \/>/, "the avatar never shrinks off-screen");
  assert.match(s, />Sign out</);
  assert.match(s, /logout\(\{ logoutParams/);
  assert.match(s, /Skip to content/);
});

test("old app pages render inside the redesign chrome; palette brand results open /brands", () => {
  const a = src("../components/layout/AppShell.jsx");
  assert.match(a, /inAppChrome\(pathname, isAuthenticated\)/);
  assert.match(a, /"\/explore", "\/watch", "\/check", "\/settings"/);
  const p = src("../components/layout/CommandPalette.jsx");
  assert.match(p, /brandTo\(b\.to/);
  assert.match(p, /`\/brands\/\$\{m\[1\]\}`/);
});

test("tone held: the redesign pages and the old compare / rankings hide tone, /explore/tone opens industries", () => {
  for (const f of ["./pages/Industries.jsx", "./pages/BrandProfile.jsx", "./pages/Dashboard.jsx", "./pages/Brands.jsx"]) assert.match(src(f), /TONE_HELD/, f);
  assert.match(src("../components/explore/BrandSections.jsx"), /TONE_HELD \? null : <CompareToneMix/);
  assert.match(src("../pages/explore/Explore.jsx"), /if \(TONE_HELD\) return <Navigate to="\/industries"/);
  assert.match(src("./Shell.jsx"), /filter\(\(r\) => !\(TONE_HELD && r\.tone\)\)/);
});

test("stale searches: Notifications aborts the older request and ignores late answers; stars report failures", () => {
  const n = src("./pages/Notifications.jsx");
  assert.match(n, /mine === seq\.current/);
  assert.match(n, /ctl\.current\?\.abort\(\)/);
  assert.match(src("../components/watch/StarButton.jsx"), /Couldn\{"\\u2019"\}t save your star/);
  assert.match(src("./ui.jsx"), /\/web\/tools\/tag\/batch/);
});

test("no double punctuation: a dot after ! ? or : is dropped, other dots stay", () => {
  assert.equal(L.tidyJoin("Last chance!. Sale ends tonight"), "Last chance! Sale ends tonight");
  assert.equal(L.tidyJoin("Ready?. Go"), "Ready? Go");
  assert.equal(L.tidyJoin("\u201cWow!\u201d. Read more"), "\u201cWow!\u201d Read more");
  assert.equal(L.tidyJoin("Price 9.99. Ends 3.30!"), "Price 9.99. Ends 3.30!");
  assert.equal(L.tidyJoin("Done!."), "Done!");
  assert.equal(L.tidyJoin(null), "");
});
