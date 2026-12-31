// Market teasers (persona re-run 2026-12-29 items 7 and 9, every-persona A and D; flags MARKET_TEASERS, MARKET_FALLBACK).
// All from the public /web/explore/overview answer (one call, cached): each market card's 8 weekly index points (per
// app, against the market's usual week), its emoji and offer shares. Shares and indices only, never counts.
//   MarketTeaser   one chart for one market, shown before the free-account wall (sector gate, When signed out)
//   TrendTeaser    the 12-month market line, when the API sends one (`trend_52w` on a card or `trend`); else nothing
//   MarketFallback a thin brand: "Market view: <market> · <brand> joins as history builds (since <month>)" + the chart
import React from "react";
import { CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { box } from "./parts";
import { useExplore } from "./Sections";
import { MARKET_FALLBACK, MARKET_TEASERS, RUN4_WEB, RUN5_WEB, RUN6_WEB, SIGNED_OUT_PREVIEWS } from "../../flags.js";
import { niceIndexAxis } from "../../utils/explore";
import { listedMarketsView, marketName } from "../../utils/marketList.js";
import { evenMonthTicks, findMarketCard, gapRuns, indexDomain, lastIndex, longTrend, marketViewLabel, monthTick, monthTicks, weekChangeLine } from "../../utils/marketView.js";
import { indexVsUsual } from "../../utils/pace";

const pct = (x) => (x == null ? "–" : `${Math.round(x * 100)}%`);
const TICK = { fontSize: 12, fill: "#475569" };
const short = (iso) => {
  const t = Date.parse(`${String(iso).slice(0, 10)}T00:00:00Z`);
  return Number.isFinite(t) ? new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : String(iso);
};

// The public overview, once (useExplore caches by URL). The default look-back is the open one.
export function useMarketCard(market) {
  const state = useExplore("overview", {}, { skip: !market || market === "all" });
  const d = state.data ? listedMarketsView(state.data) : null;
  return { loading: !!state.loading, card: d ? findMarketCard(d, market, (k) => marketName(k)) : null, data: d };
}

// Run 3 items 19 + 20: the y axis is floored at 0, and weeks with no figure are a shaded, labelled "No data" band with
// a break in the line (never a line across missing months, never a zero).
function IndexLine({ rows, name, height = 160 }) {
  const gaps = gapRuns(rows);
  const monthly = RUN4_WEB && rows.length > 20;
  return (
    <div style={{ height }} role="img" aria-label={`${name}: each full week against the usual week; latest ${indexVsUsual(lastIndex(rows))}${gaps.length ? "; breaks where there is no data" : ""}`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
          <CartesianGrid stroke="#f1f5f9" vertical={false} />
          <XAxis
            dataKey="week"
            tickFormatter={monthly ? monthTick : short}
            tick={TICK}
            {...(monthly && RUN6_WEB
              ? { ticks: evenMonthTicks(rows), interval: 0 }
              : monthly ? { ticks: monthTicks(rows), interval: "preserveStartEnd", minTickGap: 6 } : { interval: "preserveStartEnd", minTickGap: 24 })}
          />
          {/* run 5 item 16: even, round ticks (utils/explore niceIndexAxis) */}
          <YAxis tick={TICK} {...(RUN5_WEB ? niceIndexAxis(rows) : { domain: indexDomain(rows, { zero: RUN4_WEB }) })} allowDecimals={false} allowDataOverflow />
          {gaps.map((g) => (
            <ReferenceArea
              key={g.from}
              x1={g.from}
              x2={g.to}
              fill="#e2e8f0"
              fillOpacity={0.6}
              ifOverflow="extendDomain"
              label={{ value: "No data", position: "insideTop", fontSize: 11, fill: "#475569" }}
            />
          ))}
          <ReferenceLine y={100} stroke="#94a3b8" strokeDasharray="3 3" />
          <Tooltip formatter={(v) => [v == null ? "No data" : indexVsUsual(v), "Pushes per app"]} labelFormatter={(w) => `Week of ${short(w)}`} />
          <Line type="monotone" dataKey="index" stroke="#be185d" strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// One market's chart before the wall. `label` is the market's name; renders nothing until the card is there.
export function MarketTeaser({ market, label, note = null }) {
  const { card } = useMarketCard(MARKET_TEASERS || MARKET_FALLBACK ? market : null);
  const rows = (card?.weekly_index || []).filter((r) => Number.isFinite(r?.index));
  if (!card || rows.length < 2) return null;
  const name = label || marketName(card.key, card.label);
  const change = weekChangeLine(card, name);
  return (
    <section className={`${box} space-y-3`} data-market-teaser={card.key}>
      <div>
        <h2 className="text-base font-semibold text-slate-900">{name}: pushes per app, week by week</h2>
        <p className="text-sm text-slate-600">Each full week against the market&apos;s usual week (dashed), last 8 weeks, Irish time.</p>
      </div>
      {note}
      <IndexLine rows={rows} name={name} />
      {change && <p className="text-base font-medium text-slate-900">{change}</p>}
      <p className="flex flex-wrap gap-x-4 text-sm text-slate-700">
        <span>Pushes with an emoji: {pct(card.emoji)}</span>
        <span>Name a price, % off or code: {pct(card.offer)}</span>
        <span className="text-slate-600">the average app</span>
      </p>
    </section>
  );
}

// The 12-month line (Daniel, every-persona D): only when the API sends at least 26 points for the market (or all
// markets). Nothing is drawn, and nothing said, otherwise.
export function TrendTeaser({ market = "all", label = "All markets" }) {
  const state = useExplore("overview", {}, { skip: !MARKET_TEASERS });
  const d = state.data;
  const card = market === "all" ? null : findMarketCard(d, market, (k) => marketName(k));
  // Run 3 item 10 (SIGNED_OUT_PREVIEWS): all markets = one 12-month card per market (each against its own usual week)
  if (market === "all" && SIGNED_OUT_PREVIEWS && !d?.trend) {
    const cards = (listedMarketsView(d)?.markets || [])
      .map((m) => ({ key: m.key, name: marketName(m.key, m.label), rows: longTrend(m.trend_52w) }))
      .filter((m) => m.rows);
    if (!cards.length) return null;
    return (
      <section className="space-y-3" data-trend-cards>
        <div>
          <h2 className="text-base font-semibold text-slate-900">The last 12 months, market by market</h2>
          <p className="text-sm text-slate-600">
            Pushes per app, each week as an index: 100 = the market&apos;s usual week of the year (dashed){RUN4_WEB ? ", axis from 0" : ""}. Shaded: no data.
          </p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((m) => (
            <li key={m.key} className={box}>
              <h3 className="text-sm font-semibold text-slate-900">{m.name}</h3>
              <IndexLine rows={m.rows} name={`${m.name}, 12 months`} height={130} />
            </li>
          ))}
        </ul>
      </section>
    );
  }
  const rows = longTrend(card ? card.trend_52w : d?.trend);
  if (!rows) return null;
  return (
    <section className={`${box} space-y-3`} data-trend-teaser>
      <div>
        <h2 className="text-base font-semibold text-slate-900">{label}: the last 12 months</h2>
        <p className="text-sm text-slate-600">
          Pushes per app, each week as an index: 100 = the usual week of the year (dashed){RUN4_WEB ? ", axis from 0. Shaded: no data" : ""}.
        </p>
      </div>
      <IndexLine rows={rows} name={`${label}, 12 months`} height={180} />
    </section>
  );
}

// A thin brand (MARKET_FALLBACK): its own short window stays where it is; this adds the market's figures under a clear
// label, instead of an empty or "not enough data" state.
export function MarketFallback({ market, brand, since }) {
  if (!MARKET_FALLBACK || !market) return null;
  const name = marketName(market, market);
  return (
    <MarketTeaser
      market={market}
      label={name}
      note={<p className="rounded-xl bg-pink-50 px-3 py-2 text-sm font-semibold text-pink-800" data-market-view>{marketViewLabel({ market: name, brand, since })}</p>}
    />
  );
}
