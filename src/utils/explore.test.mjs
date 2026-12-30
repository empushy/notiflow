import { test } from "node:test";
import assert from "node:assert/strict";
import { deltaPts, fetchExplore, hh, marketLabel, pct, readFilters, sparkSegments, writeFilters } from "./explore.js";

const META = {
  default_window: "8w",
  windows: {
    "8w": { markets: [{ key: "retail", label: "Shopping & beauty" }, { key: "games", label: "Games" }] },
    "2w": { markets: [{ key: "retail", label: "Shopping & beauty" }] },
  },
};

test("filters round-trip through the URL and fall back to safe defaults", () => {
  assert.deepEqual(readFilters("", META), { channel: "all", market: "all", window: "8w", compare: true, brand: "" });
  assert.deepEqual(readFilters("?market=games&window=8w&compare=off", META), { channel: "all", market: "games", window: "8w", compare: false, brand: "" });
  assert.equal(readFilters("?brand=Sports-Direct", META).brand, "sports-direct");
  assert.equal(readFilters("?brand=%3Cscript%3E", META).brand, "");
  assert.equal(writeFilters({ market: "all", window: "8w", compare: true, brand: "temu" }, META), "?brand=temu");
  // a market that does not pass in that window, or an unknown window, falls back
  assert.equal(readFilters("?market=games&window=2w", META).market, "all");
  assert.equal(readFilters("?window=52w", META).window, "8w");
  assert.equal(writeFilters({ market: "all", window: "8w", compare: true }, META), "");
  assert.equal(writeFilters({ market: "retail", window: "2w", compare: false }, META), "?sector=retail&window=2w&compare=off");
  assert.equal(readFilters("?sector=games&window=8w", META).market, "games");          // the shared push + email name
  assert.equal(marketLabel(META, "8w", "games"), "Games");
  assert.equal(marketLabel(META, "8w", "all"), "All markets");
});

test("formatters: shares, hours and point deltas", () => {
  assert.equal(pct(0.4057), "41%");
  assert.equal(pct(null), "–");
  assert.equal(hh(7), "07:00");
  assert.equal(deltaPts(0.41, 0.36), "+5 pts");
  assert.equal(deltaPts(0.36, 0.41), "−5 pts");
  assert.equal(deltaPts(0.4, 0.4), "same");
  assert.equal(deltaPts(0.4, null), null);
});

test("sparkline: withheld weeks are gaps, not zeros", () => {
  const s = sparkSegments([{ withheld: "gap_in_data" }, { index: 90 }, { index: 110 }, { withheld: "too_few_apps" }, { index: 100 }]);
  assert.equal(s.segments.length, 2);
  assert.ok(s.segments[0].startsWith("M"));
  assert.ok(s.last && Number.isFinite(s.last.y));
  assert.deepEqual(sparkSegments([{ withheld: "gap_in_data" }]).segments, []);
});

test("fetchExplore sends the token only when given and throws on errors", async () => {
  const seen = [];
  const ok = async (u, init) => (seen.push([u, init]), { ok: true, json: async () => ({ fine: 1 }) });
  await fetchExplore("https://api", "when", { market: "retail", window: "8w", empty: "" }, { fetchImpl: ok });
  assert.equal(seen[0][0], "https://api/web/explore/when?market=retail&window=8w");
  assert.equal(seen[0][1], undefined);
  await fetchExplore("https://api", "tone", {}, { fetchImpl: ok, token: "t" });
  assert.equal(seen[1][1].headers.Authorization, "Bearer t");
  await assert.rejects(fetchExplore("https://api", "meta", {}, { fetchImpl: async () => ({ ok: false, status: 503 }) }));
});

test("cleanJoin drops the full stop the title/body join added", async () => {
  const { cleanJoin } = await import("./explore.js");
  assert.equal(cleanJoin("What a game!. Highlights inside"), "What a game! Highlights inside");
  assert.equal(cleanJoin("Ready?. Go"), "Ready? Go");
  assert.equal(cleanJoin("Sale ends today.. Shop now"), "Sale ends today. Shop now");
  assert.equal(cleanJoin("Miss us? \u{1F614}. Come back"), "Miss us? \u{1F614} Come back");
  assert.equal(cleanJoin("Done. Next"), "Done. Next");
  assert.equal(cleanJoin("Wait... there is more"), "Wait... there is more");
  assert.equal(cleanJoin("Ends 12.30. Shop"), "Ends 12.30. Shop");
  assert.equal(cleanJoin(null), "");
});

test("ranking values and the brand picker list", async () => {
  const { rankValue, toPicker } = await import("./explore.js");
  assert.equal(rankValue("share", { value: 0.523 }), "52%");
  assert.equal(rankValue("pct_off", { value: 70 }), "70% off");
  assert.equal(rankValue("per_day", { value: 2 }), "2.0 a day");
  assert.equal(rankValue("date", { value: "2026-10-18", by: true }), "by 18 Oct");
  const picker = toPicker([{ key: "temu", name: "Temu", market: "retail", icon: null }], META);
  assert.deepEqual(picker[0], { name: "Temu", slug: "temu", market: "Shopping & beauty", icon: null, marketKey: "retail" });
});
