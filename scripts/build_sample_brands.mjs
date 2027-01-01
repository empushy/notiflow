#!/usr/bin/env node
// Builds src/data/samples/ (meta.json + one <market>.json each), the fixed snapshot behind the public sample brand pages (/sample/<market>).
// Public API only (no key): GET /web/brands/breakdown (shares and indices) and GET /web/notifications/list (the
// brand's pushes, one 7-day block at a time so quotes spread over the 4 weeks). Quotes go through the same filter
// and masking as the page (src/utils/sampleBrand.js). Sequential and small: the list route is slow, be gentle.
//   node scripts/build_sample_brands.mjs [YYYY-MM-DD]   (last full day of data; default: yesterday, UTC)
// Review the output by eye before committing (every quote, and that no count appears).
// NEXT RUN (integrate/run3-1229, 2026-12-29): run this ONLY against prod AFTER api engineer/run3-1229 is deployed, so
// the sample-brand allowlist (zara, shein, fishdom, female-workout) and GET /web/email/sample-market answer; then
// rerun `node scripts/build_sample_csv.mjs --brands-only` and review. The committed snapshot was not rebuilt here.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { pickPushes, sampleCoverage, cleanTabs, toneTeaser, busiestDay, EMAIL_SECTOR, sampleLabelViews } from "../src/utils/sampleBrand.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const API = (process.env.VITE_NOTIFLOW_API_URL || "https://api.notiflow.empushy.com").replace(/\/+$/, "");

// The allowlist: a few brands per key market with steady public data.
const MARKETS = {
  // Persona run 3 (SAMPLES_RUN3): a fashion brand leads retail (Zara; SHEIN for a steady month), Etsy stays.
  retail: { label: "Retail", market_label: "Shopping & beauty", brands: [["Zara", "zara"], ["SHEIN", "shein"], ["Etsy", "etsy"]] },
  "short-drama": {
    label: "Short drama",
    market_label: "Entertainment & video",
    brands: [
      ["DramaBox", "dramabox"],
      ["ReelShort", "reelshort"],
    ],
  },
  // Persona re-run 2026-12-29 (SAMPLE_PAGES_V2). Brands picked for steady public data over the 4 weeks.
  beauty: { label: "Beauty", market_label: "Shopping & beauty", brands: [["lookfantastic", "lookfantastic"]] },
  news: {
    label: "News",
    market_label: "News & weather",
    brands: [
      ["RTE News", "rte-news", "RTÉ News"],
      ["The Irish Times", "the-irish-times"],
    ],
  },
  games: {
    label: "Games",
    market_label: "Games",
    // run 3 (Jonas): a match-3 title first. Run 5 (Jonas): Fishdom pushed on under half the days (thin); the best
    // covered games brand with varied days and quotable pushes (F1 Clash) leads, Woodoku second.
    brands: [
      ["F1 Clash", "f1-clash"],
      ["Woodoku", "woodoku"],
    ],
  },
  fitness: {
    label: "Fitness",
    market_label: "Lifestyle & health",
    // run 3 (Rachel): a retention-led workout plan app first. Run 5 item 18: Female Workout's pushes are all built from
    // the person's own progress (never quoted), so a coaching app with quotable pushes (Fitness Coach) leads.
    // Run 6 item 19 (Rachel): Fitness Coach's newest push was 15 Dec and it had two tones. A coaching app that pushes
    // every week with three tones (Lose Weight for Men) leads; Step Counter pushes daily; Fitness Coach third.
    // Female Workout dropped: every push is built from the person's own progress, so none can be quoted.
    brands: [
      ["Lose Weight App for Men", "lose-weight-app-for-men", "Lose Weight for Men"],
      ["Step Counter - Pedometer", "step-counter-pedometer", "Step Counter"],
      ["Fitness Coach", "fitness-coach"],
    ],
  },
  experiences: {
    label: "Travel & experiences",
    market_label: "Travel & experiences",
    email_label: "Travel & experiences",
    // run 3 (Claire): gift boxes by email (email only: no push sections); run 4: Wonderbox opens the sample.
    brands: [
      ["Wonderbox", "wonderbox", null, { emailOnly: true }],
      ["Smartbox", "smartbox", null, { emailOnly: true }],
      ["AllEvents", "allevents"],
      ["Fever", "fever"],
    ],
  },
};

// SAMPLE_EMAIL_FILE (optional): {"<brand name>": {busiest_hour, dayparts, offer_share, offer_depth, cadence, traits}}
// per-brand email aggregates (shares, hours and bands only) from a reviewed read-only run. Absent: the page shows the
// public all-market email day-part mix from GET /web/email/overview next to the pushes.
const EMAIL = process.env.SAMPLE_EMAIL_FILE ? JSON.parse(fs.readFileSync(process.env.SAMPLE_EMAIL_FILE, "utf8")) : {};
const EMAIL_KEYS = ["busiest_hour", "dayparts", "offer_share", "offer_depth", "cadence", "traits"];
function emailBlock(name) {
  const e = EMAIL[name];
  if (!e || e._thin) return undefined;
  return Object.fromEntries(EMAIL_KEYS.filter((k) => e[k] != null).map((k) => [k, e[k]]));
}

const iso = (d) => d.toISOString().slice(0, 10);
const addDays = (s, n) => iso(new Date(Date.parse(`${s}T00:00:00Z`) + n * 86400000));

async function get(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(240000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} for ${url.replace(API, "")}`);
  return r.json();
}

// Persona run 3 item 7: the brand's own email from the public sample route (shares to 5 points, an hour, bands), when
// the API says it is ready; else the reviewed SAMPLE_EMAIL_FILE row; else none (the page then uses the market's).
async function brandEmail(slug, name) {
  try {
    const e = await get(`${API}/web/email/sample-brand?${new URLSearchParams({ brand: slug, window: "4w" })}`);
    if (e && e.ready) return Object.fromEntries(EMAIL_KEYS.filter((k) => e[k] != null).map((k) => [k, e[k]]));
  } catch (err) {
    process.stdout.write(`  email ${slug}: ${err.message}\n`);
  }
  return emailBlock(name);
}

// "Tracked since <Month YYYY>" from the public coverage check (earliest channel), for the thin-history line.
async function sinceLabel(name) {
  try {
    const c = await get(`${API}/web/coverage/check?${new URLSearchParams({ q: name })}`);
    const ch = (c?.brand?.channels || []).filter((x) => x.since);
    ch.sort((a, b) => String(a.since).localeCompare(String(b.since)));
    return c?.found && ch.length ? ch[0].since_label || null : null;
  } catch {
    return null;
  }
}

// Days with a push over the days with data only (a gap day, index null, is not a day without a push).
function activeShare(days) {
  const v = (days || []).filter((d) => typeof d.index === "number");
  return v.length ? v.filter((d) => d.index > 0).length / v.length : null;
}

// Run 3 item 17: busiestDay (src/utils/sampleBrand.js) is the one rule, also applied at render; when no day stands
// out the note says why: "tied" (several days share the top index) or "steady".
function busiestNote(days, busiest) {
  if (busiest) return null;
  const v = (days || []).filter((d) => typeof d.index === "number" && d.index > 0);
  if (!v.length) return null;
  const top = Math.max(...v.map((d) => d.index));
  return v.filter((d) => d.index === top).length > 1 ? "tied" : "steady";
}

async function brand(name, slug, to, display, opts = {}) {
  if (opts.emailOnly) {
    const email = await brandEmail(slug, display || name);
    return { name: display || name, slug, email_only: true, since_label: await sinceLabel(display || name), email };
  }
  const from = addDays(to, -27);
  const bd = await get(`${API}/web/brands/breakdown?${new URLSearchParams({ brand: name, days: "30" })}`);
  const days = (bd.days || []).filter((d) => d.date >= from && d.date <= to);
  const records = [];
  for (let w = 0; w < 4; w += 1) {
    const end = addDays(to, -7 * w);
    const start = addDays(end, -6);
    const q = new URLSearchParams({ brand: name, start_date: start, end_date: end, limit: "40" });
    // SAMPLE_CACHE_DIR (outside the repo): keep the raw replies so a re-run doesn't hit the slow route again.
    const cache = process.env.SAMPLE_CACHE_DIR ? path.join(process.env.SAMPLE_CACHE_DIR, `${slug}-${start}.json`) : null;
    const list = cache && fs.existsSync(cache) ? JSON.parse(fs.readFileSync(cache, "utf8")) : await get(`${API}/web/notifications/list?${q}`);
    if (cache) fs.writeFileSync(cache, JSON.stringify(list));
    for (const r of list.data || []) {
      const at = new Date(r.timestamp).toISOString();
      records.push({ at, text: r.text });
    }
    process.stdout.write(`  ${name} ${start}..${end}: ok\n`);
  }
  const busiest = busiestDay(days);
  const busiest_note = busiestNote(days, busiest);
  const active = activeShare(days);
  const tabs = cleanTabs(
    (bd.tabs || [])
      .filter((t) => ["types", "context", "triggers"].includes(t.key))
      .map((t) => ({ key: t.key, label: t.label, at_least: !!t.at_least, items: t.items.map((i) => ({ label: i.label, share: Math.round(i.share * 100) / 100 })) })),
  );
  const emotion = (bd.tabs || []).find((t) => t.key === "emotion");
  // run 6 items 6, 8, 15: every brand carries its tracked-since month and the one coverage rule (sampleCoverage)
  const since = await sinceLabel(display || name);
  return {
    name: display || name,
    slug,
    active_day_share: active == null ? null : Math.round(active * 100) / 100,
    coverage_label: sampleCoverage({ days, active_day_share: active, since_label: since }, to).label,
    busiest_hour: bd.busiest_hour ? bd.busiest_hour.hour : null,
    busiest_day: busiest,
    busiest_note,
    every_day: active === 1,
    days,
    // run 8 R8-2: no unvalidated label views or tone in the snapshot (sampleLabelViews; RUN8_WEB=0 keeps them)
    ...sampleLabelViews({ tabs, tone: emotion ? toneTeaser(emotion.items) : [] }, { v2: true }),
    email: await brandEmail(slug, display || name),
    since_label: since,
    pushes: pickPushes(records, { to, weeks: 4, perWeek: 2 }),
  };
}

// Run 4 (2026-12-30): `--email-only` refreshes only the email parts of the committed snapshot, no push calls and no
// quotes to review: meta.email_market (GET /web/email/overview, the default 8w window; the sample CSV email rows are
// written from it, so page and CSV agree), each market's email_market (GET /web/email/sample-market, when ready),
// each brand's own email (GET /web/email/sample-brand, when ready), market labels and brand order from MARKETS.
async function emailOnly() {
  const dir = path.join(ROOT, "src", "data", "samples");
  const metaFile = path.join(dir, "meta.json");
  const meta = JSON.parse(fs.readFileSync(metaFile, "utf8"));
  const em = await get(`${API}/web/email/overview`);
  if (Array.isArray(em.dayparts) && em.dayparts.length)
    meta.email_market = { from: em.from, to: em.to, dayparts: em.dayparts.map((d) => ({ label: d.label, share: Math.round(d.share * 100) / 100 })) };
  for (const [key, def] of Object.entries(MARKETS)) {
    const f = path.join(dir, `${key}.json`);
    if (!fs.existsSync(f)) continue;
    const m = JSON.parse(fs.readFileSync(f, "utf8"));
    m.label = def.label;
    m.market_label = def.market_label;
    if (def.email_label) m.email_label = def.email_label;
    else delete m.email_label;
    const order = def.brands.map((b) => b[1]);
    m.brands.sort((a, b) => order.indexOf(a.slug) - order.indexOf(b.slug));
    for (const b of m.brands) {
      const own = await brandEmail(b.slug, b.name);
      if (own) b.email = own;
    }
    delete m.email_market;
    try {
      const x = await get(`${API}/web/email/sample-market?${new URLSearchParams({ sector: EMAIL_SECTOR[key] || key, window: "4w" })}`);
      if (x && x.ready && (x.dayparts || []).length) m.email_market = Object.fromEntries(Object.entries(x).filter(([k]) => ["from", "to", "dayparts", "busiest_hour", "offer_share", "offer_depth", "traits"].includes(k)));
    } catch (err) {
      process.stdout.write(`  market email ${key}: ${err.message}\n`);
    }
    meta.markets[key] = { label: m.label, market_label: m.market_label };
    fs.writeFileSync(f, `${JSON.stringify(m, null, 2)}\n`);
    process.stdout.write(`  ${key}: market email ${m.email_market ? "yes" : "no"}; own email ${m.brands.filter((b) => b.email).map((b) => b.slug).join(", ") || "none"}\n`);
  }
  fs.writeFileSync(metaFile, `${JSON.stringify(meta, null, 2)}\n`);
}

async function main() {
  if (process.argv.includes("--email-only")) return emailOnly();
  const to = process.argv[2] || iso(new Date(Date.now() - 86400000));
  const out = { generated: iso(new Date()), from: addDays(to, -27), to, timezone: "Irish time", markets: {} };
  // The public email teaser (all markets, default window): day-part shares only.
  try {
    const em = await get(`${API}/web/email/overview`);
    if (Array.isArray(em.dayparts) && em.dayparts.length)
      out.email_market = { from: em.from, to: em.to, dayparts: em.dayparts.map((d) => ({ label: d.label, share: Math.round(d.share * 100) / 100 })) };
  } catch (e) {
    process.stdout.write(`  email overview: ${e.message}\n`);
  }
  const only = process.env.SAMPLE_ONLY ? new Set(process.env.SAMPLE_ONLY.split(",")) : null;
  // One file per market (each lazy-loaded by the page, so no file or chunk lists more than a few brands) + meta.
  const dir = path.join(ROOT, "src", "data", "samples");
  const prevOf = (k) => {
    const f = path.join(dir, `${k}.json`);
    return only && fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : null;
  };
  for (const [key, m] of Object.entries(MARKETS)) {
    if (only && !only.has(key) && prevOf(key)) {
      out.markets[key] = prevOf(key);
      continue;
    }
    const brands = [];
    for (const [name, slug, display, opts] of m.brands) brands.push(await brand(name, slug, to, display, opts));
    out.markets[key] = { label: m.label, market_label: m.market_label, ...(m.email_label ? { email_label: m.email_label } : {}), brands };
    // The market's email (GET /web/email/sample-market?sector=, asked of the api 2026-12-29): absent until it ships.
    try {
      const em = await get(`${API}/web/email/sample-market?${new URLSearchParams({ sector: EMAIL_SECTOR[key] || key, window: "4w" })}`);
      if (em && em.ready && (em.dayparts || []).length) out.markets[key].email_market = Object.fromEntries(Object.entries(em).filter(([k]) => ["from", "to", "dayparts", "busiest_hour", "offer_share", "offer_depth", "traits"].includes(k)));
    } catch (err) {
      process.stdout.write(`  market email ${key}: ${err.message}\n`);
    }
  }
  fs.mkdirSync(dir, { recursive: true });
  const meta = { ...out, markets: Object.fromEntries(Object.entries(out.markets).map(([k, m]) => [k, { label: m.label, market_label: m.market_label }])) };
  fs.writeFileSync(path.join(dir, "meta.json"), `${JSON.stringify(meta, null, 2)}\n`);
  for (const [k, m] of Object.entries(out.markets)) fs.writeFileSync(path.join(dir, `${k}.json`), `${JSON.stringify(m, null, 2)}\n`);
  console.log(`wrote ${path.relative(ROOT, dir)} (${Object.keys(out.markets).length} markets)`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
