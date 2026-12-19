// feat/dashboard-wow (2026-12-19) guards: outward copy in the new visuals and navigation, and the search count fix.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const FILES = [
  "./components/viz/BrandFingerprint.jsx",
  "./components/viz/MarketMap.jsx",
  "./components/viz/ToneMix.jsx",
  "./components/watch/Intents.jsx",
  "./components/layout/CommandPalette.jsx",
  "./utils/vizInsights.js",
];
// words users must never see, plus click/open rates and withheld-data notes
const BANNED = /\b(phones?|devices?|emulators?|panel|monitored|collectors?|observed|collection|dublin|click[- ]?rates?|open[- ]?rates?|not shown|too few|one app|withheld)\b/i;

// strings and JSX text only (comments may explain the rules)
function visibleText(src) {
  const noComments = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
  const strings = [...noComments.matchAll(/"([^"\n]*)"|`([^`]*)`|>([^<>{}\n]+)</g)].map((m) => m[1] || m[2] || m[3] || "");
  return strings.join("\n");
}

test("new visuals and navigation carry no banned outward words", () => {
  for (const f of FILES) {
    const hit = visibleText(read(f)).match(BANNED);
    assert.equal(hit, null, `${f}: ${hit && hit[0]}`);
  }
});

test("no per-brand or per-app marks in the market map, never a count", () => {
  const src = read("./components/viz/MarketMap.jsx");
  assert.match(src, /One dot per MARKET/);
  assert.doesNotMatch(visibleText(src), /\d+\s+(apps|brands|pushes)\b/);
});

test("search shows no count of pushes", () => {
  const src = read("./pages/Search.jsx");
  assert.doesNotMatch(src, /Found\{" "\}/);
  assert.doesNotMatch(src, /\{filteredNotifications\.length\}\s*<\/span>\{" "\}\s*push/);
});

test("command palette brand search is the capped typeahead, never a list", () => {
  const src = read("./components/layout/CommandPalette.jsx");
  assert.match(src, /searchExploreBrands/);
  assert.match(src, /slice\(0, 6\)/);
});
