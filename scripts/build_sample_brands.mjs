#!/usr/bin/env node
// Builds src/data/samples/ (meta.json + one <market>.json each), the fixed snapshot behind the public sample brand pages (/sample/<market>).
// Public API only (no key): GET /web/brands/breakdown (shares and indices) and GET /web/notifications/list (the
// brand's pushes, one 7-day block at a time so quotes spread over the 4 weeks). Quotes go through the same filter
// and masking as the page (src/utils/sampleBrand.js). Sequential and small: the list route is slow, be gentle.
//   node scripts/build_sample_brands.mjs [YYYY-MM-DD]   (last full day of data; default: yesterday, UTC)
// Review the output by eye before committing (every quote, and that no count appears).
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { pickPushes, coverageLabel, cleanTabs, toneTeaser } from "../src/utils/sampleBrand.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const API = (process.env.VITE_NOTIFLOW_API_URL || "https://api.notiflow.empushy.com").replace(/\/+$/, "");

// The allowlist: a few brands per key market with steady public data.
const MARKETS = {
  retail: { label: "Retail", market_label: "Shopping & beauty", brands: [["Etsy", "etsy"]] },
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
    brands: [
      ["Woodoku", "woodoku"],
      ["F1 Clash", "f1-clash"],
    ],
  },
  fitness: {
    label: "Fitness",
    market_label: "Health & fitness",
    brands: [
      ["Step Counter - Pedometer", "step-counter-pedometer", "Step Counter"],
    ],
  },
  experiences: {
    label: "Experiences",
    market_label: "Experiences & events",
    brands: [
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

// Busiest day (persona run 3 item 17): a day is "busiest" only when it clearly stands out: the single highest index
// and at least BUSIEST_LEAD above the brand's median day. A brand that sends the same every day (Woodoku: index 103
// on all 28 days) has no busiest day (busiest_note "steady"); several days sharing the top index have none either
// (busiest_note "tied"). Before, the first day of the window won every tie ("1 Dec").
const BUSIEST_LEAD = 1.15;
function busiestDay(days) {
  const v = (days || []).filter((d) => typeof d.index === "number");
  if (!v.length) return { busiest_day: null, busiest_note: null };
  const top = Math.max(...v.map((d) => d.index));
  const tops = v.filter((d) => d.index === top);
  const sorted = v.map((d) => d.index).sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  if (top < BUSIEST_LEAD * median) return { busiest_day: null, busiest_note: "steady" };
  if (tops.length > 1) return { busiest_day: null, busiest_note: "tied" };
  return { busiest_day: { date: tops[0].date, index: top }, busiest_note: null };
}

// Days with a push over the days with data only (a gap day, index null, is not a day without a push).
function activeShare(days) {
  const v = (days || []).filter((d) => typeof d.index === "number");
  return v.length ? v.filter((d) => d.index > 0).length / v.length : null;
}

async function brand(name, slug, to, display) {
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
  const { busiest_day: busiest, busiest_note } = busiestDay(days);
  const active = activeShare(days);
  const tabs = cleanTabs(
    (bd.tabs || [])
      .filter((t) => ["types", "context", "triggers"].includes(t.key))
      .map((t) => ({ key: t.key, label: t.label, at_least: !!t.at_least, items: t.items.map((i) => ({ label: i.label, share: Math.round(i.share * 100) / 100 })) })),
  );
  const emotion = (bd.tabs || []).find((t) => t.key === "emotion");
  return {
    name: display || name,
    slug,
    active_day_share: active == null ? null : Math.round(active * 100) / 100,
    coverage_label: coverageLabel(active),
    busiest_hour: bd.busiest_hour ? bd.busiest_hour.hour : null,
    busiest_day: busiest,
    busiest_note,
    every_day: active === 1,
    days,
    tabs,
    tone: emotion ? toneTeaser(emotion.items) : [],
    email: emailBlock(display || name),
    pushes: pickPushes(records, { to, weeks: 4, perWeek: 2 }),
  };
}

async function main() {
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
    for (const [name, slug, display] of m.brands) brands.push(await brand(name, slug, to, display));
    out.markets[key] = { label: m.label, market_label: m.market_label, brands };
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
