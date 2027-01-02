// Explore step 3 (decisions 34 + 35, 2026-12-10): one brand over its market, brand vs brand, and ranked tables per
// market. Every figure is pre-built (hub build_explore.py -> /web/explore/brand, /compare, /rankings); the tier is
// decided on the server: free and signed-out get each ranking's top 3 and compare 2 brands, Watchlist gets a top 10
// plus its own brands as bands, more brands and the CSV export. Rates and shares only, never counts. A brand the API
// withholds in the window is dropped without a note (audit 2026-12-29 signed-in row 4: no threshold, no withheld wording).
import React, { useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { Link, useSearchParams } from "react-router-dom";

import BrandCombobox from "../ui/BrandCombobox";
import { btn } from "../ui/tokens";
import { API_URL, CSV_EXPORT } from "../../flags.js";
import { BRAND_METRICS, WINDOW_LABEL, outwardRankingDefs, cardScope, compareKeys, downloadRankingsCsv, marketLabel, pct, rankPlace, rankValue, shownRankRows, writeFilters } from "../../utils/explore";
import { Caveat, Loadable, SectionHead, channelParam, useExplore } from "./Sections";
import { Meter, box } from "./parts";
import ToneMix from "../viz/ToneMix";
import CsvExport from "../ui/CsvExport";
import { brandStrip, compareTable, rankingsTable } from "../../utils/exportViews.js";
import { PLAN_LIMITS, numberWord } from "../../constants.js";
import { useStarred } from "../watch/useStarred";
import { LoadingState } from "../ui/States";
import { CSV_TIERS } from "../../utils/pricingPlans.js";
import { brandMarketLine, possessive } from "../../utils/marketView.js";
import { GAPS_WEB, MARKET_FALLBACK, RUN8_WEB, TONE_HELD } from "../../flags.js";
import { longMark } from "../../redesign/run9.js";
import InferredChip from "./InferredChip";

// One neutral line for a brand with no figure in the window: no threshold, no withheld wording.
export const QUIET_BRAND = "Pick a brand with more activity in this window.";
const COMPARE_LIMIT_LINE = `Free accounts compare ${numberWord(PLAN_LIMITS.freeCompare)} brands at a time. Watchlist compares up to ${numberWord(PLAN_LIMITS.watchlistCompare)}`;

export function BrandIcon({ src, name, size = "h-8 w-8" }) {
  const [bad, setBad] = useState(false);
  if (!src || bad)
    return (
      <span className={`${size} inline-flex flex-none items-center justify-center rounded-lg bg-pink-100 text-sm font-bold text-pink-800`} aria-hidden="true">
        {(name || "?").trim().charAt(0).toUpperCase()}
      </span>
    );
  return (
    <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)}
      className={`${size} flex-none rounded-lg border border-slate-200 bg-white object-cover`} />
  );
}

const Upgrade = ({ children }) => (
  <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-pink-300 bg-pink-50 p-3 text-sm text-slate-800">
    <span>{children}</span>
    <Link to="/pricing" className={`${btn.link} inline-flex min-h-[44px] items-center`}>See plans&nbsp;→</Link>
  </div>
);

function familyLabel(meta, k) {
  return (meta?.families || []).find((f) => f.key === k)?.label || k;
}

// ------------------------------------------------------------------ one brand over its market (filter bar overlay)
// `state` is the one /brand call made in Explore.jsx (the cards below share it); `scope` its scope line.
export function BrandStrip({ meta, filters, state, scope }) {
  if (!filters.brand || state.skipped) return null;
  return (
    <Loadable state={state}>
      {(d) => {
        const b = d.brand;
        const F = d.figures || {};
        const M = d.market?.figures || {};
        const mName = d.market?.key === "all" ? "the average brand" : `the average ${d.market.label.toLowerCase()} brand`;
        // every-persona A (MARKET_FALLBACK): a thin brand shows its market's figures under a clear label, never the
        // quiet-brand line where a market view exists
        const mvLine = MARKET_FALLBACK ? brandMarketLine(d) : "";
        const useMarket = !!mvLine && F.withheld && !M.withheld;
        const G = useMarket ? M : F;
        return (
          <section className={`${box} space-y-3 border-pink-200`} aria-labelledby="ex-brand">
            <div className="flex items-center gap-3">
              <BrandIcon src={b.icon} name={b.name} />
              <div>
                <h2 id="ex-brand" className="text-lg font-semibold text-slate-900">{b.name}</h2>
                <p className="text-sm max-sm:text-base text-slate-600">
                  {scope || WINDOW_LABEL[filters.window]} · tick: {mName}
                </p>
              </div>
            </div>
            {mvLine && <p className="rounded-xl bg-pink-50 px-3 py-2 text-sm font-semibold text-pink-800" data-market-view>{mvLine}</p>}
            {F.withheld && !useMarket ? (
              <p className="rounded-xl bg-slate-50 p-3 text-sm max-sm:text-base text-slate-700">{QUIET_BRAND}</p>
            ) : (
              <>
                <ul className="grid gap-x-8 md:grid-cols-2">
                  {BRAND_METRICS.map(([k, label, fmt, kind]) =>
                    kind === "share" ? (
                      <Meter key={k} label={label} value={G[k] || 0} tick={M.withheld || useMarket ? null : M[k]} max={1} valueText={fmt(G[k])} />
                    ) : (
                      <li key={k} className="grid grid-cols-[minmax(4.5rem,9rem)_1fr_auto] items-center gap-3 py-1.5 text-sm">
                        <span className="text-slate-800">{label}</span>
                        <span className="text-slate-600">{M.withheld || M[k] == null || useMarket ? "" : `average ${fmt(M[k])}`}</span>
                        <span className="text-right font-semibold tabular-nums text-slate-900">{fmt(G[k])}</span>
                      </li>
                    ),
                  )}
                </ul>
                {!TONE_HELD && F.tone && (
                  <div>
                    <h3 className="pt-1 text-sm font-semibold text-slate-900">
                      Tone{d.tier === "paid" ? "" : " (preview: three leading families, nearest 5 points)"}
                    </h3>
                    <ul className="grid gap-x-8 md:grid-cols-2">
                      {Object.keys(F.tone).sort((a, b) => F.tone[b] - F.tone[a]).map((k) => (
                        <Meter key={k} label={familyLabel(meta, k)} value={F.tone[k]} tick={M.tone?.[k]} max={1} valueText={pct(F.tone[k])} />
                      ))}
                    </ul>
                  </div>
                )}
                {d.ramp && (
                  <p className="text-sm max-sm:text-base text-slate-700">
                    First Black Friday or Christmas wording this season: <strong>{rankValue("date", { value: d.ramp.date, by: d.ramp.by })}</strong>.
                  </p>
                )}
              </>
            )}
            <CsvExport table={brandStrip(d, (k) => familyLabel(meta, k))} scope={scope || WINDOW_LABEL[filters.window]} />
            <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm max-sm:text-base">
              <Link to={`/watch/${encodeURIComponent(b.key)}`} className="inline-flex min-h-[44px] items-center font-semibold text-pink-700 hover:underline">
                Open {possessive(b.name)} page&nbsp;→
              </Link>
              <Link to={`/explore/compare?brands=${encodeURIComponent(b.key)}${filters.window !== (meta?.default_window || "8w") ? `&window=${filters.window}` : ""}`}
                className="font-semibold text-pink-700 hover:underline">
                Compare {b.name} with another brand&nbsp;→
              </Link>
            </p>
          </section>
        );
      }}
    </Loadable>
  );
}

// ------------------------------------------------------------------ brand vs brand
export function ExploreCompareSection({ meta, filters, brands = [], searchBrands }) {
  const [params, setParams] = useSearchParams();
  const { isAuthenticated, isLoading } = useAuth0();
  const starred = useStarred();
  // The plan is known once sign-in settles and, signed in, the starred call (which carries the tier) has answered.
  const tierKnown = !isLoading && (!isAuthenticated || !starred.loading);
  const paid = isAuthenticated && starred.tier === "paid";
  const asked = (params.get("brands") || "").split(",").map((s) => s.trim().toLowerCase()).filter((s) => /^[a-z0-9-]{1,80}$/.test(s));
  const { keys, cut } = compareKeys(asked, paid, { free: PLAN_LIMITS.freeCompare, paid: PLAN_LIMITS.watchlistCompare });
  const go = keys.length > 0 && tierKnown;
  const state = useExplore(go ? "compare" : "meta", go ? { brands: keys.join(","), window: filters.window } : {}, { auth: true });
  const setKeys = (ks) => {
    const q = new URLSearchParams(params);
    if (ks.length) q.set("brands", ks.join(","));
    else q.delete("brands");
    setParams(q, { replace: true });
  };
  const byKey = {
    ...Object.fromEntries((state.data?.brands || []).map((r) => r.brand).filter(Boolean).map((b) => [b.key, b])),
    ...Object.fromEntries(brands.map((b) => [b.slug, b])),
  };
  const upgrade = state.error && /403/.test(String(state.error.message));
  const cap = state.data?.max_brands || (paid ? PLAN_LIMITS.watchlistCompare : PLAN_LIMITS.freeCompare);
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900 sm:text-2xl">Compare brands</h2>
        <p className="text-sm text-slate-600">{cardScope("compare", "table", { filters, meta })} · each brand against its own market</p>
      </div>
      <section className={`${box} space-y-3`}>
        <div className="flex flex-wrap items-center gap-2">
          {keys.map((k) => (
            <span key={k} className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-slate-300 bg-white pl-1.5 pr-1 text-sm font-semibold text-slate-900">
              <BrandIcon src={byKey[k]?.icon} name={byKey[k]?.name || k} size="h-7 w-7" />
              {byKey[k]?.name || k}
              <button type="button" onClick={() => setKeys(keys.filter((x) => x !== k))} aria-label={`Remove ${byKey[k]?.name || k}`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-slate-100">×</button>
            </span>
          ))}
        </div>
        {upgrade || cut ? (
          <Upgrade>{COMPARE_LIMIT_LINE}.</Upgrade>
        ) : keys.length < cap ? (
          <div className="max-w-sm">
            <BrandCombobox label={keys.length ? "Add a brand" : "Pick a brand"} search={searchBrands} exclude={keys}
              onPick={(b) => setKeys([...keys, b.slug])} />
          </div>
        ) : state.data?.tier !== "paid" ? (
          <Upgrade>{COMPARE_LIMIT_LINE}, plus top-ten rankings and export.</Upgrade>
        ) : null}
      </section>
      {keys.length > 0 && !upgrade && !go && <LoadingState label="Loading…" />}
      {go && !upgrade && (
        <Loadable state={state}>
          {(d) => (
            <>
              {TONE_HELD ? null : <CompareToneMix rows={d.brands || []} tier={d.tier} />}
              <CompareTable meta={meta} filters={filters} rows={d.brands || []} tier={d.tier} />
              {/* every-persona A: a thin brand's column reads against its market, said under the table */}
              {MARKET_FALLBACK &&
                (d.brands || []).map((r) => brandMarketLine(r)).filter(Boolean).map((line) => (
                  <p key={line} className="text-sm font-semibold text-pink-800" data-market-view>{line}</p>
                ))}
            </>
          )}
        </Loadable>
      )}
      <Caveat>
        Each brand is one app, or one site for web push.
        {RUN8_WEB ? (
          <>
            "Name a price, % off or code" is read by NotiFlow's offer model <InferredChip kind="offer" />.{" "}
          </>
        ) : (
          <>"Name a price, % off or code" is found by matching the wording.{" "}</>
        )}
        Brands segment and personalise sends, so treat this as directional.
      </Caveat>
    </div>
  );
}

// Tone mix small multiples (feat/dashboard-wow): one 100% bar per brand and one for the market, same family order and
// colours everywhere, so "who shouts, who soothes" reads before the table.
function CompareToneMix({ rows, tier }) {
  const withTone = rows.filter((r) => r.figures && !r.figures.withheld && r.figures.tone && Object.keys(r.figures.tone).length);
  if (!withTone.length) return null;
  const market = rows[0].market;
  const mName = market.key === "all" ? "Average brand" : `Average ${market.label.toLowerCase()} brand`;
  const data = [
    ...withTone.map((r) => ({ label: r.brand.name, short: r.brand.name, tone: r.figures.tone, strong: true })),
    ...(market.figures?.tone ? [{ label: mName, short: "Market", tone: market.figures.tone }] : []),
  ];
  return (
    <section className={`${box} space-y-3`} aria-labelledby="cmp-tone">
      <div>
        <h3 id="cmp-tone" className="text-lg font-semibold text-slate-900">Tone mix</h3>
        <p className="text-sm text-slate-600">
          Share of each brand&apos;s pushes by leading tone{tier === "paid" ? "" : "; free shows three leading tones, nearest 5 points"}.
        </p>
      </div>
      <ToneMix rows={data} caption="Tone mix by brand" />
    </section>
  );
}

function CompareTable({ meta, filters, rows, tier }) {
  if (!rows.length) return null;
  const market = rows[0].market;
  const cols = [
    ...rows.map((r) => ({ key: r.brand.key, name: r.brand.name, icon: r.brand.icon, F: r.figures || {}, ramp: r.ramp, mark: longMark(r) })),
    { key: "_market", name: market.key === "all" ? "Average brand" : `Average ${market.label.toLowerCase()} brand`, F: market.figures || {}, avg: true },
  ];
  const families = (TONE_HELD ? [] : meta?.families || []).map((f) => f.key).filter((k) => cols.some((c) => c.F.tone && c.F.tone[k] != null));
  const cell = (c, fmt, k) => (c.F.withheld ? "–" : fmt(c.F[k]));
  return (
    <section className={`${box} overflow-x-auto`} aria-label="Brand comparison">
      <table className="w-full min-w-[32rem] text-sm">
        <caption className="sr-only">
          Brands compared, {WINDOW_LABEL[filters.window].toLowerCase()}
        </caption>
        <thead>
          <tr className="border-b border-slate-200 text-left">
            <th scope="col" className="py-2 pr-3 font-semibold text-slate-600">{WINDOW_LABEL[filters.window]}</th>
            {cols.map((c) => (
              <th key={c.key} scope="col" className="py-2 pr-3 align-bottom font-semibold text-slate-900">
                <span className="flex items-center gap-2">
                  {!c.avg && <BrandIcon src={c.icon} name={c.name} size="h-6 w-6" />}
                  {c.avg ? (
                    <span className="text-slate-600">{c.name}</span>
                  ) : (
                    <Link to={`/watch/${encodeURIComponent(c.key)}`} className="hover:text-pink-700 hover:underline">{c.name}</Link>
                  )}
                </span>
                {/* run 9 (R9-5): a brand that sends now and then reads over its last 26 weeks, said in its column */}
                {c.mark ? <span className="mt-0.5 block text-[11px] font-normal text-slate-500" title="This brand sends now and then: its figures cover its last 26 weeks">{c.mark}, how sure: low</span> : null}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {BRAND_METRICS.map(([k, label, fmt]) => (
            <tr key={k} className="border-b border-slate-100">
              <th scope="row" className="py-2 pr-3 text-left font-normal text-slate-700">{label}</th>
              {cols.map((c) => (
                <td key={c.key} className={`py-2 pr-3 tabular-nums ${c.avg ? "text-slate-600" : "font-semibold text-slate-900"}`}>{cell(c, fmt, k)}</td>
              ))}
            </tr>
          ))}
          <tr className="border-b border-slate-100">
            <th scope="row" className="py-2 pr-3 text-left font-normal text-slate-700">First Black Friday or Christmas wording</th>
            {cols.map((c) => (
              <td key={c.key} className="py-2 pr-3 tabular-nums text-slate-900">{c.avg ? "" : c.ramp ? rankValue("date", { value: c.ramp.date, by: c.ramp.by }) : "–"}</td>
            ))}
          </tr>
          {families.map((k) => (
            <tr key={k} className="border-b border-slate-100">
              <th scope="row" className="py-2 pr-3 text-left font-normal text-slate-700">Tone: {familyLabel(meta, k).toLowerCase()}</th>
              {cols.map((c) => (
                <td key={c.key} className={`py-2 pr-3 tabular-nums ${c.avg ? "text-slate-600" : "text-slate-900"}`}>{c.F.tone?.[k] != null ? pct(c.F.tone[k]) : "–"}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <CsvExport className="mt-2" table={compareTable(rows, (k) => familyLabel(meta, k), families)} scope={WINDOW_LABEL[filters.window]} />
      {tier !== "paid" && families.length > 0 && (
        <p className="mt-3 text-sm max-sm:text-base text-slate-600">
          Tone preview: each brand's three leading tone families, to the nearest 5 points. The full mix comes with{" "}
          <Link to="/pricing" className="font-semibold text-pink-700 hover:underline">Watchlist</Link>.
        </p>
      )}
    </section>
  );
}

// ------------------------------------------------------------------ ranked tables
// Decision 47 (2026-12-14): the API sends each ranking's leading rows (ranks 1 to 10 at most) and, for Watchlist,
// the customer's own and starred brands as a band (top quarter, middle half, bottom quarter), never a rank past the
// top or a total. A withheld table is left out (decision 44).
export const BAND_TEXT = { top_quarter: "Top quarter", middle_half: "Middle half", bottom_quarter: "Bottom quarter" };

function RankRow({ r, place, def, brands, meta, filters, mine }) {
  const b = brands[r.key] || {};
  return (
    <li className={`flex min-h-[48px] items-center gap-3 py-1.5 ${mine ? "rounded-lg bg-pink-50 px-2" : ""}`}>
      {place}
      <BrandIcon src={b.icon} name={b.name} size="h-7 w-7" />
      <Link to={`/explore${writeFilters({ ...filters, brand: r.key, market: filters.market }, meta)}`}
        className={GAPS_WEB
          ? "flex min-h-[44px] min-w-0 flex-1 items-center text-base font-semibold text-slate-900 hover:text-pink-700 hover:underline sm:text-sm"
          : "min-w-0 flex-1 truncate py-3 text-base font-semibold text-slate-900 hover:text-pink-700 hover:underline sm:py-0 sm:text-sm"}>
        {GAPS_WEB ? <span className="truncate">{b.name || r.key}</span> : b.name || r.key}
      </Link>
      <span className="text-sm font-semibold tabular-nums text-slate-900">{rankValue(def.unit, r)}</span>
    </li>
  );
}

function RankingCard({ def, table, brands, meta, filters, tier }) {
  const rows = shownRankRows(table, tier, (k) => brands?.[k]?.name);
  if (!table || table.withheld || !rows.length) return null;
  const own = table.mine || [];
  return (
    <section className={`${box} space-y-2`}>
      <h3 className="font-semibold text-slate-900">{def.label}</h3>
      <p className="text-base text-slate-600 sm:text-sm max-sm:text-base">{def.note}</p>
      <ol className="divide-y divide-slate-100">
        {rows.map((r) => {
          const place = rankPlace(r, rows);
          return (
            <RankRow key={r.key} r={r} def={def} brands={brands} meta={meta} filters={filters}
              mine={r.mine || r.key === filters.brand}
              place={<span className="w-7 shrink-0 text-right text-sm font-semibold tabular-nums text-slate-600" aria-label={place.label}>{place.text}</span>} />
          );
        })}
      </ol>
      {own.length > 0 && (
        <div className="space-y-1 pt-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Your brands</p>
          <ul className="divide-y divide-slate-100">
            {own.map((r) => (
              <RankRow key={r.key} r={r} def={def} brands={brands} meta={meta} filters={filters} mine
                place={<span className="w-28 shrink-0 text-xs font-semibold text-slate-700">{BAND_TEXT[r.band] || ""}</span>} />
            ))}
          </ul>
        </div>
      )}
      {tier !== "paid" && table.more && (
        <p className="text-sm max-sm:text-base text-slate-700">
          <Link to="/pricing" className="inline-flex min-h-[44px] items-center font-semibold text-pink-700 hover:underline">See the top ten and where your brands sit with Watchlist&nbsp;→</Link>
        </p>
      )}
    </section>
  );
}

export function ExploreRankingsSection({ meta, filters }) {
  const state = useExplore("rankings", { market: filters.market, window: filters.window, channel: channelParam(filters) }, { auth: true });
  const { getAccessTokenSilently } = useAuth0();
  const [csv, setCsv] = useState("");
  const label = marketLabel(meta, filters.window, filters.market);
  return (
    <Loadable state={state}>
      {(d) => {
        const defs = outwardRankingDefs(d.definitions);
        const shown = defs.filter((x) => d.tables?.[x.key]?.rows?.length);
        const general = shown.filter((x) => !x.tone);
        const tone = shown.filter((x) => x.tone);
        const exportCsv = async () => {
          setCsv("Preparing…");
          try {
            const token = await getAccessTokenSilently();
            await downloadRankingsCsv(API_URL, { market: filters.market, window: filters.window, ...(channelParam(filters) ? { channel: channelParam(filters) } : {}) }, token);
            setCsv("");
          } catch {
            setCsv("The export could not be prepared. Please try again.");
          }
        };
        const card = (def) => (
          <RankingCard key={def.key} def={def} table={d.tables[def.key]} brands={d.brands || {}}
            meta={meta} filters={filters} tier={d.tier} />
        );
        return (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-slate-900 sm:text-2xl">
                  Rankings: {label === "All markets" ? "every market" : label.toLowerCase()}
                </h2>
                <p className="text-sm text-slate-600">{cardScope("rankings", "tables", { filters, meta })}</p>
              </div>
              {d.tier === "paid" && (
                <div className="flex items-center gap-3">
                  <button type="button" onClick={exportCsv} className={btn.secondary}>Export CSV</button>
                  {csv && <span className="text-sm text-slate-600" role="status">{csv}</span>}
                </div>
              )}
            </div>
            <CsvExport table={rankingsTable(shown, d.tables, d.brands || {}, (t) => shownRankRows(t, d.tier, (k) => d.brands?.[k]?.name), BAND_TEXT)}
              scope={cardScope("rankings", "tables", { filters, meta })} />
            {d.limited && <Upgrade>You see each ranking's top 3. Watchlist shows the top 10 and where your own brands sit.{CSV_EXPORT ? ` ${CSV_TIERS}` : ""}</Upgrade>}
            <div className="grid gap-4 lg:grid-cols-2">{general.map(card)}</div>
            {!TONE_HELD && tone.length > 0 && (
              <>
                <SectionHead title="Tone" note={d.limited ? "model labels; preview to the nearest 5 points" : "model labels, share of each brand's pushes"} />
                <div className="grid gap-4 lg:grid-cols-2">{tone.map(card)}</div>
              </>
            )}
            <Caveat>
              Each brand is one app, or one site for web push.
              Shares and rates, never volumes. Brands segment and personalise sends, so treat rankings as directional.
            </Caveat>
          </div>
        );
      }}
    </Loadable>
  );
}
