// SYNTHETIC sample for the dev-only preview (/watchlist?preview=1). Invented brands and numbers, same shape as
// GET /web/watchlist/data. Never real data: this repo is public.

const weeks = (vals) =>
  vals.map((index, i) => {
    const d = new Date(Date.UTC(2026, 8, 8 + 7 * i));
    return { week_start: d.toISOString().slice(0, 10), index };
  });

const hours = (peaks) =>
  Array.from({ length: 24 }, (_, h) => ({ hour: h, share: peaks[h] ?? (h >= 8 && h <= 21 ? 0.03 : 0.005) }));

function page(name, slug, o) {
  return {
    name,
    slug,
    market: "retail",
    market_label: "Shopping & beauty",
    window: { from: "2026-11-03", to: "2026-11-30" },
    cadence: {
      index_vs_market: o.idx,
      weekly_index: weeks(o.weeks),
      baseline_weeks: 7,
      active_day_share: o.active,
      peak_hour: o.peak,
      busiest_hours: hours(o.hours),
      quiet_share: o.quiet,
    },
    offers: {
      enough_data: true,
      offer_share: o.offer,
      discount_share: o.disc,
      pct_off_median: o.pct,
      pct_off_p75: o.pct75,
      up_to_share: o.upto,
      type_mix: o.mix,
      fields: "offer v2.1, original text",
    },
    campaigns: o.camps,
    campaign_share: {
      brand_at_least: o.cshare,
      market_at_least: ">= 1%",
      window: "2026-10..11",
      status: "beta",
      note: "Campaign share is beta and a floor: it only counts campaigns our model links across days, so the true share is at least this.",
    },
    market_compare: {
      market: "retail",
      market_label: "Shopping & beauty",
      cadence_median_per_day: 2.2,
      peak_hour: 19,
      quiet_share: 0.078,
      offer_depth_median_pct: null,
      offer_depth_withheld: "min_apps",
      window: "2026-11-02 to 2026-11-29",
    },
    events: o.events.map((e, i) => ({ event_id: `${slug}-${i}`, brand: name, brand_slug: slug, market: "retail", ...e })),
  };
}

export const SAMPLE = {
  as_of: "2026-11-30",
  caveat:
    "Shares, indices and rates from pushes tracked by NotiFlow. Brands segment and personalise sends, so read them as directional, not as a brand's total output.",
  catalogue: [
    ["Harbour & Pine", "harbour-and-pine"],
    ["Kestrel Sports", "kestrel-sports"],
    ["Lumen Beauty", "lumen-beauty"],
    ["Northwind Fashion", "northwind-fashion"],
    ["Orla Home", "orla-home"],
    ["Quayside Market", "quayside-market"],
    ["Tern Outdoor", "tern-outdoor"],
  ].map(([name, slug]) => ({ name, slug, market: "retail", market_label: "Shopping & beauty" })),
  pages: [
    page("Northwind Fashion", "northwind-fashion", {
      idx: 164,
      weeks: [78, 85, 92, 88, 95, 90, 102, 97, 108, 131, 158, 176],
      active: 0.93,
      peak: 19,
      hours: { 9: 0.11, 12: 0.14, 19: 0.22, 20: 0.09 },
      quiet: 0.02,
      offer: 0.71,
      disc: 0.64,
      pct: 40,
      pct75: 50,
      upto: 0.58,
      mix: [
        { type: "pct_off", share: 0.78 },
        { type: "free_delivery", share: 0.12 },
        { type: "amount_off", share: 0.1 },
      ],
      cshare: 0.24,
      camps: [
        { theme: "Christmas", start: "2026-11-24", end: "2026-11-30", days_active: 6, running: true },
        { theme: "Black Friday", start: "2026-11-13", end: "2026-11-30", days_active: 15, running: true },
        { theme: "40% off", start: "2026-10-30", end: "2026-11-02", days_active: 3, running: false },
      ],
      events: [
        { type: "seasonal", subtype: "christmas", date: "2026-11-24", theme: "Christmas", headline: "Northwind Fashion started its Christmas pushes on Tue 24 Nov." },
        { type: "burst", date: "2026-11-27", theme: "busy day", headline: "Northwind Fashion sent well above its usual daily rate on Fri 27 Nov: about 3.8x its average day over the previous 4 weeks.", metrics: { ratio: 3.8 } },
        { type: "sale", subtype: "deeper_discount", date: "2026-11-26", theme: "up to 60% off", headline: "Northwind Fashion named a deeper discount on Thu 26 Nov: up to 60% off, up from 40% at most in the previous 4 weeks." },
        { type: "new_campaign", date: "2026-11-13", theme: "Black Friday", headline: "Northwind Fashion started a new campaign on Fri 13 Nov: Black Friday." },
      ],
    }),
    page("Lumen Beauty", "lumen-beauty", {
      idx: 72,
      weeks: [104, 96, 99, 101, 93, 97, 100, 95, 103, 110, 99, 102],
      active: 0.61,
      peak: 12,
      hours: { 12: 0.31, 18: 0.18 },
      quiet: 0.0,
      offer: 0.38,
      disc: 0.3,
      pct: 25,
      pct75: 30,
      upto: 0.2,
      mix: [
        { type: "pct_off", share: 0.6 },
        { type: "gift", share: 0.25 },
        { type: "free_delivery", share: 0.15 },
      ],
      cshare: 0.08,
      camps: [{ theme: "Gift sets", start: "2026-11-18", end: "2026-11-21", days_active: 3, running: false }],
      events: [
        { type: "sale", subtype: "sale_start", date: "2026-11-20", theme: "25% off", headline: "Lumen Beauty started a sale or discount on Fri 20 Nov: 25% off." },
      ],
    }),
    page("Kestrel Sports", "kestrel-sports", {
      idx: 103,
      weeks: [92, 110, 95, 100, 104, 98, 96, 101, 99, 107, 100, 98],
      active: 0.82,
      peak: 17,
      hours: { 17: 0.19, 10: 0.12 },
      quiet: 0.05,
      offer: 0.44,
      disc: 0.4,
      pct: 30,
      pct75: 50,
      upto: 0.66,
      mix: [{ type: "pct_off", share: 0.9 }, { type: "bogo", share: 0.1 }],
      cshare: 0.12,
      camps: [],
      events: [],
    }),
  ],
};

export const SAMPLE_ME = {
  access: true,
  email: "preview@example.com",
  brands: ["northwind-fashion", "lumen-beauty", "kestrel-sports"],
  max_brands: 5,
  alerts_enabled: true,
  event_types: ["new_campaign", "sale", "seasonal", "burst"],
  alerts: { email: true, digest: true, types: ["new_campaign", "sale", "seasonal", "burst"], webhook: null, max_per_day: 3 },
};
