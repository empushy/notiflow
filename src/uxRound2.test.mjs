// Guards for UX round 2 (2026-12-19, Kieran: "I approve open items. Let's also do the fixes now").
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { rankPlace, shownRankRows } from "./utils/explore.js";

test("rankings: ties share a rank, tied brands read A-Z, no tie-break", () => {
  const table = { rows: [{ key: "omega", value: 1, rank: 1, tied: true }, { key: "alpha", value: 1, rank: 1, tied: true },
    { key: "gamma", value: 1, rank: 1, tied: true }, { key: "beta", value: 0.5, rank: 4 }] };
  const names = { alpha: "Alpha", gamma: "gamma", omega: "Omega", beta: "Beta" };
  const rows = shownRankRows(table, "paid", (k) => names[k]);
  assert.deepEqual(rows.map((r) => r.key), ["alpha", "gamma", "omega", "beta"]);
  assert.deepEqual(rankPlace(rows[0], rows), { text: "=1", label: "joint 1st" });
  assert.deepEqual(rankPlace(rows[3], rows), { text: "4", label: "4th" });
  // free sees 3 rows; a tie that runs past them still reads "=1"
  const free = shownRankRows(table, "free", (k) => names[k]);
  assert.equal(free.length, 3);
  assert.equal(rankPlace(free[2], free).text, "=1");
  // a tie with a row not shown (API flag) is still marked
  assert.equal(rankPlace({ key: "x", rank: 3, tied: true }, [{ key: "x", rank: 3, tied: true }]).text, "=3");
  // older API answers without ranks still number 1..n
  assert.deepEqual(shownRankRows({ rows: [{ key: "a" }, { key: "b" }] }, "free").map((r) => r.rank), [1, 2]);
  assert.equal(rankPlace({ rank: 12 }, []).label, "12th");
  assert.equal(rankPlace({ rank: 22 }, []).label, "22nd");
});

const src = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("landing: one message plus one supporting section; the detail moved, not deleted", () => {
  const landing = src("./pages/Dashboard.jsx");
  const body = landing.slice(landing.indexOf("<PublicShell"), landing.indexOf("</PublicShell>"));
  assert.equal((body.match(/<[A-Z]\w+/g) || []).filter((t) => t !== "<PublicShell").length, 2, "landing renders Hero + LatestPushes only");
  assert.ok(body.includes("<Hero />") && body.includes("<LatestPushes"));
  assert.match(src("./pages/About.jsx"), /<HowTo \/>/);
  assert.match(src("./pages/Newsletter.jsx"), /<FromTheData /);
  assert.match(src("./components/ui/LandingDetail.jsx"), /Four ways in/);
});

test("Explore > Email signed out: one sign-up chip and one line, no padlock per filter chip", () => {
  const page = src("./pages/explore/ExploreEmail.jsx");
  // Audit 2026-12-29 (B): gated views show a small lock before the click (in the one line and on a locked card's
  // "Free with an account"), but the filter chips stay one sign-up chip with no padlocks.
  const filters = page.slice(page.indexOf("function Filters("), page.indexOf("function Message("));
  assert.ok(!filters.includes("LockIcon"), "no padlocks on the filter chips");
  assert.match(page, /aria-label=\{`\$\{v\.title\}, \$\{v\.need === "paid" \? "part of Watchlist" : "free account needed"\}`\}/);
  assert.match(page, /export const MORE_WITH_ACCOUNT = "More markets and look-backs with a free account";/);
  assert.match(page, /With a free account: \{links\(more\)\}/);
});

test("sign-in wording: Sign in, Sign up free, Sign out everywhere (never Log in / Log out)", async () => {
  const { readdirSync, statSync } = await import("node:fs");
  const { join } = await import("node:path");
  const root = new URL("./", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
  const files = [];
  const walk = (d) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(jsx|js)$/.test(f) && !/\.test\./.test(f)) files.push(p);
    }
  };
  walk(root);
  // visible copy only: JSX text or a string literal starting with the words (comments and identifiers are fine)
  const bad = files.filter((f) => /(?:>\s*|["'`])(?:Log (?:in|out)|Log in again)\b/.test(readFileSync(f, "utf8")));
  assert.deepEqual(bad, []);
  assert.match(src("./pages/Auth.jsx"), /New here\? Sign up free/);
  assert.match(src("./components/explore/SignUpGate.jsx"), />Sign up free<\/button>[\s\S]*>Sign in<\/button>/);
});

test("/terms and /privacy resolve to published pages, and the footer links them", async () => {
  const routes = src("./routes.jsx");
  assert.match(routes, /path: "\/terms", Page: page\(\(\) => import\("\.\/pages\/Legal"\), "Terms"\)/);
  assert.match(routes, /path: "\/privacy", Page: page\(\(\) => import\("\.\/pages\/Legal"\), "Privacy"\)/);
  const c = await import("./constants.js");
  assert.equal(c.PRIVACY_POLICY_URL, "https://www.empushy.com/privacy-policy");
  const footer = src("./partials/Footer.jsx");
  assert.match(footer, /\{ label: "Terms", href: TERMS_PATH \}/);
  assert.match(footer, /\{ label: "Privacy", href: PRIVACY_PATH \}/);
  const legal = src("./pages/Legal.jsx");
  assert.match(legal, /to: "\/terms\/watchlist"/);
  assert.ok(!/DRAFT/.test(legal), "the linked texts are published, so no draft page");
});

test("Watch: one 3-step card and one name per market", async () => {
  const { marketList, watchMarketName } = await import("./utils/watchlist.js");
  assert.equal(watchMarketName("Retail"), "Shopping & beauty");
  assert.equal(watchMarketName("news"), "News & weather");
  assert.equal(watchMarketName("Shopping & beauty"), "Shopping & beauty");
  assert.equal(marketList(["Shopping & beauty", "streaming", "Games"]), "Shopping & beauty, Entertainment & video or Games");
  assert.equal(marketList([]), "");
  const watch = src("./pages/watch/Watch.jsx");
  assert.ok(!/shopping, streaming, comics or news/.test(watch), "the old step text named markets the select does not use");
  assert.match(watch, /<StarredRows pages=\{pages\} suffix=\{suffix\} empty=\{null\} \/>/);
  assert.match(watch, /tap the star on its page/);
});

test("tap targets: standalone links and controls are 44 px on phones", async () => {
  const { btn, tap } = await import("./components/ui/tokens.js");
  assert.match(btn.cta, /min-h-\[44px\]/);
  assert.match(btn.cta, /max-sm:text-base/);
  assert.match(btn.nav, /min-h-\[44px\]/);
  assert.match(tap, /min-h-\[44px\]/);
  assert.match(src("./components/ui/PageHead.jsx"), /const cls = "inline-flex min-h-\[44px\]/);
  assert.match(src("./components/ui/BrandLockup.jsx"), /min-h-\[44px\]/);
  assert.ok(!/min-h-\[40px\] shrink-0/.test(src("./components/explore/FilterBar.jsx").replace(/min-h-\[44px\] sm:min-h-\[40px\]/g, "")));
  for (const f of ["./pages/Pricing.jsx", "./components/tools/ToolParts.jsx", "./pages/check/Check.jsx"])
    for (const m of src(f).matchAll(/<summary className="([^"]*)"/g)) assert.match(m[1], /min-h-\[44px\]/, f);
});
