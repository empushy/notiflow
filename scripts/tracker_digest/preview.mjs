// Write the weekly tracker digest for a set of brands to an HTML file (plus the plain text next to it).
// Preview only: this script never sends email.
//
//   node scripts/tracker_digest/preview.mjs --data public/data/tracker-data.sample.json \
//        --brands demo-fashion,demo-beauty --out digest-preview.html
//
// --data is a tracker data document (the synthetic sample, or a private one you hold locally; never commit a real
// one). --brands takes brand slugs (the same ids the tracker saves per user); slugs without data are skipped.
import { readFileSync, writeFileSync } from "node:fs";
import { buildDigest, trackerView } from "../../src/utils/trackerDigest.js";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1]]] : acc), [])
);
if (!args.data || !args.brands || !args.out) {
  console.error("usage: preview.mjs --data FILE --brands slug1,slug2 --out FILE.html");
  process.exit(2);
}
const picks = args.brands.split(",").map((s) => s.trim()).filter(Boolean);
const view = trackerView(JSON.parse(readFileSync(args.data, "utf8")), picks);
const digest = buildDigest(view, picks);
if (!digest) {
  console.error(`none of ${args.brands} is a tracker brand in this file (available: ${view.tracker.brands.map((b) => b.slug).join(", ")})`);
  process.exit(1);
}
writeFileSync(args.out, digest.html, "utf8");
writeFileSync(args.out.replace(/\.html?$/, "") + ".txt", digest.text, "utf8");
console.log(`subject: ${digest.subject}`);
console.log(`wrote ${args.out} (+ .txt) for ${digest.brands.join(", ")}`);
