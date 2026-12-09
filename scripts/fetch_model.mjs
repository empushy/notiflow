#!/usr/bin/env node
// Build step (decision 27): the push tagger's model file is not in this public repo. It is a release asset in a
// private repo, downloaded here at build time and served from /tools/models/ like any static file.
//
//   node scripts/fetch_model.mjs            (runs as "prebuild" before `vite build`)
//
// Reads public/tools/models/push-tagger.json: `model` (file name), `integrity` (pinned sha256, SRI form), `release.tag`, `release.asset`.
// Env (names only; values are never printed):
//   MODEL_RELEASE_TOKEN  fine-grained GitHub token, read-only Contents on the release repo   (required to download)
//   MODEL_RELEASE_REPO   owner/repo of the release        (default: push-tagger.json release.repo)
//   MODEL_RELEASE_TAG    release tag                       (default: push-tagger.json release.tag)
//   MODEL_RELEASE_ASSET  asset file name                   (default: push-tagger.json release.asset)
// Never fails the build: if the token or asset is missing or the hash doesn't match, it says which env var or check
// failed and skips the model. The tools then use the rules (the worker can't load a model, the page says so).
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MODELS_DIR = path.join(ROOT, "public/tools/models");
const log = (m) => console.log(`fetch_model: ${m}`);

// Subresource-integrity form ("sha256-<base64>"), so the pin is not a 64-hex string (check_dist_secrets flags those).
const sri = (buf) => "sha256-" + crypto.createHash("sha256").update(buf).digest("base64");

export async function fetchModel(env = process.env, fetchImpl = globalThis.fetch, DIR = MODELS_DIR) {
  let meta;
  try {
    meta = JSON.parse(fs.readFileSync(path.join(DIR, "push-tagger.json"), "utf8"));
  } catch {
    log("no push-tagger.json; skipping the model");
    return "skipped";
  }
  const rel = meta.release || {};
  const out = path.join(DIR, path.basename(meta.model));
  if (!meta.integrity) {
    log("push-tagger.json has no integrity hash; skipping the model");
    return "skipped";
  }
  if (fs.existsSync(out) && sri(fs.readFileSync(out)) === meta.integrity) {
    log(`${path.basename(out)} already present, hash OK`);
    return "present";
  }
  const token = env.MODEL_RELEASE_TOKEN;
  const repo = env.MODEL_RELEASE_REPO || rel.repo;
  const tag = env.MODEL_RELEASE_TAG || rel.tag;
  const asset = env.MODEL_RELEASE_ASSET || rel.asset || meta.model;
  if (!token) {
    log("MODEL_RELEASE_TOKEN is not set; building without the model (the tools use the rules)");
    return "skipped";
  }
  if (!repo || !tag) {
    log("MODEL_RELEASE_REPO / MODEL_RELEASE_TAG not set and not in push-tagger.json; building without the model");
    return "skipped";
  }
  const headers = { Authorization: `Bearer ${token}`, "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "notiflow-build" };
  try {
    const r = await fetchImpl(`https://api.github.com/repos/${repo}/releases/tags/${encodeURIComponent(tag)}`, {
      headers: { ...headers, Accept: "application/vnd.github+json" },
    });
    if (!r.ok) {
      log(`release ${tag} not readable (HTTP ${r.status}); check MODEL_RELEASE_TOKEN / MODEL_RELEASE_REPO / MODEL_RELEASE_TAG. Building without the model`);
      return "skipped";
    }
    const a = ((await r.json()).assets || []).find((x) => x.name === asset);
    if (!a) {
      log(`asset ${asset} not in release ${tag} (MODEL_RELEASE_ASSET); building without the model`);
      return "skipped";
    }
    // The asset API answers with a redirect to signed storage; fetch drops the Authorization header across origins.
    const d = await fetchImpl(a.url, { headers: { ...headers, Accept: "application/octet-stream" }, redirect: "follow" });
    if (!d.ok) {
      log(`asset download failed (HTTP ${d.status}); building without the model`);
      return "skipped";
    }
    const buf = Buffer.from(await d.arrayBuffer());
    const got = sri(buf);
    if (got !== meta.integrity) {
      log(`sha256 mismatch for ${asset} (got ${got.slice(0, 19)}..., pinned ${meta.integrity.slice(0, 19)}...); building without the model`);
      return "skipped";
    }
    fs.writeFileSync(out, buf);
    log(`${path.basename(out)} downloaded, ${(buf.length / 1e6).toFixed(1)} MB, hash OK`);
    return "downloaded";
  } catch (e) {
    log(`download error (${e && e.name ? e.name : "error"}); building without the model`);
    return "skipped";
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await fetchModel();
}
