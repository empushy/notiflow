// Decisions row 1 (2026-12-22): alerts are switched off, so /pricing must not promise them anywhere (headline, meta
// description, day-one line, FAQ). Every January message links to this page. Turn this guard off only when alerts
// are live and validated.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("Pricing.jsx never mentions alerts", () => {
  const src = readFileSync(new URL("./pages/Pricing.jsx", import.meta.url), "utf8");
  const hits = src.split(/\r?\n/).map((line, i) => [i + 1, line]).filter(([, line]) => /alert/i.test(line));
  assert.deepEqual(hits, [], `Pricing.jsx mentions alerts on line(s) ${hits.map(([n]) => n).join(", ")}`);
});
