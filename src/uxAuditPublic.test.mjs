// Guards for the public UX audit fixes (2026-12-18, live site signed out at 360/768/1280/1920 px).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { RETRY_OFFLINE, RETRY_REBUILD, retryText } from "./utils/explore.js";
import { gateCopy } from "./utils/next.js";
import { eyebrow } from "./components/ui/tokens.js";

const src = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("retry line: a network failure is not called a rebuild", () => {
  assert.equal(retryText(new TypeError("Failed to fetch")), RETRY_OFFLINE);
  assert.equal(retryText(undefined), RETRY_OFFLINE);
  assert.equal(retryText({ status: 503 }), RETRY_REBUILD);
  assert.equal(retryText(new Error("explore overview 500")), RETRY_REBUILD);
  for (const f of ["./components/explore/Sections.jsx", "./pages/explore/Explore.jsx"])
    assert.ok(!src(f).includes(">The figures are being rebuilt"), `${f} still hard-codes the rebuild line`);
});

test("main nav marks the current section for screen readers on /tools/* too", () => {
  // NavLink drops aria-current unless the URL is under `to`: /tools/grade lit Check visually but not for readers.
  const header = src("./partials/Header.jsx");
  const navBlock = header.slice(header.indexOf('aria-label="Main"'), header.indexOf("</nav>"));
  assert.ok(!navBlock.includes("<NavLink"), "main nav must use Link with its own aria-current");
  assert.match(navBlock, /aria-current=\{current\?\.to === s\.to \? "page" : undefined\}/);
  const tabbar = src("./components/layout/TabBar.jsx");
  assert.ok(!tabbar.includes("<NavLink"), "tab bar must use Link with its own aria-current");
  assert.match(tabbar, /aria-current=\{active \? "page" : undefined\}/);
});

test("Explore tabs: current tab scrolled into view and locked tab marked current", () => {
  const explore = src("./pages/explore/Explore.jsx");
  assert.match(explore, /querySelector\('\[aria-current="page"\]'\)/);
  assert.match(explore, /aria-label=\{`\$\{t\.label\} \(free account\)`\} aria-current=\{pathname === t\.to \? "page" : undefined\}/);
});

// WCAG relative luminance from the tailwind config hex values.
const hexLum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => {
  const [x, y] = [hexLum(a), hexLum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

test("eyebrow pills pass WCAG AA at 13 px", () => {
  const cfg = src("../tailwind.config.js");
  const pink = Object.fromEntries([...cfg.slice(cfg.indexOf("pink: {")).matchAll(/(\d{2,3}): '(#[0-9A-Fa-f]{6})'/g)].slice(0, 10).map((m) => [m[1], m[2]]));
  const fg = eyebrow.match(/text-pink-(\d+)/)[1];
  const bg = eyebrow.match(/bg-pink-(\d+)/)[1];
  assert.ok(ratio(pink[fg], pink[bg]) >= 4.5, `eyebrow pink-${fg} on pink-${bg} is ${ratio(pink[fg], pink[bg]).toFixed(2)}:1`);
  for (const f of ["./components/tools/ToolParts.jsx", "./pages/Methodology.jsx"])
    assert.ok(!src(f).includes("tracking-wider text-pink-700 bg-pink-100"), `${f} has the 4.2:1 pill`);
});

test("Explore > Email filters are 16 px on phones (no iOS focus zoom)", () => {
  const line = src("./pages/explore/ExploreEmail.jsx").split("\n").find((l) => l.startsWith("const select ="));
  assert.match(line, /\btext-base sm:text-sm\b/);
  assert.match(line, /min-h-\[44px\]/);
});

test("no retired product names on public pages", () => {
  const notFound = src("./pages/utility/PageNotFound.jsx");
  assert.ok(!/>\s*Market tracker\s*</.test(notFound));
  const method = src("./pages/Methodology.jsx");
  assert.ok(!method.includes("Start the market tracker"));
  assert.ok(!method.includes('href="/tools"'), "link /check, not the /tools redirect");
  assert.ok(!src("./pages/Newsletter.jsx").includes("archive"), "no word 'archive' outward");
  assert.ok(!gateCopy("").body.includes("brand insights"));
  assert.equal(gateCopy("/watch/brands").title, "Sign in to see every brand");
  assert.equal(gateCopy("/watch/acme").title, "Sign in to open this brand");
});
