import test from "node:test";
import assert from "node:assert/strict";
import { STRIPE_LINK_RE, WATCHLIST_MAILTO, watchlistBuyUrl } from "./constants.js";

test("Watchlist buy URL: only a buy.stripe.com Payment Link, else the email fallback", () => {
  assert.equal(watchlistBuyUrl(""), WATCHLIST_MAILTO);
  assert.equal(watchlistBuyUrl("https://buy.stripe.com/abc_123XYZ"), "https://buy.stripe.com/abc_123XYZ");
  assert.equal(watchlistBuyUrl("http://buy.stripe.com/abc"), WATCHLIST_MAILTO);
  assert.equal(watchlistBuyUrl("https://buy.stripe.com.evil.example/abc"), WATCHLIST_MAILTO);
  assert.equal(watchlistBuyUrl("https://buy.stripe.com/abc?x=1"), WATCHLIST_MAILTO);
  assert.equal(watchlistBuyUrl("https://www.empushy.com/tracker"), WATCHLIST_MAILTO);
  assert.ok(STRIPE_LINK_RE.test("https://buy.stripe.com/test_00g5kE"));
  assert.match(WATCHLIST_MAILTO, /^mailto:hello@empushy\.com\?subject=Start%20Watchlist&body=The%20brands%20I%20want/);
});
