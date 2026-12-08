// Tracker views -> export documents for POST /web/tracker/export (report export, VITE_FEATURE_TRACKER_EXPORT).
// Pure ESM, no React, so Node can import it (scripts/tracker_tools/check_export.mjs).
//
// An export document is {view, title, subtitle?, period?, sections: [{heading, note?, columns: [{key, label, unit}],
// rows: [[...]]}]}. Units: label, date, hour, share (0-1), index (100 = the series' own average), rate (per day /
// per week), pct_off (the % off a push names), chars. Exports carry rates, indices and shares only: counts become
// per-day rates, shares of pushes or an index here, and the API's outward guard drops anything else it is sent.
// Not exported: push text (the live timeline), offer end dates, promo codes.

function shortDate(iso) {
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString("en-IE", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function periodText(days) {
  if (!days?.length) return "";
  return `${shortDate(days[0])} to ${shortDate(days[days.length - 1])}`;
}

const share = (part, whole) => (whole ? Math.round((part / whole) * 10000) / 10000 : null);
const round = (v, dp = 2) => (v == null || Number.isNaN(v) ? null : Math.round(v * 10 ** dp) / 10 ** dp);

// One brand section (tracker data brand_pages[slug]).
export function brandSections(page, { prefix = "" } = {}) {
  const days = page.days || [];
  const perDay = page.per_day || [];
  const total = perDay.reduce((a, b) => a + (b || 0), 0) || page.pushes || 0;
  const nDays = days.length || 1;
  const active = page.active_days ?? perDay.filter((v) => v).length;
  const mean = total / nDays;
  const h = (s) => (prefix ? `${prefix}: ${s}` : s);
  const sections = [
    {
      heading: h("Cadence"),
      columns: [
        { key: "measure", label: "Brand", unit: "label" },
        { key: "per_day", label: "Pushes per day (average)", unit: "rate" },
        { key: "per_week", label: "Pushes per week (average)", unit: "rate" },
        { key: "active_share", label: "Days with a push", unit: "share" },
      ],
      rows: [[page.name, round(mean, 2), round((total / nDays) * 7, 1), share(active, nDays)]],
    },
  ];
  if (page.hours?.length === 24) {
    const sum = page.hours.reduce((a, b) => a + (b || 0), 0);
    if (sum) {
      sections.push({
        heading: h("Send hours (Irish time)"),
        note: "Share of the brand's pushes in each hour of the day.",
        columns: [
          { key: "hour", label: "Hour", unit: "hour" },
          { key: "share", label: "Share of pushes", unit: "share" },
        ],
        rows: page.hours.map((v, i) => [i, share(v || 0, sum)]),
      });
    }
  }
  if (days.length && mean > 0) {
    sections.push({
      heading: h("Daily activity"),
      note: "Index: 100 = this brand's average day in the period.",
      columns: [
        { key: "day", label: "Day", unit: "date" },
        { key: "index", label: "Activity index", unit: "index" },
      ],
      rows: days.map((d, i) => [d, Math.round(((perDay[i] || 0) / mean) * 100)]),
    });
  }
  const o = page.offers;
  if (o && total) {
    sections.push({
      heading: h("Offers"),
      columns: [
        { key: "measure", label: "Pushes that...", unit: "label" },
        { key: "share", label: "Share of pushes", unit: "share" },
      ],
      rows: [
        ["named a % off", share(o.with_pct_off || 0, total)],
        ["mentioned free delivery or returns", share(o.free_delivery || 0, total)],
        ["asked for a promo code", share(o.promo_code || 0, total)],
      ],
    });
    if (o.top_pct_off?.length && o.with_pct_off) {
      sections.push({
        heading: h("Most used % off"),
        columns: [
          { key: "pct", label: "% off named", unit: "pct_off" },
          { key: "share", label: "Share of % off pushes", unit: "share" },
        ],
        rows: o.top_pct_off.map((x) => [x.pct, share(x.pushes, o.with_pct_off)]),
      });
    }
  }
  const w = page.offers_week;
  if (w) {
    const lw = w.vs_last_week || {};
    sections.push({
      heading: h("Offers in the last 7 days"),
      columns: [
        { key: "measure", label: "Measure", unit: "label" },
        { key: "this_week", label: "Last 7 days", unit: "share" },
        { key: "week_before", label: "The 7 days before", unit: "share" },
      ],
      rows: [
        ["Pushes naming an offer", w.offer_share ?? null, lw.offer_share ?? null],
        ["Days with an offer", share(w.days_with_offer || 0, 7), null],
      ],
    });
    if (w.depth_median != null || lw.depth_median != null) {
      sections.push({
        heading: h("Median % off named"),
        columns: [
          { key: "measure", label: "Measure", unit: "label" },
          { key: "this_week", label: "Last 7 days", unit: "pct_off" },
          { key: "week_before", label: "The 7 days before", unit: "pct_off" },
        ],
        rows: [["Median % off", w.depth_median ?? null, lw.depth_median ?? null]],
      });
    }
    if (w.offers?.length) {
      sections.push({
        heading: h("Offers named in the last 7 days"),
        columns: [
          { key: "offer", label: "Offer", unit: "label" },
          { key: "first_seen", label: "First named", unit: "label" }, // display text, e.g. "Sun 22 Nov"
          { key: "days_share", label: "Share of the 7 days", unit: "share" },
        ],
        rows: w.offers.map((x) => [x.label, x.first_seen || null, share(x.days_named || 0, 7)]),
      });
    }
  }
  return sections;
}

export function brandExportDoc(page) {
  return {
    view: `brand-${page.slug || "brand"}`,
    title: `${page.name}: last ${page.days?.length || 30} days`,
    subtitle: page.category || "",
    period: periodText(page.days),
    sections: brandSections(page),
  };
}

// Alerts list (GET /web/tracker/alerts body).
export function alertsSections(body) {
  const alerts = body?.alerts || [];
  if (!alerts.length) return [];
  return [
    {
      heading: "Changes in how your brands send",
      note: "Each brand is compared with its own recent weeks.",
      columns: [{ key: "alert", label: "Alert", unit: "label" }],
      rows: alerts.map((a) => [a.headline]),
    },
  ];
}

// The whole tracker view: alerts, then each picked brand in pick order.
export function trackerExportDoc({ pages = {}, picks = [], alerts = null }) {
  const shown = picks.filter((s) => pages[s]);
  const names = shown.map((s) => pages[s].name);
  const days = shown.length ? pages[shown[0]].days : [];
  return {
    view: "tracker",
    title: names.length ? `Your tracker: ${names.join(", ")}` : "Your tracker",
    period: periodText(days),
    sections: [
      ...alertsSections(alerts),
      ...shown.flatMap((s) => brandSections(pages[s], { prefix: shown.length > 1 ? pages[s].name : "" })),
    ],
  };
}
