// Explore market switch (2026-12-15, Kieran signed in: "This couldn't be loaded" on every market but All): the
// Overview and When calls went out without the token, so the API's filter gate (decision 36) answered 401 and the
// page drew it as an error. Tokens go on every Explore data call now, and a gate never renders as an error.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { errorKind, fetchExplore, readFilters } from "./explore.js";

const SECTIONS = new URL("../components/explore/Sections.jsx", import.meta.url);

test("fetchExplore errors carry the HTTP status", async () => {
  for (const status of [400, 401, 403, 503]) {
    await assert.rejects(
      fetchExplore("https://api", "when", { market: "games" }, { fetchImpl: async () => ({ ok: false, status }) }),
      (e) => e.status === status,
    );
  }
});

test("errorKind: gates are prompts, only real failures retry", () => {
  assert.equal(errorKind({ status: 401 }), "sign_in");
  assert.equal(errorKind({ status: 402 }), "upgrade");
  assert.equal(errorKind({ status: 403 }), "upgrade");
  assert.equal(errorKind({ status: 400 }), "unavailable");
  assert.equal(errorKind({ status: 404 }), "unavailable");
  assert.equal(errorKind({ status: 503 }), "retry");
  assert.equal(errorKind(new Error("Failed to fetch")), "retry");
  assert.equal(errorKind(new Error("explore compare 403")), "upgrade");   // older errors without .status
  assert.equal(errorKind(undefined), "retry");
});

test("Overview and When send the token when signed in (the API gates other markets and windows on it)", () => {
  const src = readFileSync(SECTIONS, "utf8");
  const calls = [...src.matchAll(/useExplore\("(overview|when|tone)",[^\n]*\)/g)].map((m) => m[0]);
  assert.equal(calls.length, 5, calls.join("\n"));   // + the picked market's /when and sector overview (persona re-run 9)
  for (const c of calls) assert.match(c, /auth: true/, c);
});

test("the market picker only offers markets valid for the window: an unknown one falls back to all", () => {
  const meta = {
    default_window: "8w",
    windows: { "8w": { markets: [{ key: "games" }, { key: "retail" }] }, "2w": { markets: [{ key: "retail" }] } },
  };
  assert.equal(readFilters("?market=games&window=2w", meta).market, "all");
  assert.equal(readFilters("?market=games", meta).market, "games");
  assert.equal(readFilters("?market=travel", meta).market, "all");
});
