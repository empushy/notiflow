// node --test src/flags.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import * as flags from "./flags.js";

test("every flag is off outside a Vite build", () => {
  for (const [name, value] of Object.entries(flags.FLAGS)) assert.equal(value, false, name);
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
