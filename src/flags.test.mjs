// node --test src/flags.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import * as flags from "./flags.js";

test("outside a Vite build (env unset) only the launched flags are on", () => {
  assert.deepEqual(
    [...flags.DEFAULT_ON].sort(),
    ["EMAIL_INSIGHTS", "METHODOLOGY", "TRACKER", "WATCHLIST"],
  );
  // 2026-12-19 (Kieran): the brand tracker is live in code; its tools and the digest preview stay off unless "1".
  assert.equal(flags.FLAGS.TRACKER, true);
  for (const name of ["TRACKER_EXPORT", "COPY_CHECK", "TRACKER_COPY_CHECK", "TRACKER_DIGEST"]) {
    assert.equal(flags.FLAGS[name], false, name);
  }
  for (const [name, value] of Object.entries(flags.FLAGS)) {
    assert.equal(value, flags.DEFAULT_ON.includes(name), name);
  }
  for (const name of ["TRACKER_BILLING", "TRACKER_ALERTS", "MARKET_TRACKER", "DEMO", "PARTNER_KIT", "PII_STORAGE_LIVE"]) {
    assert.equal(flags.FLAGS[name], false, name);
  }
  assert.equal(flags.IS_DEV, false);
  assert.equal(flags.API_URL, "");
});

test("flags.js reads each var by its full name, never the bare env object", () => {
  const src = readFileSync(new URL("./flags.js", import.meta.url), "utf8");
  const code = src.replace(/^\s*\/\/.*$/gm, "");
  assert.doesNotMatch(code, /import\.meta\.env(?!\.[A-Z_]+)/, "bare import.meta.env");
});

test("every VITE_ name in flags.js is pinned in vite.config.js", () => {
  const src = readFileSync(new URL("./flags.js", import.meta.url), "utf8");
  const cfg = readFileSync(new URL("../vite.config.js", import.meta.url), "utf8");
  const names = new Set(src.replace(/^\s*\/\/.*$/gm, "").match(/VITE_[A-Z0-9_]+/g));
  for (const n of names) assert.ok(cfg.includes(`'${n}'`), `${n} missing from PUBLIC_ENV`);
});

test("utils re-export the same values", async () => {
  const { FEATURE_WATCHLIST } = await import("./utils/watchlist.js");
  assert.equal(FEATURE_WATCHLIST, flags.WATCHLIST);
});

test("launched flags: unset/empty/1 = on, 0 (kill switch) = off", () => {
  for (const v of [undefined, "", "1", " 1 "]) assert.equal(flags.onByDefault(() => v), true, String(v));
  for (const v of ["0", " 0 ", "false", "OFF", "no"]) assert.equal(flags.onByDefault(() => v), false, v);
});
