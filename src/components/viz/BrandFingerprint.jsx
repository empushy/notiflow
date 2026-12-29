// Brand fingerprint (feat/dashboard-wow, 2026-12-19): the brand page's answer to "how does this rival push?", set
// against its own market. One call, GET /web/explore/brand?brand=<key> (shares only; the server decides the tier:
// free gets the leading three tone families to the nearest 5 points). Three small views, one caption each:
//   tone mix      brand vs market, 100% bars (ToneMix)
//   week shape    share of the week by day, brand bars with the market as a tick
//   message mix   offers, emoji, questions, late-night sends: brand bar, market tick
// and the next steps that keep the brand and its market in the URL (When, Compare, Rankings, Search).
// A brand without Explore figures (thin in the window, or not listed) renders nothing.
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import ToneMix from "./ToneMix";
import { Meter } from "../explore/parts";
import { useExplore } from "../explore/Sections";
import { API_URL } from "../../flags.js";
import { WEEKDAYS, WINDOW_LABEL, loadMeta, pct, writeFilters } from "../../utils/explore";
import { dateSpan } from "../../utils/pace";
import { fingerprintLines } from "../../utils/vizInsights";
import { possessive } from "../../utils/marketView.js";

function WeekShape({ brand, market, name, marketName }) {
  const top = Math.max(...brand, ...market) * 1.1;
  const summary = WEEKDAYS.map((d, i) => `${d} ${pct(brand[i])} (market ${pct(market[i])})`).join(", ");
  return (
    <figure>
      <div className="flex h-28 items-end gap-1.5" role="img" aria-label={`Share of ${possessive(name)} week by day: ${summary}.`}>
        {WEEKDAYS.map((d, i) => (
          <div key={d} className="relative flex h-full flex-1 flex-col justify-end" title={`${d}: ${name} ${pct(brand[i])}, ${marketName} ${pct(market[i])}`}>
            <span className="block rounded-t-[4px] bg-pink-700" style={{ height: `${(brand[i] / top) * 100}%` }} />
            <span className="absolute left-0 right-0 h-0.5 bg-slate-900" style={{ bottom: `${(market[i] / top) * 100}%` }} aria-hidden="true" />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1.5 text-xs text-slate-600" aria-hidden="true">
        {WEEKDAYS.map((d) => (
          <span key={d} className="flex-1 text-center">{d}</span>
        ))}
      </div>
    </figure>
  );
}

const MIX = [
  ["offer", "Name a price, % off or code"],
  ["emoji", "Use an emoji"],
  ["question", "Ask a question"],
  ["quiet_share", "Late-night share (23:00 to 06:59)"],
];

export default function BrandFingerprint({ brandKey }) {
  const state = useExplore("brand", { brand: brandKey }, { auth: true, skip: !brandKey });
  const [meta, setMeta] = useState(null);
  useEffect(() => {
    let live = true;
    loadMeta(API_URL).then((m) => live && setMeta(m), () => {});
    return () => {
      live = false;
    };
  }, []);
  const d = state.data;
  if (!d || !d.figures || d.figures.withheld || !d.brand) return null;
  const F = d.figures;
  const M = d.market?.figures || {};
  const name = d.brand.name;
  const mLabel = d.market?.label || "its market";
  const marketName = `Average ${mLabel.toLowerCase()} brand`;
  const lines = fingerprintLines({ name, figures: F, market: d.market });
  const span = meta?.windows?.[d.window];
  const scope = `${WINDOW_LABEL[d.window] || "Last 8 weeks"}${span?.from && span?.to ? `, ${dateSpan(span.from, span.to)}` : ""}`;
  const q = (extra) => writeFilters({ market: d.market?.key || "all", window: d.window, compare: true, brand: "", ...extra }, meta);
  const mixRows = MIX.filter(([k]) => Number.isFinite(F[k]));
  const mixTop = Math.max(...mixRows.flatMap(([k]) => [F[k], M[k] || 0]), 0.1) * 1.1;
  const hasWeek = Array.isArray(F.weekday) && F.weekday.length === 7 && Array.isArray(M.weekday) && M.weekday.length === 7;
  const hasTone = F.tone && Object.keys(F.tone).length > 0;
  return (
    <section aria-labelledby="fp-h" className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
      <header className="space-y-1">
        <h2 id="fp-h" className="text-lg font-semibold text-slate-900">How {name} pushes, against its market</h2>
        <p className="text-sm text-slate-600">{scope} · against the {marketName.toLowerCase()} · shares of pushes, Irish time</p>
      </header>
      {lines.length > 0 && (
        <div className="max-w-3xl space-y-1">
          <p className="text-lg leading-snug text-slate-950">{lines[0]}</p>
          {lines.slice(1).map((l) => (
            <p key={l} className="text-base text-slate-700">{l}</p>
          ))}
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        {hasTone && (
          <div className="space-y-2">
            <h3 className="font-semibold text-slate-900">Tone mix</h3>
            <ToneMix
              caption={`Tone mix: ${name} against the ${marketName.toLowerCase()}`}
              rows={[
                { label: name, short: name, tone: F.tone, strong: true },
                { label: "Its market", short: "Its market", tone: M.tone },
              ]}
            />
            {d.tier !== "paid" && (
              <p className="text-sm text-slate-600">
                Leading three tones, to the nearest 5 points. The full mix comes with{" "}
                <Link to="/pricing" className="font-semibold text-pink-700 hover:underline">Watchlist</Link>.
              </p>
            )}
          </div>
        )}
        <div className="space-y-5">
          {hasWeek && (
            <div className="space-y-2">
              <h3 className="font-semibold text-slate-900">Week shape</h3>
              <p className="text-sm text-slate-600">
                <span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-pink-700 align-[-1px]" aria-hidden="true" />
                {name}
                <span className="ml-3 mr-1 inline-block h-0.5 w-3 bg-slate-900 align-middle" aria-hidden="true" />
                its market
              </p>
              <WeekShape brand={F.weekday} market={M.weekday} name={name} marketName={marketName.toLowerCase()} />
            </div>
          )}
          {mixRows.length > 0 && (
            <div className="space-y-1">
              <h3 className="font-semibold text-slate-900">Message mix</h3>
              <p className="text-sm text-slate-600">bar: {name} · tick: its market</p>
              <ul>
                {mixRows.map(([k, l]) => (
                  <Meter key={k} label={l} value={F[k]} tick={M[k]} max={mixTop} valueText={pct(F[k])} markText={M[k] != null ? `market ${pct(M[k])}` : undefined} />
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
      <nav aria-label={`More on ${name}`} className="flex flex-wrap gap-2 border-t border-slate-200 pt-4">
        <Link to={`/explore/when${q({ brand: d.brand.key })}`} className={CHIP}>When {name} pushes vs its market</Link>
        <Link to={`/explore/compare${q({ market: "all" })}${q({ market: "all" }) ? "&" : "?"}brands=${encodeURIComponent(d.brand.key)}`} className={CHIP}>Compare with a rival</Link>
        <Link to={`/explore/rankings${q()}`} className={CHIP}>Top brands in {mLabel.toLowerCase()}</Link>
        <Link to={`/explore/tone${q({ brand: d.brand.key })}`} className={CHIP}>Its tone against the market</Link>
      </nav>
    </section>
  );
}

const CHIP =
  "inline-flex min-h-[44px] items-center rounded-full border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 hover:border-pink-700 hover:text-pink-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-700";
