import test from "node:test";
import assert from "node:assert/strict";
import { PAID_PLAN_FALLBACK_URL, paywallFrom } from "./paywall.js";

test("only 402 is a paywall", () => {
  assert.equal(paywallFrom(200, {}), null);
  assert.equal(paywallFrom(403, { upgrade_url: "https://www.empushy.com/tracker" }), null);
});

test("402 carries the upgrade link and no embargo date (decision 9)", () => {
  const p = paywallFrom(402, {
    error: "paid_plan_required",
    message: "This endpoint needs a paid NotiFlow plan.",
    plan: "trial",
    upgrade_url: "https://www.empushy.com/tracker",
  });
  assert.equal(p.upgradeUrl, PAID_PLAN_FALLBACK_URL); // the old www /tracker page is gone: in-app pricing instead
  assert.equal(paywallFrom(402, { upgrade_url: "https://notiflow.empushy.com/watchlist" }).upgradeUrl,
    "https://notiflow.empushy.com/watchlist");
  assert.equal(p.availableFrom, null);
  assert.equal(p.plan, "trial");
});

test("foreign or missing upgrade links fall back to the tracker page", () => {
  assert.equal(paywallFrom(402, { upgrade_url: "https://evil.example/x" }).upgradeUrl, PAID_PLAN_FALLBACK_URL);
  assert.equal(paywallFrom(402, { upgrade_url: "javascript:alert(1)" }).upgradeUrl, PAID_PLAN_FALLBACK_URL);
  assert.equal(paywallFrom(402, null).upgradeUrl, PAID_PLAN_FALLBACK_URL);
});
