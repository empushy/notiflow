// Explore v2 sections (insights spec 2026-12-10, frames E1/E2/E5): Overview (all markets), When (heat map + weekday)
// and Tone (five families). Each reads one pre-built aggregate from /web/explore/*; shares, indices and rates only.
// Filter clarity (2026-12-10): every card states its scope under its title (utils/explore cardScope); a card that
// cannot take a filter says so there instead of ignoring it. The picked brand (one /brand call in Explore.jsx) is
// added wherever its figures exist: under the tiles, as a dot on the tone bars.
// Not built on purpose: "Your brand", "Copy as slide", brand-named example pushes (no control, no placeholder).
import React, { useEffect, useMemo, useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { Link, useLocation } from "react-router-dom";
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { ErrorState, LoadingState } from "../ui/States";
import { btn } from "../ui/tokens";
import { API_URL, MARKET_PICKERS, MARKET_TEASERS, RUN5_WEB, RUN6_WEB, RUN8_WEB, SIGNED_OUT_PREVIEWS } from "../../flags.js";
import useCanonMarkets from "./useCanonMarkets";
import { MarketTeaser, TrendTeaser } from "./MarketTeaser";
import { listedMarketsView, missingMarketTiles, withoutWebMarket } from "../../utils/marketList.js";
import {
  HEAT_RAMP, WEEKDAYS, WINDOW_LABEL, cardScope, cleanJoin, deltaPts, errorKind, fetchExplore, retryText, hh, marketLabel, marketNoun, pct, sectorServed, writeFilters,
} from "../../utils/explore";
import { Meter, Spark, Tile, Withheld, box } from "./parts";
import { LockedSection, SectorGate } from "./SignUpGate";
import { sparkLabel } from "../../utils/pace";
import { channelNote } from "../../utils/channels.js";
import MarketMap from "../viz/MarketMap";
import { cellLabel, heatTableRows, sendWindowText, sendWindows } from "../../utils/vizInsights";
import SrHeatTable from "../ui/SrHeatTable";
import { BUSIEST_HOUR_LABEL, NIGHT_LABEL, busiestHourHeadline, shareTexts, windowFoot, windowText } from "../../utils/metricHeadline.js";
import CsvExport from "../ui/CsvExport";
import { overviewMarkets, overviewTiles, toneFamilies, toneWeekly, whenHeat, whenTiles, whenWeekday } from "../../utils/exportViews.js";
import { possessive, weekChangeLine } from "../../utils/marketView.js";

// One aggregate per (path, params); re-fetches when they change. `auth` sends the token when signed in (Tone tiers).
// `skip` fetches nothing (state stays empty), e.g. the brand overlay with no brand picked.
export function useExplore(path, params, { auth = false, skip = false } = {}) {
  const { isAuthenticated, isLoading, getAccessTokenSilently } = useAuth0();
  const [state, setState] = useState({ loading: true });
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify(params);
  useEffect(() => {
    if (skip) {
      setState({ skipped: true });
      return undefined;
    }
    if (auth && isLoading) return undefined;
    let live = true;
    setState({ loading: true });
    (async () => {
      let token;
      if (auth && isAuthenticated) {
        try {
          token = await getAccessTokenSilently();
        } catch {
          token = undefined;
        }
      }
      return fetchExplore(API_URL, path, params, { token });
    })().then(
      (data) => live && setState({ data }),
      (error) => live && setState({ error }),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, key, auth, skip, isAuthenticated, isLoading, attempt]);
  return { ...state, retry: () => setAttempt((a) => a + 1) };
}

// A gate is never an error (2026-12-15): 401 shows the account gate (or "sign in again" when the session expired),
// 402/403 the upgrade prompt, 400/404 a plain note; only a real failure shows the error box with Try again.
// When the view is wider than the channel picked (e.g. mobile push over all markets before that cut is built), the
// API says so in its filters block: one line above the figures, never an empty view (channels, 2026-12-20).
// sector {key, label}: the one sector the view asked for (R9, audit 2026-12-29). Signed out, a 401 shows that sector's
// gate; an answer the API did not cut to that sector is never drawn under its name.
export function Loadable({ state, children, sector = null }) {
  if (state.loading) return <LoadingState label="Loading…" />;
  if (state.error) return <LoadFailed state={state} sector={sector} />;
  if (sector && !sectorServed(sector.key, state.data)) return <SectorNotServed sector={sector} />;
  const note = channelNote(state.data?.filters);
  if (!note) return children(state.data);
  return (
    <>
      <p className="text-sm max-sm:text-base text-slate-700" data-channel-note>{note}</p>
      {children(state.data)}
    </>
  );
}

// The sector a view asks the API for, for Loadable's check (Web push pins its own market: no sector check there).
const askedSectorOf = (filters, label) => (filters?.market && filters.market !== "all" && filters.market !== "web" && filters.channel !== "web" ? { key: filters.market, label } : null);

// The push channel as an API parameter (absent = all push, the API's default).
export const channelParam = (filters) => (filters?.channel && filters.channel !== "all" ? filters.channel : null);
// The push country (MARKET_TEASERS; absent = every country, the API's default and only cut today).
export const countryParam = (filters) => (filters?.country && filters.country !== "all" ? filters.country : null);

// The API answered without cutting to the sector asked for: signed out that is the account gate, signed in a note.
function SectorNotServed({ sector }) {
  const { isAuthenticated, isLoading } = useAuth0();
  const { pathname, search } = useLocation();
  if (!isAuthenticated && !isLoading) return <GatedPreview sector={sector} returnTo={pathname + search} />;
  return (
    <p role="status" className={`${box} text-sm text-slate-700`}>
      There are no figures for {sector.label.toLowerCase()} over this look-back. Pick another market or a longer look-back.
    </p>
  );
}

// Signed out on a market the API keeps for accounts (persona re-run items 7 and 9): that market's one chart from the
// public overview, then the free-account gate, never straight to the wall and never all markets under its name.
function GatedPreview({ sector, returnTo }) {
  if (!MARKET_TEASERS) return <SectorGate label={sector.label} returnTo={returnTo} />;
  return (
    <div className="space-y-4">
      <MarketTeaser market={sector.key} label={sector.label} />
      {SIGNED_OUT_PREVIEWS ? <TrendTeaser market={sector.key} label={sector.label} /> : null}
      <SectorGate label={sector.label} returnTo={returnTo} />
    </div>
  );
}

function LoadFailed({ state, sector = null }) {
  const { isAuthenticated, loginWithRedirect } = useAuth0();
  const { pathname, search } = useLocation();
  const kind = errorKind(state.error);
  if (kind === "sign_in" && !isAuthenticated && sector) return <GatedPreview sector={sector} returnTo={pathname + search} />;
  if (kind === "sign_in" && !isAuthenticated) return <LockedSection section="filters" returnTo={pathname + search} />;
  if (kind === "sign_in") {
    return (
      <div role="status" className={`${box} space-y-3 text-center`}>
        <p className="text-base font-semibold text-slate-900">Your session has expired</p>
        <p className="text-base text-slate-700 sm:text-sm max-sm:text-base">Sign in again to see this view.</p>
        <button type="button" className={btn.primary} onClick={() => loginWithRedirect({ appState: { returnTo: pathname + search } })}>
          Sign in
        </button>
      </div>
    );
  }
  if (kind === "upgrade") {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-pink-300 bg-pink-50 p-3 text-sm text-slate-800">
        <span>This view comes with Watchlist.</span>
        <Link to="/pricing" className={`${btn.link} inline-flex min-h-[44px] items-center`}>See plans&nbsp;→</Link>
      </div>
    );
  }
  if (kind === "unavailable") {
    return (
      <p role="status" className={`${box} text-sm text-slate-700`}>
        There are no figures for this market over this look-back. Pick another market or a longer look-back.
      </p>
    );
  }
  return <ErrorState onRetry={state.retry}>{retryText(state.error)}</ErrorState>;
}

export const SectionHead = ({ title, note, id }) => (
  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
    <h2 id={id} className="text-lg font-semibold text-slate-900">{title}</h2>
    {note && <p className="text-sm max-sm:text-base text-slate-600">{note}</p>}
  </div>
);

export const Caveat = ({ children }) => <p className="border-t border-slate-200 pt-3 text-sm max-sm:text-base text-slate-600">{children}</p>;

// ------------------------------------------------------------------ Overview
const KIND = { offers: "Offers", wording: "Wording", when: "When" };

// A tile foot: the base line, then the picked market and brand on their own line when they have the figure.
function Foot({ base, extra }) {
  return (
    <>
      {base}
      {extra && <span className="block font-medium text-slate-800">{extra}</span>}
    </>
  );
}

// Overview responds to every filter: findings narrow to the picked market, the tiles add the market and the brand
// under each all-markets figure, and the market grid puts the picked market first and highlights it.
export function ExploreOverviewSection({ meta, filters, brand, brandName = "" }) {
  const state = useExplore("overview", { window: filters.window, channel: channelParam(filters), country: countryParam(filters) }, { auth: true });
  const ctx = { filters, meta, brandName };
  const label = marketLabel(meta, filters.window, filters.market);
  const one = filters.market !== "all";
  // persona re-run item 9: with one market picked, its busiest hour comes from /when for that market (an account
  // view signed out unless the API opens sectors): the tile names the market's hour or says it needs an account.
  const whenOne = useExplore("when", { market: filters.market, window: filters.window, channel: channelParam(filters) }, { auth: true, skip: !MARKET_TEASERS || !one || filters.market === "web" });
  // The API's sector overview (REPLY-2026-12-29-persona-api: EXPLORE_SECTOR_OVERVIEW_ENABLED, public at the default
  // window): `scope: "sector"` carries that sector's own findings and busiest hour. Until it is live the answer is the
  // all-market one and is not used for the sector.
  const sectorOv = useExplore("overview", { window: filters.window, channel: channelParam(filters), country: countryParam(filters), sector: filters.market }, { auth: true, skip: !MARKET_TEASERS || !one || filters.market === "web" });
  const SO = sectorOv.data?.scope === "sector" && String(sectorOv.data.market || "").toLowerCase() === filters.market ? sectorOv.data : null;
  const BF = brand?.figures || null;
  // run 5 item 4: the canonical list adds a "coming soon" tile for each market without push figures yet
  const canon = useCanonMarkets(RUN5_WEB);
  return (
    <Loadable state={state}>
      {(raw) => {
        // one market list (audit 2026-12-29 C10): its names; "coming soon" markets are not shown
        const d0 = MARKET_PICKERS ? listedMarketsView(raw) : raw;
        // run 6 item 5: web push is a channel (the switch above), never a market card on the overview
        const d = RUN6_WEB && (filters.channel || "all") !== "web" && Array.isArray(d0?.markets) ? { ...d0, markets: withoutWebMarket(d0.markets) } : d0;
        const t = d.tiles || {};
        const yago = filters.compare;
        const mk = one ? (d.markets || []).find((m) => m.key === filters.market) : null;
        // run 5 item 16: the picked market's figure comes from its card, else the sector overview's tile; when neither
        // has it (no per-market question share is built yet) the foot says so instead of leaving the market out
        const mkVal = (k) => (mk && mk[k] != null ? mk[k] : RUN5_WEB && SO?.tiles?.[k]?.value != null ? SO.tiles[k].value : null);
        const extra = (k, fmt) =>
          [mkVal(k) != null ? `${label} ${fmt(mkVal(k))}` : RUN5_WEB && one && k !== "peak_hour" ? `${label}: not built per market yet` : null,
            BF && BF[k] != null ? `${brandName} ${fmt(BF[k])}` : null]
            .filter(Boolean)
            .join(" · ");
        const WL = whenOne.data && sectorServed(filters.market, whenOne.data) ? whenOne.data.live || null : null;
        const hourExtra = () => {
          if (!MARKET_TEASERS || !one || (mk && mk.peak_hour != null)) return extra("peak_hour", hh);
          const sp = SO?.tiles?.peak_hour;
          if (sp && (sp.holds || sp.value != null || sp.busiest))
            return [`${label} ${sp.holds && sp.value != null ? hh(sp.value) : "no single hour leads"}`, BF && BF.peak_hour != null ? `${brandName} ${hh(BF.peak_hour)}` : null].filter(Boolean).join(" · ");
          const own = WL && !WL.withheld ? `${label} ${WL.peak_hour_holds ? hh(WL.peak_hour) : "no single hour leads"}` : errorKind(whenOne.error) === "sign_in" ? `${label}: free with an account` : null;
          return [own, BF && BF.peak_hour != null ? `${brandName} ${hh(BF.peak_hour)}` : null].filter(Boolean).join(" · ");
        };
        const share = (k, lbl) => (
          <Tile
            key={k}
            label={lbl}
            value={pct(t[k]?.value)}
            delta={yago ? deltaPts(t[k]?.value, t[k]?.year_ago) : null}
            foot={<Foot base={yago && t[k]?.year_ago != null ? `the average app · a year ago ${pct(t[k].year_ago)}` : "the average app"} extra={extra(k, (v) => pct(v))} />}
          />
        );
        const ph = t.peak_hour || {};
        const span = meta?.windows?.[filters.window] || {};
        const allFindings = d.findings || [];
        const own = !one ? allFindings : SO && Array.isArray(SO.findings) ? SO.findings.filter((f) => !f.market || f.market === filters.market).map((f) => ({ ...f, market: filters.market })) : allFindings.filter((f) => f.market === filters.market);
        // persona re-run item 9: a picked market with nothing flagged leads with its own week against its usual week
        const change = MARKET_TEASERS && one && !own.length ? weekChangeLine(mk, label) : "";
        const mine = change ? [{ kind: "when", market: filters.market, text: change }] : own;
        // run 6 (Rachel): with one market picked, "What changed" stays on that market (never every market's findings)
        const findings = mine.length ? mine : RUN6_WEB && one ? [] : allFindings;
        const findingsScope = cardScope("overview", "findings", mine.length ? ctx : { ...ctx, filters: { ...filters, market: "all" } });
        const markets = [...(d.markets || [])].sort((a, b) => (b.key === filters.market) - (a.key === filters.market));
        return (
          <div className="space-y-8">
            {RUN6_WEB && one && !findings.length && (
              <section className="space-y-3" aria-labelledby="ex-findings" data-findings-market={filters.market}>
                <SectionHead title="What changed" note={cardScope("overview", "findings", ctx)} id="ex-findings" />
                <p className={`${box} text-sm max-sm:text-base text-slate-700`}>Nothing flagged for {label.toLowerCase()} in these weeks.</p>
              </section>
            )}
            {findings.length > 0 && (
              <section className="space-y-3" aria-labelledby="ex-findings">
                <SectionHead title="What changed" note={findingsScope} id="ex-findings" />
                {one && !mine.length && (
                  <p className="text-sm max-sm:text-base text-slate-700">Nothing flagged for {label.toLowerCase()} in these weeks, so here is every market.</p>
                )}
                <ul className="grid gap-3 md:grid-cols-3">
                  {findings.map((f) => (
                    <li key={f.text} className={box}>
                      <p className="text-xs font-bold uppercase tracking-wider text-pink-700">{KIND[f.kind] || "Finding"}</p>
                      <p className="mt-2 text-base leading-snug text-slate-900">{RUN6_WEB ? cleanJoin(f.text) : f.text}</p>
                      <Link
                        to={`/explore/when${writeFilters({ ...filters, market: f.market }, meta)}`}
                        className="mt-3 inline-flex min-h-[44px] items-center text-sm font-semibold text-pink-700 hover:underline"
                      >
                        See {marketLabel(meta, filters.window, f.market).toLowerCase()}&nbsp;→
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="space-y-3" aria-labelledby="ex-all">
              <SectionHead title="The average app" note={cardScope("overview", "tiles", ctx)} id="ex-all" />
              <CsvExport table={overviewTiles(d, { yago, marketName: label, mk, brandName, BF })} scope={cardScope("overview", "tiles", ctx)} />
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Tile
                  label={BUSIEST_HOUR_LABEL}
                  value={ph.holds ? hh(ph.value) : "No single hour leads"}
                  foot={
                    <Foot
                      base={`${windowFoot(span)}${ph.holds && yago && ph.year_ago_holds ? ` · a year ago ${hh(ph.year_ago)}` : ""}`}
                      extra={hourExtra()}
                    />
                  }
                />
                {share("emoji", "Pushes with an emoji")}
                {share("offer", "Name a price, % off or code")}
                {share("question", "Pushes asking a question")}
              </div>
            </section>

            <TrendTeaser market={filters.market} label={label} />

            <section className="space-y-3" aria-labelledby="ex-markets">
              <SectionHead title="Market by market" note={cardScope("overview", "markets", ctx)} id="ex-markets" />
              <CsvExport table={overviewMarkets(d)} scope={cardScope("overview", "markets", ctx)} />
              {/* MarketMap draws nothing under 2 plotted markets (web push is one): no empty box then */}
              {(d.markets || []).filter((m) => Number.isFinite(m.offer) && Number.isFinite(m.emoji)).length >= 2 && (
                <div className={box}>
                  <MarketMap
                    markets={d.markets}
                    picked={filters.market}
                    hrefFor={(k) => `/explore/when${writeFilters({ ...filters, market: k }, meta)}`}
                  />
                </div>
              )}
              <p className="text-sm text-slate-600">Each line: pushes per app, full weeks, against the market&apos;s usual week (dashed).</p>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {markets.map((m) => {
                  const picked = m.key === filters.market;
                  return (
                    <li key={m.key}>
                      <Link
                        to={`/explore/when${writeFilters({ ...filters, market: m.key }, meta)}`}
                        aria-current={picked ? "true" : undefined}
                        className={`${box} block h-full transition hover:border-slate-900 ${picked ? "border-pink-700 ring-2 ring-pink-700" : ""}`}
                      >
                        <p className="flex items-center justify-between gap-2 font-semibold text-slate-900">
                          {m.label}
                          {picked && <span className="rounded-full bg-pink-700 px-2 py-0.5 text-xs font-semibold text-white">Picked</span>}
                        </p>
                        <div className="mt-2">
                          <Spark rows={m.weekly_index} label={sparkLabel(m.label, m.weekly_index)} />
                        </div>
                        <p className="mt-2 flex flex-wrap gap-x-3 text-sm max-sm:text-base text-slate-700">
                          {m.peak_hour != null && <span>Peak {hh(m.peak_hour)}</span>}
                          <span>Emoji {pct(m.emoji)}</span>
                          <span>Price or % off {pct(m.offer)}</span>
                        </p>
                      </Link>
                    </li>
                  );
                })}
                {RUN5_WEB && filters.market === "all" && (filters.channel || "all") !== "web" && (filters.country || "all") === "all"
                  ? missingMarketTiles(d.markets, canon).map((m) => (
                    <li key={m.key} className={`${box} h-full`} data-soon-market={m.key}>
                      <p className="flex items-center justify-between gap-2 font-semibold text-slate-900">
                        {m.label}
                        <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-semibold text-slate-700">Coming soon</span>
                      </p>
                      <p className="mt-2 text-sm max-sm:text-base text-slate-700">{m.status_line || "Push figures start once enough brands have history."}</p>
                      {m.email_live ? (
                        <Link to={`/explore/email?sector=${encodeURIComponent(m.email_key)}`} className="mt-2 inline-flex min-h-[44px] items-center text-sm font-semibold text-pink-700 hover:underline">
                          Email figures live&nbsp;→
                        </Link>
                      ) : null}
                    </li>
                  ))
                  : null}
              </ul>
            </section>
            <Caveat>
              Each app counts equally. Brands segment and
              personalise sends, so treat this as directional.
            </Caveat>
          </div>
        );
      }}
    </Loadable>
  );
}

// ------------------------------------------------------------------ When
const HOUR_TICKS = [0, 6, 12, 18, 23];

// The send-time map (feat/dashboard-wow): hovering a square names it ("Tue 10:00: Quiet"); with a brand picked, a
// marker row under the grid shows the brand's own busiest hour against the market's pattern.
function HeatMap({ block, title, brandPeak = null, brandName = "" }) {
  const { bins, busiest } = block;
  const [cell, setCell] = useState(null);
  const label =
    `${title}. Busiest slot of the week ${WEEKDAYS[busiest.weekday]} ${hh(busiest.hour)}.` +
    (block.peak_hour_holds ? ` Busiest hour ${hh(block.peak_hour)}.` : " No single hour leads clearly.") +
    (brandPeak != null ? ` ${possessive(brandName)} busiest hour: ${hh(brandPeak)}.` : "");
  return (
    <figure className="w-full">
      <div role="img" aria-label={label} className="grid grid-cols-[2.25rem_repeat(24,minmax(0,1fr))] gap-[2px] text-xs text-slate-600" onMouseLeave={() => setCell(null)}>
        <span />
        {Array.from({ length: 24 }, (_, h) => (
          <span key={h} className="text-center tabular-nums">{HOUR_TICKS.includes(h) ? String(h).padStart(2, "0") : ""}</span>
        ))}
        {bins.map((row, d) => (
          <React.Fragment key={d}>
            <span className="self-center pr-1 text-slate-700">{WEEKDAYS[d]}</span>
            {row.map((b, h) => {
              const top = d === busiest.weekday && h === busiest.hour;
              const here = cell && cell.d === d && cell.h === h;
              return (
                <span
                  key={h}
                  title={cellLabel(d, h, b)}
                  onMouseEnter={() => setCell({ d, h, b })}
                  onClick={() => setCell({ d, h, b })}
                  className={`aspect-square rounded-[3px] ${top ? "ring-2 ring-slate-900 ring-offset-1" : here ? "ring-2 ring-pink-700" : ""} ${brandPeak === h ? "outline outline-1 outline-offset-0 outline-slate-500/60" : ""}`}
                  style={{ background: HEAT_RAMP[b] }}
                />
              );
            })}
          </React.Fragment>
        ))}
        {brandPeak != null && (
          <>
            <span />
            {Array.from({ length: 24 }, (_, h) => (
              <span key={`b${h}`} className="flex justify-center pt-0.5" aria-hidden="true">
                {h === brandPeak ? <span className="h-2 w-full rounded-full bg-slate-900" /> : null}
              </span>
            ))}
          </>
        )}
      </div>
      <HeatTable block={block} title={title} />
      <p className="mt-2 min-h-[1.25rem] text-sm text-slate-700" aria-live="polite">
        {cell ? cellLabel(cell.d, cell.h, cell.b) : brandPeak != null ? `Dark bar under the grid: ${possessive(brandName)} busiest hour, ${hh(brandPeak)}.` : "Point at or tap a square to name it."}
      </p>
      <figcaption className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-700">
        <span>quiet</span>
        {HEAT_RAMP.map((c) => (
          <span key={c} className="h-3.5 w-3.5 rounded-[3px] border border-slate-200" style={{ background: c }} aria-hidden="true" />
        ))}
        <span>busiest</span>
        <span className="ml-2 inline-flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded-[3px] ring-2 ring-slate-900" aria-hidden="true" />
          darkest square
        </span>
      </figcaption>
    </figure>
  );
}

// The heat map's numbers for screen readers (audit 2026-12-29): a visually hidden table, one row per weekday, one
// column per hour, each cell the share of the week's pushes (or its heat word when the share is not published).
function HeatTable({ block, title }) {
  return (
    <SrHeatTable caption={`${title}: share of the week's pushes by weekday and hour, Irish time`} rows={heatTableRows(block?.bins, block?.heat)} />
  );
}

export function ExploreWhenSection({ meta, filters, brand, brandName = "" }) {
  const state = useExplore("when", { market: filters.market, window: filters.window, channel: channelParam(filters), country: countryParam(filters) }, { auth: true });
  const label = marketLabel(meta, filters.window, filters.market);
  const ctx = { filters, meta, brandName };
  const BF = brand?.figures || null;
  return (
    <Loadable state={state} sector={askedSectorOf(filters, label)}>
      {(d) => {
        const L = d.live || {};
        const Y = filters.compare && d.year_ago && !d.year_ago.withheld ? d.year_ago : null;
        if (L.withheld) return <Withheld reason={L.withheld} />;
        const one = filters.market !== "all";
        // the tick follows the compare switch: a year ago when it is on, else (one market) all markets
        const tick = Y ? Y.weekday : one ? L.weekday_all : null;
        const tickNote = Y ? "bar: now · tick: same weeks last year" : one ? "bar: this market · tick: all markets" : null;
        const max = Math.max(...L.weekday, ...(tick || [0])) * 1.15;
        const span = meta?.windows?.[filters.window] || {};
        const peak = busiestHourHeadline({ hour: L.peak_hour, holds: !!L.peak_hour_holds, slot: L.busiest, window: span });
        const dayTexts = shareTexts(L.weekday);
        const ago = Y ? (Y.peak_hour_holds ? ` A year ago it was ${hh(Y.peak_hour)}.` : " A year ago no hour led clearly either.") : "";
        const rate = (v) => (v == null ? "–" : v.toFixed(2));
        const mine = (k, fmt) => (BF && BF[k] != null ? `${brandName} ${fmt(BF[k])}` : null);
        return (
          <div className="space-y-6">
            <h2 className="text-xl font-semibold text-slate-900 sm:text-2xl">When {marketNoun(label)} push</h2>
            <div className="grid gap-4 lg:grid-cols-[3fr_2fr] lg:items-start">
              <section className={`${box} space-y-3`}>
                <SectionHead title="Share of pushes by hour and weekday" note={`${cardScope("when", "heat", ctx)} · Irish time`} />
                <HeatMap block={L} title={`When ${marketNoun(label)} push, ${WINDOW_LABEL[filters.window].toLowerCase()}`}
                  brandPeak={Number.isFinite(BF?.peak_hour) ? BF.peak_hour : null} brandName={brandName} />
                <p className="text-base font-medium text-slate-900">{sendWindowText(sendWindows(L.bins), label, { hour: L.peak_hour, holds: !!L.peak_hour_holds })}</p>
                <p className="text-sm max-sm:text-base text-slate-700">{peak}{ago}</p>
                <CsvExport table={whenHeat(L)} scope={`${cardScope("when", "heat", ctx)} · Irish time`} />
              </section>
              <div className="space-y-4">
                <section className={`${box} space-y-2`}>
                  <SectionHead title="Share of the week by day" note={cardScope("when", "weekday", ctx)} />
                  {tickNote && <p className="text-sm text-slate-600">{tickNote}</p>}
                  <ul>
                    {L.weekday.map((v, i) => (
                      <Meter key={i} label={WEEKDAYS[i]} value={v} tick={tick?.[i]} max={max} valueText={dayTexts[i]} />
                    ))}
                  </ul>
                  <CsvExport table={whenWeekday(L, { tick, tickLabel: Y ? "Same weeks last year" : "All markets" })} scope={cardScope("when", "weekday", ctx)} />
                </section>
                <p className="text-sm text-slate-600">{cardScope("when", "tiles", ctx)}</p>
                <CsvExport table={whenTiles(L, { Y, BF, brandName })} scope={cardScope("when", "tiles", ctx)} />
                <div className="grid grid-cols-2 gap-3">
                  <Tile label="Pushes per app per day" value={rate(L.cadence)}
                    foot={<Foot base={Y?.cadence != null ? `median app · a year ago ${rate(Y.cadence)}` : "median app"} extra={RUN8_WEB ? null : mine("per_day", rate)} />} />
                  <Tile label="Typical length" value={L.chars == null ? "–" : `${L.chars} chars`}
                    foot={<Foot base={Y?.chars != null ? `a year ago ${Y.chars}` : "median app"} extra={mine("chars", (v) => `${v} chars`)} />} />
                  <Tile
                    wide
                    label={NIGHT_LABEL}
                    value={pct(L.quiet_share)}
                    delta={Y ? deltaPts(L.quiet_share, Y.quiet_share) : null}
                    foot={<Foot base={`the average app · ${windowText(span)}`} extra={mine("quiet_share", (v) => pct(v))} />}
                  />
                </div>
              </div>
            </div>
            {/* run 3 item 10 (SIGNED_OUT_PREVIEWS): the 12-month line, signed out too */}
            {SIGNED_OUT_PREVIEWS ? <TrendTeaser market={filters.market} label={label} /> : null}
            <Caveat>
              Pushes tracked by NotiFlow, Irish time. Brands segment and personalise sends, so treat this as directional.
              For when campaigns start before Christmas and other moments, see the{" "}
              <Link to="/tools/calendar" className="font-semibold text-pink-700 hover:underline">retail calendar&nbsp;→</Link>
            </Caveat>
          </div>
        );
      }}
    </Loadable>
  );
}

// ------------------------------------------------------------------ Tone
const LINE = "#be185d";
const TICK = { fontSize: 12, fill: "#475569" };
const dayMonth = (w) => new Date(`${w}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

function ToneTrend({ weekly, family }) {
  const top = Math.max(0.1, ...weekly.map((r) => (r.shares ? r.shares[family.key] : 0)));
  const yMax = Math.min(1, Math.ceil((top + 0.02) * 10) / 10);
  // a withheld (thin) week is a grey column with no point, never a zero
  const data = weekly.map((r) => ({ week: r.week, share: r.shares ? r.shares[family.key] : null, gap: r.withheld ? yMax : null }));
  const gaps = data.filter((r) => r.gap != null);
  return (
    <figure
      className="h-56 w-full"
      role="img"
      aria-label={`${family.label}, weekly share of pushes.${gaps.length ? ` ${gaps.length} week(s) without a figure.` : ""}`}
    >
      <ResponsiveContainer>
        <ComposedChart data={data} margin={{ top: 12, right: 16, bottom: 0, left: -8 }}>
          <CartesianGrid stroke="#e2e8f0" vertical={false} />
          <Bar dataKey="gap" fill="#e2e8f0" barSize={18} isAnimationActive={false} />
          <XAxis dataKey="week" tickFormatter={dayMonth} tick={TICK} tickLine={false} axisLine={{ stroke: "#cbd5e1" }} />
          <YAxis domain={[0, yMax]} ticks={Array.from({ length: Math.round(yMax * 10) + 1 }, (_, i) => i / 10)} tickFormatter={(v) => `${Math.round(v * 100)}%`} tick={TICK} tickLine={false} axisLine={false} width={48} />
          <Tooltip formatter={(v, k) => (k === "gap" ? ["no figure this week", ""] : [pct(v), family.label])} labelFormatter={(w) => `Week of ${dayMonth(w)}`} />
          <Line type="linear" dataKey="share" stroke={LINE} strokeWidth={2} connectNulls={false} isAnimationActive={false}
            dot={{ r: 3, fill: LINE, stroke: "#fff", strokeWidth: 2 }} activeDot={{ r: 5 }} />
        </ComposedChart>
      </ResponsiveContainer>
    </figure>
  );
}

export function ExploreToneSection({ meta, filters, brand, brandName = "" }) {
  const state = useExplore("tone", { market: filters.market, window: filters.window, channel: channelParam(filters), country: countryParam(filters) }, { auth: true });
  const [picked, setPicked] = useState(null);
  const label = marketLabel(meta, filters.window, filters.market);
  const others = useMemo(() => meta?.families || [], [meta]);
  const ctx = { filters, meta, brandName };
  const BT = brand?.figures?.tone || null;
  return (
    <Loadable state={state} sector={askedSectorOf(filters, label)}>
      {(d) => {
        const L = d.live || {};
        if (!L.families) return <Withheld reason={L.withheld} />;
        const Y = filters.compare && d.year_ago?.families ? Object.fromEntries(d.year_ago.families.map((f) => [f.key, f.share])) : null;
        const fam = L.families.find((f) => f.key === picked) || L.families[0];
        const hidden = others.filter((f) => !L.families.some((x) => x.key === f.key));
        const scale = Math.max(...L.families.map((f) => f.share), ...Object.values(Y || {}), ...Object.values(BT || {})) * 1.1;
        const legend = [
          `bar: ${filters.market === "all" ? "all markets" : "this market"}`,
          Y ? "tick: same weeks last year" : null,
          BT ? `dot: ${brandName}${d.tier === "paid" ? "" : " (its leading three, nearest 5 points)"}` : null,
        ].filter(Boolean).join(" · ");
        return (
          <div className="space-y-6">
            <h2 className="text-xl font-semibold text-slate-900 sm:text-2xl">The tone {marketNoun(label)} take</h2>
            <section className={`${box} space-y-3`}>
              <SectionHead title="Leading tone, share of pushes" note={cardScope("tone", "families", ctx)} />
              <p className="text-sm text-slate-600">{legend}</p>
              <CsvExport table={toneFamilies(L, { Y, BT, brandName })} scope={cardScope("tone", "families", ctx)} />
              <ul>
                {L.families.map((f) => (
                  <Meter key={f.key} label={f.label} value={f.share} tick={Y?.[f.key]} mark={BT?.[f.key]}
                    markText={BT?.[f.key] != null ? `${brandName} ${pct(BT[f.key])}` : undefined} max={scale} valueText={pct(f.share)} />
                ))}
              </ul>
              {d.limited ? (
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-pink-300 bg-pink-50 p-3 text-sm text-slate-800">
                  <span>
                    {hidden.length ? `${hidden.length} more tone families, ` : ""}exact shares and the weekly trend come with Watchlist.
                  </span>
                  <Link to="/pricing" className={`${btn.link} min-h-[44px] inline-flex items-center`}>See plans&nbsp;→</Link>
                </div>
              ) : (
                L.weekly?.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <p className="text-sm text-slate-600">Weekly line: {cardScope("tone", "trend", ctx)}</p>
                    <div className="flex flex-wrap gap-2" role="group" aria-label="Tone family for the weekly line">
                      {L.families.map((f) => (
                        <button
                          key={f.key}
                          type="button"
                          aria-pressed={f.key === fam.key}
                          onClick={() => setPicked(f.key)}
                          className={`min-h-[40px] rounded-full px-3 text-sm font-semibold ${
                            f.key === fam.key ? "bg-slate-900 text-white" : "border border-slate-300 bg-white text-slate-800 hover:border-slate-900"
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                    <ToneTrend weekly={L.weekly} family={fam} />
                    <CsvExport table={toneWeekly(L)} scope={cardScope("tone", "trend", ctx)} />
                    {L.weekly.some((r) => r.withheld) && (
                      <p className="text-sm text-slate-600">Grey weeks have no figure.</p>
                    )}
                  </div>
                )
              )}
            </section>
            <Caveat>
              Tone is read from each push's wording by a model and grouped into five families; each app counts equally.
              {Y ? " Last year's labels come from a different labelling run, so read the year-ago tick as a rough guide." : ""}
            </Caveat>
          </div>
        );
      }}
    </Loadable>
  );
}
