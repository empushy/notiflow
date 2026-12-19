// Tracker views -> export documents for POST /web/tracker/export (report export, VITE_FEATURE_TRACKER_EXPORT).
// Pure ESM, no React, so Node can import it (scripts/tracker_tools/check_export.mjs).
//
// An export document is {view, title, subtitle?, period?, sections: [{heading, note?, columns: [{key, label, unit}],
// rows: [[...]]}]}. Units: label, date, hour, share (0-1), index (100 = the series' own average), pct_off (the % off
// a push names), chars. Built from the served tracker pages (app/services/tracker_outward.py on the API), which carry
// indices and shares only: no push counts or per-day push rates, and the API's outward guard drops anything else.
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

// One brand section (a served /web/tracker/data brand page: indices and shares only, never push counts).
export function brandSections(page, { prefix = "" } = {}) {
  const days = page.days || [];
  const idx = page.per_day_index || [];
  const h = (s) => (prefix ? `${prefix}: ${s}` : s);
  const sections = [
    {
      heading: h("Cadence"),
      note: "Week index: the last 7 days against the 7 days before (100 = the same).",
      columns: [
        { key: "measure", label: "Brand", unit: "label" },
        { key: "active_share", label: "Days with a push", unit: "share" },
        { key: "week_index", label: "Week index", unit: "index" },
      ],
      rows: [[page.name, page.active_share ?? null, page.week_change == null ? null : Math.round(page.week_change * 100)]],
    },
  ];
  if (page.hour_shares?.length === 24) {
    sections.push({
      heading: h("Send hours (Irish time)"),
      note: "Share of the brand's pushes in each hour of the day.",
      columns: [
        { key: "hour", label: "Hour", unit: "hour" },
        { key: "share", label: "Share of pushes", unit: "share" },
      ],
      rows: page.hour_shares.map((v, i) => [i, v ?? 0]),
    });
  }
  if (days.length && idx.length === days.length) {
    sections.push({
      heading: h("Daily activity"),
      note: "Index: 100 = this brand's average day in the period.",
      columns: [
        { key: "day", label: "Day", unit: "date" },
        { key: "index", label: "Activity index", unit: "index" },
      ],
      rows: days.map((d, i) => [d, idx[i] ?? null]),
    });
  }
  const o = page.offers;
  if (o) {
    sections.push({
      heading: h("Offers"),
      columns: [
        { key: "measure", label: "Pushes that...", unit: "label" },
        { key: "share", label: "Share of pushes", unit: "share" },
      ],
      rows: [
        ["named a % off", o.pct_off_share ?? null],
        ["mentioned free delivery or returns", o.free_delivery_share ?? null],
        ["asked for a promo code", o.promo_code_share ?? null],
      ],
    });
    const common = (o.common_pct_off || []).filter((v) => v != null);
    if (common.length || o.max_pct_off != null) {
      sections.push({
        heading: h("% off named"),
        columns: [
          { key: "measure", label: "Measure", unit: "label" },
          { key: "pct", label: "% off", unit: "pct_off" },
        ],
        rows: [
          ...(o.max_pct_off != null ? [["Biggest % off named", o.max_pct_off]] : []),
          ...common.map((v) => ["Often named", v]),
        ],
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
