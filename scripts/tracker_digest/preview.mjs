// Write the weekly tracker digest for a set of brands to an HTML file (plus the plain text next to it).
// Preview only: this script never sends email.
//
//   node scripts/tracker_digest/preview.mjs --snapshot public/data/push-snapshot.sample.json \
//        --brands demo-fashion,demo-beauty --out digest-preview.html
//
// --brands takes snapshot slugs (the same ids the tracker saves per user); ineligible slugs are skipped.
import { readFileSync, writeFileSync } from "node:fs";
import { buildDigest } from "../../src/utils/trackerDigest.js";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1]]] : acc), [])
);
if (!args.snapshot || !args.brands || !args.out) {
  console.error("usage: preview.mjs --snapshot FILE --brands slug1,slug2 --out FILE.html");
  process.exit(2);
}
const snap = JSON.parse(readFileSync(args.snapshot, "utf8"));
const digest = buildDigest(snap, args.brands.split(",").map((s) => s.trim()).filter(Boolean));
if (!digest) {
  console.error(`none of ${args.brands} is a tracker brand in this snapshot (eligible: ${(snap.tracker?.brands || []).join(", ")})`);
  process.exit(1);
}
writeFileSync(args.out, digest.html, "utf8");
writeFileSync(args.out.replace(/\.html?$/, "") + ".txt", digest.text, "utf8");
console.log(`subject: ${digest.subject}`);
console.log(`wrote ${args.out} (+ .txt) for ${digest.brands.join(", ")}`);
