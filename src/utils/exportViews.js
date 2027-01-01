// Tables for the CSV export of each chart and table view (utils/csvExport.js; VITE_FEATURE_CSV_EXPORT, default off).
// Each builder takes the data the view already rendered and returns { name, title, perBrand?, columns, rows } with the
// cells formatted exactly as the view prints them. Per-brand tables (a brand strip, compare, rankings, a Watchlist
// brand page, the email brand view) set perBrand: they are never exported signed out. Columns that put one brand
// next to an aggregate set perApp: dropped signed out.
import { BRAND_METRICS, VOLUME_KEYS, WEEKDAYS, hh, pct, rankValue } from "./explore.js";
import { RUN8_WEB } from "../flags.js";
import { HEAT_WORDS } from "./vizInsights.js";
import { indexVsUsual, signedPct } from "./pace.js";

// The Watchlist page never prints a bare index (decision 47): against the market "+12%" / "About the same".
const vsMarket = (v) => (Math.abs(v - 100) <= 3 ? "About the same" : signedPct(Math.round(v - 100)));

const shown = (v) => (v == null || v === "–" ? "" : v);
const col = (key, label, desc, extra = {}) => ({ key, label, desc, ...extra });
const DIRECTIONAL = "Each app counts equally.";

// ------------------------------------------------------------------ Explore > Overview
export function overviewTiles(d, { yago = false, marketName = "", mk = null, brandName = "", BF = null } = {}) {
  const t = d?.tiles || {};
  const ph = t.peak_hour || {};
  const rows = [
    { measure: "Busiest hour (Irish time)", value: ph.holds ? hh(ph.value) : "No single hour leads", year_ago: yago && ph.year_ago_holds ? hh(ph.year_ago) : "",
      market: mk ? shown(hh(mk.peak_hour)) : "", brand: BF ? shown(hh(BF.peak_hour)) : "" },
    ...[["emoji", "Pushes with an emoji"], ["offer", "Name a price, % off or code"], ["question", "Pushes asking a question"]].map(([k, label]) => ({
      measure: label, value: shown(pct(t[k]?.value)), year_ago: yago ? shown(pct(t[k]?.year_ago)) : "",
      market: mk ? shown(pct(mk[k])) : "", brand: BF ? shown(pct(BF[k])) : "",
    })),
  ];
  const columns = [
    col("measure", "Measure", "What the figure describes."),
    col("value", "The average app", `All markets, the look-back picked on the page. ${DIRECTIONAL}`),
    ...(yago ? [col("year_ago", "A year ago", "The same weeks one year earlier.")] : []),
    ...(mk ? [col("market", marketName || "Picked market", "The market picked in the filters.")] : []),
    ...(BF ? [col("brand", brandName || "Picked brand", "The brand picked in the filters.", { perApp: true })] : []),
  ];
  return { name: "explore-overview", title: "The average app", columns, rows };
}

export function overviewMarkets(d) {
  const rows = (d?.markets || []).map((m) => ({ market: m.label, peak: m.peak_hour != null ? hh(m.peak_hour) : "", emoji: shown(pct(m.emoji)), offer: shown(pct(m.offer)) }));
  return {
    name: "explore-markets", title: "Market by market",
    columns: [
      col("market", "Market", "App market (sector)."),
      col("peak", "Peak hour", "The market's busiest hour, Irish time; empty when no hour leads clearly."),
      col("emoji", "Emoji", "Share of pushes with an emoji."),
      col("offer", "Price or % off", "Share of pushes that name a price, % off or code."),
    ],
    rows,
  };
}

// ------------------------------------------------------------------ Explore > When
export function whenHeat(L, title = "Share of pushes by hour and weekday") {
  const rows = [];
  (L?.bins || []).forEach((row, d) => row.forEach((b, h) => rows.push({ day: WEEKDAYS[d], hour: hh(h), level: HEAT_WORDS[b] || HEAT_WORDS[0] })));
  return {
    name: "explore-when-heatmap", title,
    columns: [
      col("day", "Weekday", "Day of the week, Irish time."),
      col("hour", "Hour", "Hour of the day, Irish time (10:00 = 10:00 to 10:59)."),
      col("level", "How busy", `The square's shade on the map: ${HEAT_WORDS.join(", ")}.`),
    ],
    rows,
  };
}

export function whenWeekday(L, { tick = null, tickLabel = "" } = {}) {
  const rows = (L?.weekday || []).map((v, i) => ({ day: WEEKDAYS[i], share: shown(pct(v)), tick: tick ? shown(pct(tick[i])) : "" }));
  return {
    name: "explore-when-weekday", title: "Share of the week by day",
    columns: [
      col("day", "Weekday", "Day of the week, Irish time."),
      col("share", "Share of the week", "Share of the week's pushes sent on that day."),
      ...(tick ? [col("tick", tickLabel || "Comparison", "The tick on the bar: the same weeks last year, or all markets.")] : []),
    ],
    rows,
  };
}

export function whenTiles(L, { Y = null, BF = null, brandName = "" } = {}) {
  const rate = (v) => (v == null ? "" : Number(v).toFixed(2));
  const rows = [
    { measure: "Pushes per app per day", value: rate(L?.cadence), year_ago: Y ? rate(Y.cadence) : "", brand: BF && !(RUN8_WEB && VOLUME_KEYS.includes("per_day")) ? shown(BF.per_day == null ? "" : Number(BF.per_day).toFixed(2)) : "" },
    { measure: "Typical length (characters)", value: shown(L?.chars), year_ago: Y ? shown(Y.chars) : "", brand: BF ? shown(BF.chars) : "" },
    { measure: "Late-night share (23:00 to 06:59)", value: shown(pct(L?.quiet_share)), year_ago: Y ? shown(pct(Y.quiet_share)) : "", brand: BF ? shown(pct(BF.quiet_share)) : "" },
  ];
  return {
    name: "explore-when-figures", title: "When: median app figures",
    columns: [
      col("measure", "Measure", "What the figure describes."),
      col("value", "Median app", "The median app in the picked market and look-back."),
      ...(Y ? [col("year_ago", "A year ago", "The same weeks one year earlier.")] : []),
      ...(BF ? [col("brand", brandName || "Picked brand", "The brand picked in the filters.", { perApp: true })] : []),
    ],
    rows,
  };
}

// ------------------------------------------------------------------ Explore > Tone
export function toneFamilies(L, { Y = null, BT = null, brandName = "" } = {}) {
  const rows = (L?.families || []).map((f) => ({ family: f.label, share: shown(pct(f.share)), year_ago: Y ? shown(pct(Y[f.key])) : "", brand: BT ? shown(pct(BT[f.key])) : "" }));
  return {
    name: "explore-tone", title: "Leading tone, share of pushes",
    columns: [
      col("family", "Tone family", "Leading tone of a push, read from its wording by a model, grouped in five families."),
      col("share", "Share of pushes", `Share of pushes whose leading tone is in this family. ${DIRECTIONAL}`),
      ...(Y ? [col("year_ago", "A year ago", "The same weeks one year earlier (a different labelling run: a rough guide).")] : []),
      ...(BT ? [col("brand", brandName || "Picked brand", "The picked brand's share (free: its leading three, nearest 5 points).", { perApp: true })] : []),
    ],
    rows,
  };
}

export function toneWeekly(L) {
  const fams = L?.families || [];
  const rows = (L?.weekly || []).map((r) => ({ week: r.week, ...Object.fromEntries(fams.map((f) => [f.key, r.shares ? shown(pct(r.shares[f.key])) : ""])) }));
  return {
    name: "explore-tone-weekly", title: "Leading tone by week",
    columns: [col("week", "Week starting", "Monday of the week (YYYY-MM-DD)."), ...fams.map((f) => col(f.key, f.label, `Share of the week's pushes in ${f.label.toLowerCase()}; empty when the week has no figure.`))],
    rows,
  };
}

// ------------------------------------------------------------------ Explore > brands (signed in only)
export function brandStrip(d, familyLabel = (k) => k) {
  const F = d?.figures || {};
  const M = d?.market?.figures || {};
  if (F.withheld) return null;
  const rows = BRAND_METRICS.map(([k, label, fmt]) => ({ measure: label, brand: shown(fmt(F[k])), market: M.withheld ? "" : shown(fmt(M[k])) }));
  Object.keys(F.tone || {}).forEach((k) => rows.push({ measure: `Tone: ${familyLabel(k).toLowerCase()}`, brand: shown(pct(F.tone[k])), market: shown(pct(M.tone?.[k])) }));
  return {
    name: `brand-${d?.brand?.key || "brand"}`, title: `${d?.brand?.name || "Brand"} against its market`, perBrand: true,
    columns: [
      col("measure", "Measure", "What the figure describes."),
      col("brand", d?.brand?.name || "Brand", "The brand, in the look-back picked on the page."),
      col("market", "Average brand", "The average brand in the brand's market."),
    ],
    rows,
  };
}

export function compareTable(rows, familyLabel = (k) => k, families = []) {
  if (!rows?.length) return null;
  const market = rows[0].market || {};
  const cols = [...rows.map((r) => ({ key: r.brand.key, name: r.brand.name, F: r.figures || {}, ramp: r.ramp })),
    { key: "_market", name: market.key === "all" ? "Average brand" : `Average ${String(market.label || "").toLowerCase()} brand`, F: market.figures || {}, avg: true }];
  const out = BRAND_METRICS.map(([k, label, fmt]) => ({ measure: label, ...Object.fromEntries(cols.map((c) => [c.key, c.F.withheld ? "" : shown(fmt(c.F[k]))])) }));
  out.push({ measure: "First Black Friday or Christmas wording", ...Object.fromEntries(cols.map((c) => [c.key, c.avg || !c.ramp ? "" : rankValue("date", { value: c.ramp.date, by: c.ramp.by })])) });
  families.forEach((k) => out.push({ measure: `Tone: ${familyLabel(k).toLowerCase()}`, ...Object.fromEntries(cols.map((c) => [c.key, shown(pct(c.F.tone?.[k]))])) }));
  return {
    name: "explore-compare", title: "Brands compared", perBrand: true,
    columns: [col("measure", "Measure", "What the figure describes."), ...cols.map((c) => col(c.key, c.name, c.avg ? "The average brand in the market." : "The brand, in the look-back picked on the page."))],
    rows: out,
  };
}

export function rankingsTable(defs, tables, brands, shownRows, bandText = {}) {
  const out = [];
  defs.forEach((def) => {
    const t = tables?.[def.key];
    if (!t || t.withheld) return;
    shownRows(t).forEach((r) => out.push({ ranking: def.label, place: String(r.rank), joint: r.tied ? "yes" : "", brand: brands?.[r.key]?.name || r.key, value: shown(rankValue(def.unit, r)) }));
    (t.mine || []).forEach((r) => out.push({ ranking: def.label, place: bandText[r.band] || "", joint: "", brand: brands?.[r.key]?.name || r.key, value: shown(rankValue(def.unit, r)) }));
  });
  return {
    name: "explore-rankings", title: "Rankings", perBrand: true,
    columns: [
      col("ranking", "Ranking", "Which ranking the row belongs to."),
      col("place", "Place", "Place in the ranking as shown (your own brands: their band, top quarter, middle half or bottom quarter)."),
      col("joint", "Joint", "yes when the place is shared."),
      col("brand", "Brand", "Brand (one app, or one site for web push)."),
      col("value", "Value", "The figure the ranking orders by, as shown."),
    ],
    rows: out,
  };
}

// ------------------------------------------------------------------ Explore > Email (any detail view)
// Every list of { label, share } in the view's data becomes rows (section, row, share); the brand view is per brand.
export function emailView(slug, d, { title = "", share = (v) => pct(v) } = {}) {
  if (!d) return null;
  if (slug === "brands") {
    const labels = Object.fromEntries((d.metrics || []).map((m) => [m.key, m.label]));
    const rows = [];
    (d.brands || []).forEach((b) => (b.figures || []).forEach((f) => rows.push({ brand: b.brand, market: b.market, measure: labels[f.key] || f.key, value: shown(share(f.value)) })));
    return {
      name: "email-brands", title: title || "Your brands' emails", perBrand: true,
      columns: [col("brand", "Brand", "A Watchlist or starred brand."), col("market", "Market", "Country market of the brand's emails."),
        col("measure", "Measure", "What the figure describes."), col("value", "Value", "The brand's figure, as shown.")],
      rows,
    };
  }
  const rows = [];
  const walk = (v, path) => {
    if (Array.isArray(v)) {
      if (v.length && v.every((x) => x && typeof x === "object" && "share" in x && (x.label || x.key))) {
        v.forEach((x) => rows.push({ section: path.join(" / "), row: x.label || x.key, share: shown(share(x.share)) }));
        return;
      }
      v.forEach((x) => {
        if (x && typeof x === "object") walk(x, [...path, x.title || x.label || x.market || x.category || ""].filter(Boolean));
      });
    } else if (v && typeof v === "object") {
      Object.entries(v).forEach(([k, x]) => {
        if (k === "filters" || k === "brands") return;
        walk(x, Array.isArray(x) ? [...path, k] : path);
      });
    }
  };
  walk(d, []);
  return {
    name: `email-${slug}`, title: title || `Email: ${slug}`,
    columns: [col("section", "Section", "The card and list the row sits in on the page."), col("row", "Row", "The bar's label."),
      col("share", "Share", "The bar's share as shown (each brand counts once).")],
    rows,
  };
}

// ------------------------------------------------------------------ Watchlist brand page (signed in, paid)
export function watchBrand(p, { hourLabel = hh } = {}) {
  if (!p) return null;
  const c = p.cadence || {};
  const o = p.offers || {};
  const m = p.market_compare || {};
  const rows = [
    { section: "Send cadence", measure: "Vs the market's median brand", brand: Number.isFinite(c.index_vs_market) ? vsMarket(c.index_vs_market) : "", market: "" },
    { section: "Send cadence", measure: "Days with a push", brand: shown(pct(c.active_day_share)), market: "" },
    ...(c.weekly_index || []).filter((w) => Number.isFinite(w.index)).map((w) => ({ section: "Weekly send rate", measure: `Week of ${w.week_start}`, brand: indexVsUsual(w.index), market: "" })),
    ...(o.enough_data ? [
      { section: "Offer depth", measure: "Pushes naming an offer", brand: shown(pct(o.offer_share)), market: "" },
      { section: "Offer depth", measure: "Median % off named", brand: o.pct_off_median ? `${Math.round(o.pct_off_median)}%` : "", market: m.offer_depth_median_pct ? `${Math.round(m.offer_depth_median_pct)}%` : "" },
      ...(o.type_mix || []).map((t) => ({ section: "Offer mix", measure: t.type, brand: shown(pct(t.share)), market: "" })),
    ] : []),
    { section: "Send hours", measure: "Busiest hour", brand: shown(hourLabel(c.peak_hour)), market: shown(hourLabel(m.peak_hour)) },
    { section: "Send hours", measure: "Late-night share (23:00 to 06:59)", brand: shown(pct(c.quiet_share)), market: m.quiet_share != null ? shown(pct(m.quiet_share)) : "" },
    ...(c.busiest_hours || []).map((h) => ({ section: "Share of pushes by hour", measure: hh(h.hour), brand: shown(pct(h.share)), market: "" })),
  ];
  return {
    name: `watchlist-${p.slug || "brand"}`, title: `${p.name}: Watchlist page`, perBrand: true,
    columns: [
      col("section", "Section", "The card on the brand page."),
      col("measure", "Measure", "What the figure describes. Times are Irish time."),
      col("brand", p.name || "Brand", "The brand's figure as shown (send rates against its own usual week or the market median brand)."),
      col("market", `${p.market_label || "Market"} (median brand)`, "The market's median brand, where the page shows it."),
    ],
    rows,
  };
}
