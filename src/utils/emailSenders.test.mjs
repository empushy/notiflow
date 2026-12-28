// node --test src/utils/emailSenders.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { STATUS_TEXT, addSender, checkForm, fetchSenders, groupByMarket } from "./emailSenders.js";
import { navGroups } from "../nav.js";
import * as flags from "../flags.js";

const token = async () => "t0k";

test("the page is on by default (2026-12-28) and the nav row only shows when a caller passes the flag", () => {
  assert.equal(flags.EMAIL_SENDERS, true);
  const has = (f) => navGroups(f).flatMap((g) => g.items).some((i) => i.to === "/email-senders");
  assert.equal(has({}), false);
  assert.equal(has({ EMAIL_SENDERS: true }), true);
  const row = navGroups({ EMAIL_SENDERS: true })[2].items.find((i) => i.to === "/email-senders");
  assert.ok(row.hint.length <= 32);
});

test("every API status has a label; copy never uses the banned words", () => {
  assert.deepEqual(Object.keys(STATUS_TEXT).sort(), ["active", "failed", "manual", "pending", "skipped", "subscribed"]);
  for (const file of ["./emailSenders.js", "../pages/EmailSenders.jsx"]) {
    const src = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(src, /captur|scrap/i, file);
  }
});

test("groupByMarket keeps the API's market order and sorts brands", () => {
  const rows = [
    { sender_id: "w-fr", brand: "Wonderbox", market: "FR" },
    { sender_id: "a-es", brand: "Aladinia", market: "ES" },
    { sender_id: "a-fr", brand: "Aladinia", market: "FR" },
  ];
  const g = groupByMarket(rows, ["FR", "ES", "IT"]);
  assert.deepEqual(g.map((x) => x.market), ["FR", "ES"]);
  assert.deepEqual(g[0].rows.map((r) => r.brand), ["Aladinia", "Wonderbox"]);
  assert.equal(g[0].name, "France");
});

test("checkForm catches the obvious mistakes", () => {
  const ok = { brand: "Wonderbox", domain: "wonderbox.fr", market: "FR", signupUrl: "" };
  assert.equal(checkForm(ok), null);
  assert.equal(checkForm({ ...ok, domain: "https://www.wonderbox.fr/" }), null);
  assert.equal(checkForm({ ...ok, brand: " " }), "brand");
  assert.equal(checkForm({ ...ok, domain: "wonderbox" }), "domain");
  assert.equal(checkForm({ ...ok, market: "" }), "market");
  assert.equal(checkForm({ ...ok, signupUrl: "http://wonderbox.fr" }), "signup_url");
});

test("fetch and add send the bearer token and map errors", async () => {
  const calls = [];
  const ok = async (url, opts) => {
    calls.push([url, opts]);
    return { ok: true, status: opts?.method === "POST" ? 201 : 200, json: async () => ({ markets: ["FR"], senders: [], sender: { brand: "X" } }) };
  };
  assert.deepEqual(await fetchSenders(token, ok), { markets: ["FR"], senders: [], canManage: false });
  assert.equal(calls[0][1].headers.Authorization, "Bearer t0k");
  const r = await addSender(token, { brand: " X ", domain: "x.fr", market: "FR" }, ok);
  assert.equal(r.created, true);
  assert.deepEqual(JSON.parse(calls[1][1].body), { brand: "X", domain: "x.fr", market: "FR", signup_url: "" });
  const denied = async () => ({ ok: false, status: 403, json: async () => ({ access: false }) });
  await assert.rejects(fetchSenders(token, denied), (e) => e.code === "no_access");
  const bad = async () => ({ ok: false, status: 400, json: async () => ({ error: "invalid", field: "domain" }) });
  await assert.rejects(addSender(token, { brand: "X", domain: "x", market: "FR" }, bad), (e) => e.code === "domain");
});
