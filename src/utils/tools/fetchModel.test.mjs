// scripts/fetch_model.mjs (decision 27): never fails the build, never prints the token, pins the hash.
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fetchModel } from "../../../scripts/fetch_model.mjs";

const TOKEN = "test-token-value-never-printed";
const body = Buffer.from("fake model bytes");
const hash = "sha256-" + crypto.createHash("sha256").update(body).digest("base64");

function setup(sha = hash) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fm-"));
  fs.writeFileSync(path.join(dir, "push-tagger.json"), JSON.stringify({ model: "m.onnx", integrity: sha, release: { repo: "o/r", tag: "t1", asset: "m.onnx" } }));
  return dir;
}
const fakeFetch = (bytes) => async (url) =>
  url.includes("/releases/tags/")
    ? { ok: true, status: 200, json: async () => ({ assets: [{ name: "m.onnx", url: "https://api.github.com/assets/1" }] }) }
    : { ok: true, status: 200, arrayBuffer: async () => bytes };

async function quiet(fn) {
  const lines = [];
  const orig = console.log;
  console.log = (...a) => lines.push(a.join(" "));
  try {
    return { res: await fn(), out: lines.join("\n") };
  } finally {
    console.log = orig;
  }
}

test("no token: skips and names the env var", async () => {
  const dir = setup();
  const { res, out } = await quiet(() => fetchModel({}, fakeFetch(body), dir));
  assert.equal(res, "skipped");
  assert.match(out, /MODEL_RELEASE_TOKEN/);
  assert.ok(!fs.existsSync(path.join(dir, "m.onnx")));
});

test("good asset: downloads and writes; token never printed", async () => {
  const dir = setup();
  const { res, out } = await quiet(() => fetchModel({ MODEL_RELEASE_TOKEN: TOKEN }, fakeFetch(body), dir));
  assert.equal(res, "downloaded");
  assert.ok(!out.includes(TOKEN));
  assert.deepEqual(fs.readFileSync(path.join(dir, "m.onnx")), body);
  assert.equal((await quiet(() => fetchModel({}, fakeFetch(body), dir))).res, "present");
});

test("hash mismatch or HTTP error: skips and writes nothing", async () => {
  const dir = setup("sha256-AAAA");
  const a = await quiet(() => fetchModel({ MODEL_RELEASE_TOKEN: TOKEN }, fakeFetch(body), dir));
  assert.equal(a.res, "skipped");
  assert.match(a.out, /sha256 mismatch/);
  assert.ok(!fs.existsSync(path.join(dir, "m.onnx")));
  const b = await quiet(() => fetchModel({ MODEL_RELEASE_TOKEN: TOKEN }, async () => ({ ok: false, status: 404 }), setup()));
  assert.equal(b.res, "skipped");
  assert.ok(!b.out.includes(TOKEN));
});
