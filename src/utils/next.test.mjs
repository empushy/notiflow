// node --test src/utils/next.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { authPath, gateCopy, safeNext } from "./next.js";

test("safeNext keeps same-site paths only", () => {
  assert.equal(safeNext("/watchlist/acme?x=1"), "/watchlist/acme?x=1");
  assert.equal(safeNext("/tracker"), "/tracker");
  for (const bad of ["", null, undefined, "https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "tracker", "/auth", "/auth?next=/x", "/a\nb"])
    assert.equal(safeNext(bad), null, String(bad));
});

test("authPath encodes next and drops the default", () => {
  assert.equal(authPath("/watchlist/acme"), "/auth?next=%2Fwatchlist%2Facme");
  assert.equal(authPath("/watch"), "/auth");
  assert.equal(authPath("//evil.example"), "/auth");
});

test("gate copy follows the destination", () => {
  assert.match(gateCopy("/watchlist/x").title, /watchlist/);
  assert.match(gateCopy("/tracker").title, /tracker/);
  assert.match(gateCopy("/settings/billing").title, /account/);
  assert.equal(gateCopy(null).title, "Sign in to NotiFlow");
});
