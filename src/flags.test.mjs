// node --test src/flags.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import * as flags from "./flags.js";

test("outside a Vite build (env unset) only the launched flags are on", () => {
  assert.deepEqual(
    [...flags.DEFAULT_ON].sort(),
    ["CAMPAIGN_INSIGHTS", "COMING_UP", "COPY_CHECK", "COVERAGE_CHECK", "CSV_EXPORT", "DATA_CARD", "DEMO", "EMAIL_INSIGHTS",
      "EMAIL_SENDERS", "GLANCE", "MESSAGE_EXPORT", "METHODOLOGY", "PARTNER_KIT", "PUSH_PAGES", "TRACKER", "TRACKER_COPY_CHECK",
      "TRACKER_DIGEST", "TRACKER_EXPORT", "WATCHLIST", "WATCHLIST_HIDE_SHORT_BASELINE", "WATCHLIST_SALE7D", "WEEKLY_BRIEF",
      "MARKET_PICKERS", "EMAIL_PUBLIC_CHART", "SEARCH_COVERAGE", "SAMPLE_BRAND_PAGE", "PRICING_CUSTOM_PLANS",
      "PRICING_BUY_CTAS", "SAMPLE_PAGES_V2", "MARKET_TEASERS", "MARKET_FALLBACK", "CUSTOM_DATA_KIT", "COVERAGE_SEARCH", "COHORT", "DATA_LICENCE", "ACADEMIC_PRICES", "SAMPLES_RUN3", "BRAND_PREVIEW", "SIGNED_OUT_PREVIEWS", "ARCHIVE_VIEW", "BULK_COVERAGE", "ACADEMIC_FORM", "BRAND_API", "GUIDE", "TRENDING", "MENTIONS", "API_PRICES", "EMAIL_ADDING", "RUN4_WEB", "EMAIL_LIVE", "RUN5_WEB", "TRENDING_WEEKS", "RUN6_WEB", "REDESIGN", "RUN7_WEB", "CHECKOUT", "STRONGYES_WEB", "AGENCY_UI", "WEBPUSH_CHANNEL", "GAPS_WEB", "MENTIONS_V3", "MENTIONS_R4", "RUN8_WEB", "DATA_CONTRACT", "TONE3", "LICENCE_V12", "RUN9_WEB", "R9_RIVALS", "RUN9_BRIEF"].sort(),
  );
  // 2026-12-19 (Kieran): the brand tracker is live in code; export and copy check passed the real-data check and are
  // on with it. Alerts (failed the quality check), the digest preview, billing and the market tracker stay off.
  for (const name of ["TRACKER", "TRACKER_EXPORT", "COPY_CHECK", "TRACKER_COPY_CHECK"]) {
    assert.equal(flags.FLAGS[name], true, name);
  }
  assert.equal(flags.FLAGS.TRACKER_DIGEST, true);   // 2026-12-29: counts removed from the preview
  for (const [name, value] of Object.entries(flags.FLAGS)) {
    assert.equal(value, flags.DEFAULT_ON.includes(name), name);
  }
  // 2026-12-29: held (billing, PII copy), failed (alerts), promises an unsent email (market tracker) or needs Vercel
  // function env first (push alerts, State of Push sign-ups).
  for (const name of ["TRACKER_BILLING", "TRACKER_ALERTS", "MARKET_TRACKER", "PII_STORAGE_LIVE", "PUSH_ALERTS",
    "STATE_OF_PUSH", "COOKIE_CONSENT"]) {
    assert.equal(flags.FLAGS[name], false, name);
    assert.ok(!flags.DEFAULT_ON.includes(name), name);
  }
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

test("launched flags: unset/empty/1 = on, 0 (kill switch) = off", () => {
  for (const v of [undefined, "", "1", " 1 "]) assert.equal(flags.onByDefault(() => v), true, String(v));
  for (const v of ["0", " 0 ", "false", "OFF", "no"]) assert.equal(flags.onByDefault(() => v), false, v);
});
