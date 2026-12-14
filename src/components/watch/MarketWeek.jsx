// "This week in your market": the first thing on the signed-in Watch home (Kieran 2026-12-14). One headline sentence
// (the latest week against the market's usual week), the 8-week line, three figures against all markets, and the
// market's "what changed" finding when there is one. Existing Explore aggregates only; shares and indices only.
// The market is picked with a plain select and remembered in this browser.
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { Spark, Tile } from "../explore/parts";
import { useExplore } from "../explore/Sections";
import { API_URL } from "../../flags.js";
import { WEEKDAYS, hh, loadMeta, marketNoun, pct, writeFilters } from "../../utils/explore";
import { MARKET_KEY, headline, homeMarkets, pickWindow, weekSummary } from "../../utils/marketWeek";

const stored = () => {
  try {
    return localStorage.getItem(MARKET_KEY) || "";
  } catch {
    return "";
  }
};

function Body({ meta, market }) {
  const win = pickWindow(meta, market);
  const ov = useExplore("overview", { window: win }, { auth: true });
  const ov8 = useExplore("overview", { window: meta.default_window || "8w" });
  const when = useExplore("when", { market, window: win }, { auth: true });
  if (ov.loading || ov8.loading) return <p className="text-sm text-slate-600">Loading the week…</p>;
  if (ov.error && ov8.error) return <p className="text-sm text-slate-700">The market figures are being rebuilt. Please look again in a moment.</p>;
  const overview = ov.data || ov8.data;
  const s = weekSummary({ meta, overview, when: when.data || null, market });
  if (!s) return <p className="text-sm text-slate-700">No figures for this market this week. Pick another market.</p>;
  const line = (ov8.data?.markets || []).find((m) => m.key === market)?.weekly_index || s.weekly;
  const noun = marketNoun(s.label);
  const peak = s.peak
    ? { value: hh(s.peak.hour), foot: s.peak.clear ? "Irish time" : `no hour leads clearly; busiest square ${WEEKDAYS[s.peak.weekday] || ""}` }
    : null;
  const q = writeFilters({ market, window: meta.default_window || "8w", compare: true, brand: "" }, meta);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="max-w-2xl text-lg leading-snug text-slate-900">{headline(s)}</p>
        {line?.length ? (
          <div className="text-right">
            <Spark rows={line} label={`${s.label}: weekly index, usual week 100`} />
            <p className="text-xs text-slate-600">Last 8 weeks, usual week = 100</p>
          </div>
        ) : null}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {s.offer && (
          <Tile label="Pushes naming a price, % off or code" value={pct(s.offer.value)} foot={s.offer.all != null ? `All markets ${pct(s.offer.all)}` : null} />
        )}
        {s.emoji && <Tile label="Pushes with an emoji" value={pct(s.emoji.value)} foot={s.emoji.all != null ? `All markets ${pct(s.emoji.all)}` : null} />}
        {peak && <Tile label="Busiest hour to push" value={peak.value} foot={peak.foot} />}
      </div>
      {s.finding && (
        <p className="rounded-xl border-l-4 border-pink-700 bg-pink-50/60 px-4 py-3 text-base text-slate-900">
          <span className="mr-2 text-xs font-bold uppercase tracking-wider text-pink-800">What changed</span>
          {s.finding}
        </p>
      )}
      <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <Link to={`/explore/when${q}`} className="font-semibold text-pink-700 hover:underline">When {noun} push&nbsp;→</Link>
        <Link to={`/explore/rankings${q}`} className="font-semibold text-pink-700 hover:underline">Top brands in {s.label.toLowerCase()}&nbsp;→</Link>
        <Link to={`/explore${q}`} className="font-semibold text-pink-700 hover:underline">Every market&nbsp;→</Link>
      </p>
    </div>
  );
}

export default function MarketWeek({ defaultMarket = "" }) {
  const [meta, setMeta] = useState(null);
  const [failed, setFailed] = useState(false);
  const [market, setMarket] = useState(stored);
  useEffect(() => {
    let live = true;
    loadMeta(API_URL).then((m) => live && setMeta(m), () => live && setFailed(true));
    return () => {
      live = false;
    };
  }, []);
  if (failed) return null;
  const markets = meta ? homeMarkets(meta) : [];
  const pick = markets.some((m) => m.key === market) ? market : markets.some((m) => m.key === defaultMarket) ? defaultMarket : markets.find((m) => m.key === "retail")?.key || markets[0]?.key;
  const choose = (k) => {
    setMarket(k);
    try {
      localStorage.setItem(MARKET_KEY, k);
    } catch {
      /* private mode */
    }
  };
  return (
    <section aria-labelledby="mw-h" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 id="mw-h" className="text-lg font-semibold text-slate-900">This week in</h2>
        {meta ? (
          <label className="inline-flex items-center">
            <span className="sr-only">Your market</span>
            <select
              value={pick || ""}
              onChange={(e) => choose(e.target.value)}
              className="min-h-[40px] rounded-lg border-slate-300 py-1.5 pl-3 pr-9 text-base font-semibold text-pink-800 focus:border-pink-700 focus:ring-pink-700"
            >
              {markets.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {meta?.data_to ? (
          <span className="text-sm text-slate-600 sm:ml-auto">
            Figures to {new Date(`${meta.data_to}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}
          </span>
        ) : null}
      </div>
      {meta && pick ? <Body meta={meta} market={pick} /> : <p className="text-sm text-slate-600">Loading the week…</p>}
    </section>
  );
}
