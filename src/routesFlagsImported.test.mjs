// 2026-12-29 incident: routes.jsx used `flag: GUIDE` without importing GUIDE, so the main bundle threw
// "GUIDE is not defined" and every page went blank. Every flag a route names must be imported from flags.js.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("every flag used in routes.jsx is imported from flags.js", () => {
  const src = readFileSync(new URL("./routes.jsx", import.meta.url), "utf8");
  const imp = src.match(/import\s*\{([^}]*)\}\s*from\s*"\.\/flags(?:\.js)?"/);
  assert.ok(imp, "routes.jsx imports from ./flags.js");
  const imported = new Set(imp[1].split(",").map((s) => s.trim()).filter(Boolean));
  const used = new Set([...src.matchAll(/flag:\s*!?\(?\s*([A-Z][A-Z0-9_]*)/g)].map((m) => m[1]));
  const missing = [...used].filter((f) => !imported.has(f));
  assert.deepEqual(missing, [], `flags used but not imported: ${missing.join(", ")}`);
});
