// Explore > Trending and Explore > Mentions (REQUEST-2026-12-30; flags TRENDING / MENTIONS, off unless exactly "1").
//   /explore/trending        terms starting to spread: sparkline, status, countries, channels, first seen, examples
//   /explore/trending/:id    one term: trend line, last 14 days, where it spread first, shares by country / sector /
//                            channel, related terms, examples (seasonal terms: earlier years' peaks)
//   /explore/mentions        top and rising public figures, products, places, events, brands and hashtags by type
//   /explore/mentions/:id    one entity: who names it, trend, peak, named with, examples
// Signed out: this week's top five (the API's teaser); any filter opens the sign-up sheet (the API answers 401).
// Shares and indices only (utils/trending.js); nothing is computed here.
import React, { useEffect, useMemo, useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { ExploreShell } from "./Explore";
import { LockIcon, LockedSection, SignUpSheet, useSignUp } from "../../components/explore/SignUpGate";
import { Meter, Spark, box } from "../../components/explore/parts";
import StatusChip from "../../components/explore/StatusChip";
import GuideLink from "../../components/ui/GuideLink";
import { ErrorState, LoadingState } from "../../components/ui/States";
import useTrendLive from "../../components/explore/useTrendLive";
import { countryLabel } from "../../utils/countries";
import { marketName } from "../../utils/marketList";
import { btn } from "../../components/ui/tokens";
import { API_URL, MENTIONS_R4, MENTIONS_V3, RUN5_WEB, RUN6_WEB, TRENDING_WEEKS } from "../../flags.js";
import { MARKET_KEY } from "../../utils/marketWeek";
import { STORE_KEY as CHECK_MARKET_KEY } from "../../utils/tools/checkMarket";
import { cleanJoin, errorKind, fetchExplore, retryText } from "../../utils/explore";
import {
  BAND_LABELS, CHANNEL_LABELS, INTRO, WINDOW_LABELS, dayText, entityHref, growthText, isDefaultView,
  listJoin, listParams, namesOf, pctText, periodText, readTrendFilters, readView, canonFilters, loadCanonMarkets, mentionTypes, mentionsIntro, mentionsLine, featureGone, liveViews, shownView, statusOf, seriesRows, sparkRows, termHref, viewHref,
  weeksAgoText, writeTrendFilters, servedRangeText, noveltyNote, mentionSections, mentionSectorTabs, filterTypesBySector, defaultMentionSector, novelFallback, optionText, risingEmptyText, VIEWS,
  mentionsView,
} from "../../utils/trending";
import InferredChip from "../../components/explore/InferredChip";
import {
  PAST_EMPTY_LINE, THIN_LINE, WEEKS_NOTE, afterGap, downloadWeekCsv, gapText, lockedLine, missingWeekText, readWeek,
  weekGaps, weekHref, weekLabel, weekOptions, weekRangeText,
} from "../../utils/trendWeeks";

// The canonical market list (GET /web/explore/markets) for the sector picker; null until it answers or on failure.
function useCanonMarkets() {
  const [canon, setCanon] = useState(null);
  useEffect(() => {
    let live = true;
    loadCanonMarkets(API_URL).then((m) => live && setCanon(m));
    return () => {
      live = false;
    };
  }, []);
  return canon;
}

function useTrend(path, params, { skip = false } = {}) {
  const canon = useCanonMarkets();
  const { isAuthenticated, isLoading, getAccessTokenSilently } = useAuth0();
  const [state, setState] = useState({ loading: true });
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify(params || {});
  useEffect(() => {
    if (isLoading) return undefined;
    if (skip) {
      setState({ skipped: true });
      return undefined;
    }
    let live = true;
    setState({ loading: true });
    (async () => {
      let token;
      if (isAuthenticated) {
        try {
          token = await getAccessTokenSilently();
        } catch {
          token = undefined;
        }
      }
      return fetchExplore(API_URL, path, params || {}, { token });
    })().then((data) => live && setState({ data }), (error) => live && setState({ error }));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, key, isAuthenticated, isLoading, attempt, skip]);
  // Countries under their full names, sectors from the canonical market list (utils/trending canonFilters).
  const data = useMemo(() => (state.data && state.data.filters ? { ...state.data, filters: canonFilters(state.data.filters, canon, { soon: RUN5_WEB }) } : state.data), [state.data, canon]);
  return { ...state, data, canon, retry: () => setAttempt((a) => a + 1) };
}

function Failed({ state, what }) {
  const { pathname, search } = useLocation();
  const kind = errorKind(state.error);
  const live = useTrendLive();
  const feature = pathname.startsWith("/explore/mentions") ? "mentions" : "trending";
  // No build yet (503), the feature off at the API (a list 404) or the probe says it is not served: go to Explore,
  // never an empty, warming or broken page.
  if ((what === "list" ? featureGone(state.error) : statusOf(state.error) === 503) || (live.done && !live[feature]))
    return <Navigate to="/explore" replace />;
  if (kind === "sign_in") return <LockedSection section="filters" returnTo={pathname + search} />;
  if (kind === "unavailable")
    return (
      <p role="status" className={`${box} text-sm text-slate-700`}>
        We have nothing on this {what} yet.{" "}
        <Link to={what === "term" ? "/explore/trending" : "/explore/mentions"} className="font-semibold text-pink-700 hover:underline">
          See the full list&nbsp;→
        </Link>
      </p>
    );
  return <ErrorState onRetry={state.retry}>{retryText(state.error)}</ErrorState>;
}

function Intro({ kind, text = null }) {
  return <p className="max-w-3xl text-base text-slate-700 sm:text-sm" data-intro={kind}>{text || INTRO[kind]}</p>;
}

const selectCls = "min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-500";

// The filter row: day or week, country, sector, channel (and type on Mentions), from the API's own filters block.
function TrendFilters({ filters, f, onChange, signedOut, onLocked, types = null }) {
  if (!filters) return null;
  const pick = (k) => (e) => (signedOut ? onLocked({ ...f, [k]: e.target.value }) : onChange({ ...f, [k]: e.target.value }));
  const sel = (k, label, options) => (
    <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
      <span className="flex items-center gap-1">{signedOut ? <LockIcon /> : null}{label}</span>
      <select className={selectCls} value={f[k]} onChange={pick(k)} aria-label={label}>
        {options.map(([v, l, soon]) => (
          <option key={v} value={v} disabled={soon || undefined}>{optionText(l, soon, RUN6_WEB)}</option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="flex flex-wrap items-end gap-3" data-trend-filters>
      {sel("window", "Look-back", (filters.windows || []).map((w) => [w.key, WINDOW_LABELS[w.key] || w.key]))}
      {sel("market", "Country", [["all", "All countries"], ...(filters.markets || []).map((m) => [m.key, m.label, RUN6_WEB && m.available === false])])}
      {sel("sector", "Sector", [["all", "All sectors"], ...(filters.sectors || []).map((m) => [m.key, m.label, !!m.soon])])}
      {sel("channel", "Channel", (filters.channels || ["all"]).map((c) => [c, CHANNEL_LABELS[c] || c]))}
      {types ? sel("type", "Type", [["all", "Every type"], ...Object.entries(types)]) : null}
    </div>
  );
}

function Examples({ rows }) {
  if (!rows?.length) return null;
  return (
    <ul className="space-y-1.5" aria-label="Example messages">
      {rows.map((x, i) => (
        <li key={i} className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-800">
          <span className="block">&ldquo;{RUN6_WEB ? cleanJoin(x.text) : x.text}&rdquo;</span>
          <span className="mt-0.5 block text-xs text-slate-600">
            {[x.brand, CHANNEL_LABELS[x.channel] || x.channel, dayText(x.date)].filter(Boolean).join(" · ")}
          </span>
        </li>
      ))}
    </ul>
  );
}

function useListFilters(base) {
  const { search } = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, isLoading } = useAuth0();
  const f = readTrendFilters(search);
  const signedOut = !isAuthenticated && !isLoading;
  const [sheet, setSheet] = useState(null);
  const locked = signedOut && !isDefaultView(f);
  useEffect(() => {
    if (locked) setSheet(base + search);
  }, [locked, base, search]);
  return {
    f: signedOut ? readTrendFilters("") : f,
    signedOut,
    onChange: (next) => navigate(viewHref(base, readView(search).key, next), { replace: true }),
    onLocked: (next) => setSheet(`${base}${writeTrendFilters(next)}`),
    sheet: sheet ? <SignUpSheet section="filters" returnTo={sheet} onClose={() => setSheet(null)} /> : null,
  };
}

function TeaserLine({ data }) {
  const { pathname } = useLocation();
  const signUp = useSignUp(pathname);
  if (!data?.limited) return null;
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
      {data.sign_up_line}
      <button type="button" onClick={signUp} className={`${btn.link} inline-flex min-h-[44px] items-center`}>
        Sign up free&nbsp;→
      </button>
    </p>
  );
}

// ------------------------------------------------------------------------------------------------ Trending list
// past: a past week's row (no examples; a term page link only when the build has one, has_page).
function TermRow({ t, filters, past = false }) {
  const linked = !past || t.has_page;
  return (
    <li className={`${box} space-y-3`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            {linked ? (
              <Link to={termHref(t.term_id)} className="text-lg font-semibold text-slate-900 hover:text-pink-700 hover:underline">
                {t.term}
              </Link>
            ) : (
              <span className="text-lg font-semibold text-slate-900">{t.term}</span>
            )}
            <StatusChip status={t.status} label={t.status_label} />
          </div>
          <p className="text-sm text-slate-700">
            {[growthText(t.growth_index), t.share_pct != null ? `in ${pctText(t.share_pct)} of messages` : null, BAND_LABELS[t.breadth_band]]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <p className="text-xs text-slate-600">
            {[
              t.markets?.length ? listJoin(namesOf(t.markets, filters?.markets)) : null,
              t.channels?.length ? listJoin(t.channels.map((c) => CHANNEL_LABELS[c] || c)) : null,
              t.first_seen ? `first seen ${dayText(t.first_seen, true)}` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <Spark rows={sparkRows(t.spark)} label={`${t.term}: trend over the look-back`} />
      </div>
      <Examples rows={(t.examples || []).slice(0, 3)} />
    </li>
  );
}

// One New / Breaking out concept: variants, when and where it started, how far it has spread, examples.
function ConceptRow({ c, filters }) {
  const sectors = namesOf(c.first_sectors, filters?.sector_names).map((s) => String(s).toLowerCase());
  const markets = namesOf(c.first_markets, filters?.markets);
  const others = (c.variants || []).filter((v) => v !== c.label);
  return (
    <li className={`${box} space-y-3`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link to={termHref(c.concept_id)} className="text-lg font-semibold text-slate-900 hover:text-pink-700 hover:underline">{c.label}</Link>
            <StatusChip status={c.status} label={c.status_label} />
            {c.mention_type ? <span className="text-xs text-slate-600">also in Mentions</span> : null}
          </div>
          {others.length ? <p className="text-sm text-slate-600">Also as {listJoin(others.map((v) => `\u201c${v}\u201d`))}</p> : null}
          <p className="text-sm text-slate-700">
            {[c.first_seen ? `First seen ${dayText(c.first_seen, true)}${c.weeks_since_first != null ? ` (${weeksAgoText(c.weeks_since_first)})` : ""}` : null,
              sectors.length ? `first used by ${listJoin(sectors)} brands${markets.length ? ` in ${listJoin(markets)}` : ""}` : null].filter(Boolean).join(", ")}
          </p>
          <p className="text-xs text-slate-600">
            {[c.spread?.markets?.length ? `Now in ${listJoin(namesOf(c.spread.markets, filters?.markets))}` : null,
              c.spread?.channels?.length ? listJoin(c.spread.channels.map((x) => CHANNEL_LABELS[x] || x)) : null,
              c.spread?.sector_share_pct != null ? `${pctText(c.spread.sector_share_pct)} of sectors` : null,
              BAND_LABELS[c.spread?.breadth_band]].filter(Boolean).join(" \u00b7 ")}
          </p>
        </div>
        <Spark rows={sparkRows(c.spark)} label={`${c.label}: weekly use since before it first appeared`} />
      </div>
      <Examples rows={(c.examples || []).slice(0, 3)} />
    </li>
  );
}

function ViewTabs({ view, f, tabs }) {
  const views = liveViews(tabs);
  if (views.length < 2) return null;     // no novelty build yet: just the list, no tabs
  return (
    <nav aria-label="Trending views" className="flex flex-wrap gap-2">
      {views.map((v) => (
        <Link key={v.key} to={viewHref("/explore/trending", v.key, f)} title={v.hint} aria-current={view.key === v.key ? "page" : undefined}
          className={`inline-flex min-h-[44px] items-center rounded-full border px-4 text-sm font-semibold ${view.key === v.key ? "border-pink-700 bg-pink-50 text-pink-800" : "border-slate-200 text-slate-700 hover:border-slate-300"}`}>
          {v.label}
        </Link>
      ))}
    </nav>
  );
}

// Trending past weeks (TRENDING_WEEKS): "This week" plus every past week newest first. A week this tier cannot open
// is marked; picking it opens the sign-up sheet (signed out) or says what paid plans add. The day window has no
// past weeks, so the picker is disabled there. Hidden when the API has no past weeks.
function WeekPicker({ data, week, f, view, signedOut, onLockedWeek }) {
  const navigate = useNavigate();
  const opts = weekOptions(data, { run6: RUN6_WEB });
  if (opts.length < 2) return null;
  const day = f.window === "day";
  const tag = signedOut ? " (free account)" : " (paid plans)";
  const gaps = weekGaps(data.weeks_available);
  const pick = (e) => {
    const v = e.target.value;
    const o = opts.find((x) => x.value === v);
    if (o?.noData) return undefined;
    if (o?.locked) return onLockedWeek(v);
    return navigate(weekHref("/explore/trending", view.key, f, v || null));
  };
  return (
    <div className="space-y-1" data-week-picker>
      <label className="flex max-w-xs flex-col gap-1 text-xs font-semibold text-slate-600">
        <span>Week</span>
        <select className={selectCls} value={day ? "" : week || ""} onChange={pick} disabled={day} aria-label="Week">
          {opts.map((o) => (
            <option key={o.value || "now"} value={o.value} disabled={o.noData || undefined}>{o.locked ? `${o.label}${tag}` : o.label}</option>
          ))}
        </select>
      </label>
      <p className="text-xs text-slate-600">{day ? "Past weeks use the weekly list. Switch the look-back to Last week to pick one." : WEEKS_NOTE}</p>
      {gaps.length ? <p className="text-xs text-slate-600" data-week-gaps>{gaps.map(gapText).join(" ")}</p> : null}
    </div>
  );
}

// A past week this tier cannot open, or one the API does not have: a plain line and the way on, never an error box.
function WeekGate({ kind, week, returnTo }) {
  const signUp = useSignUp(returnTo);
  if (kind === "missing")
    return (
      <p role="status" className={`${box} text-sm text-slate-700`} data-week-gate="missing">
        {missingWeekText(week)}{" "}
        <Link to="/explore/trending?view=trending" className="font-semibold text-pink-700 hover:underline">See this week&nbsp;→</Link>
      </p>
    );
  return (
    <p role="status" className={`${box} flex flex-wrap items-center gap-2 text-sm text-slate-700`} data-week-gate={kind}>
      {lockedLine(kind === "sign_up" ? "public" : "free")}
      {kind === "sign_up" ? (
        <button type="button" onClick={signUp} className={`${btn.link} inline-flex min-h-[44px] items-center`}>Sign up free&nbsp;→</button>
      ) : (
        <Link to="/pricing" className={`${btn.link} inline-flex min-h-[44px] items-center`}>See plans&nbsp;→</Link>
      )}
    </p>
  );
}

function WeekCsv({ params }) {
  const { getAccessTokenSilently } = useAuth0();
  const [err, setErr] = useState(false);
  const go = async () => {
    setErr(false);
    try {
      await downloadWeekCsv(API_URL, params, await getAccessTokenSilently());
    } catch {
      setErr(true);
    }
  };
  return (
    <p className="text-sm">
      <button type="button" onClick={go} className={`${btn.link} inline-flex min-h-[44px] items-center`}>Download this week as CSV</button>
      {err ? <span className="ml-2 text-slate-700">The download did not work. Please try again.</span> : null}
    </p>
  );
}

const NOVEL_EMPTY = {
  new: "Nothing brand new has spread across enough brands in this view yet.",
  breaking_out: "Nothing is breaking out in this view yet.",
};

export function TrendingPage() {
  const { f, signedOut, onChange: changeFilters, onLocked, sheet } = useListFilters("/explore/trending");
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const asked = readView(search);
  // A past week (?week=, TRENDING_WEEKS): the weekly Rising and seasonal list as it was that week.
  const week = TRENDING_WEEKS && f.window !== "day" ? readWeek(search) : null;
  const listView = VIEWS.find((v) => v.api === "trending");
  const params = week ? { ...listParams(f), tab: "trending", week } : { ...listParams(f), ...(asked.api === "trending" ? { tab: "trending" } : {}) };
  const state = useTrend("trending", params);
  const data = state.data;
  const view = week ? listView : shownView(asked, data);
  const novel = view.api === "new";
  const past = !!(week && data?.past_week);
  const onChange = week ? (next) => navigate(weekHref("/explore/trending", view.key, next, next.window === "day" ? null : week), { replace: true }) : changeFilters;
  // Picker list when the list answer failed (a locked or missing week): the public weeks index.
  const weekStatus = week && state.error ? statusOf(state.error) : 0;
  const index = useTrend("trending/weeks", {}, { skip: !weekStatus });
  const pickerData = data?.weeks_available ? data : index.data?.weeks ? {
    weeks_available: index.data.weeks, current_week: index.data.current,
    weeks_open: index.data.weeks.slice(0, signedOut ? index.data.open?.public ?? 4 : index.data.open?.free ?? 12),
  } : null;
  const [weekSheet, setWeekSheet] = useState(null);
  const [upsell, setUpsell] = useState(false);
  const onLockedWeek = (w) => {
    const href = weekHref("/explore/trending", view.key, f, w);
    if (signedOut) setWeekSheet(href);
    else setUpsell(true);
  };
  const rows = novel ? (data?.items || []).filter((c) => c.status === view.status) : data?.items || [];
  // run 5 item 10: New / Breaking out empty -> the rising list, read once, for an honest "instead" list
  const needFallback = RUN5_WEB && novel && !!data && !rows.length;
  const rising = useTrend("trending", { ...listParams(f), tab: "trending" }, { skip: !needFallback });
  const fallback = needFallback ? novelFallback(view, data, rising.data, { run6: RUN6_WEB }) : null;
  return (
    <ExploreShell path="/explore/trending" title="Explore: trending terms" next={{ to: "/explore/mentions", label: "See who and what brands name" }} asOf={data?.data_to || null}>
      <Intro kind="trending" />
      <GuideLink id={week ? "trending-weeks" : "explore-trending"} />
      {data ? <ViewTabs view={view} f={f} tabs={data.tabs} /> : null}
      <TrendFilters filters={data?.filters} f={f} onChange={onChange} signedOut={signedOut} onLocked={onLocked} />
      {TRENDING_WEEKS && pickerData ? (
        <WeekPicker data={pickerData} week={week} f={f} view={view} signedOut={signedOut} onLockedWeek={onLockedWeek} />
      ) : null}
      {upsell ? <WeekGate kind="upgrade" week={week} returnTo={pathname + search} /> : null}
      {state.loading ? (
        <LoadingState label="Loading…" />
      ) : weekStatus === 404 || weekStatus === 400 ? (
        <WeekGate kind="missing" week={week} returnTo={pathname + search} />
      ) : weekStatus === 401 || weekStatus === 403 ? (
        <WeekGate kind={weekStatus === 401 ? "sign_up" : "upgrade"} week={week} returnTo={pathname + search} />
      ) : state.error ? (
        <Failed state={state} what="list" />
      ) : (
        <div className="space-y-4">
          {past ? (
            <p className="text-sm text-slate-600" data-trend-range data-week={week}>
              {weekLabel(week, data.current_week)}: {weekRangeText(data.period || week)}
              {afterGap(week, data.weeks_available) ? ` · ${THIN_LINE}` : ""}
            </p>
          ) : RUN5_WEB ? (
            <p className="text-sm text-slate-600" data-trend-range>
              {servedRangeText(data, f.window)}
              {novel && noveltyNote(data) ? ` · ${noveltyNote(data)}` : ""}
            </p>
          ) : data.period ? <p className="text-sm text-slate-600">{periodText(data.period)}</p> : null}
          <TeaserLine data={data} />
          {past && data.limit_line ? (
            <p className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
              {data.limit_line}
              <Link to="/pricing" className={`${btn.link} inline-flex min-h-[44px] items-center`}>See plans&nbsp;→</Link>
            </p>
          ) : null}
          {TRENDING_WEEKS && data.tier === "paid" && !novel && f.window === "week" ? (
            <WeekCsv params={{ ...listParams(f), ...(week ? { week } : {}) }} />
          ) : null}
          {fallback ? (
            <div className="space-y-3" data-novel-fallback={fallback.kind}>
              <p role="status" className="text-base font-semibold text-slate-900">{fallback.line}</p>
              <ol className="space-y-3">
                {fallback.kind === "concept"
                  ? fallback.rows.map((c) => <ConceptRow key={c.concept_id} c={c} filters={data.filters} />)
                  : fallback.rows.map((t) => <TermRow key={t.term_id} t={t} filters={rising.data?.filters || data.filters} />)}
              </ol>
            </div>
          ) : rows.length ? (
            <ol className="space-y-3">
              {novel
                ? rows.map((c) => <ConceptRow key={c.concept_id} c={c} filters={data.filters} />)
                : rows.map((t) => <TermRow key={t.term_id} t={t} filters={data.filters} past={past} />)}
            </ol>
          ) : (
            <p role="status" className={`${box} text-sm text-slate-700`} data-trend-empty>{novel ? NOVEL_EMPTY[view.status] : past ? PAST_EMPTY_LINE : data.empty_line}</p>
          )}
        </div>
      )}
      {sheet}
      {weekSheet ? <SignUpSheet section="filters" returnTo={weekSheet} onClose={() => setWeekSheet(null)} /> : null}
    </ExploreShell>
  );
}

// ------------------------------------------------------------------------------------------------ term / entity pages
function TrendLine({ rows, label }) {
  const data = seriesRows(rows, rows?.[0]?.day ? "day" : "week");
  if (!data.some((r) => r.index != null)) return null;
  return (
    <div className="h-48 w-full" role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -24 }}>
          <XAxis dataKey="label" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
          <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
          <Tooltip formatter={(v) => [v, "Index (100 = its peak)"]} />
          <Line type="monotone" dataKey="index" stroke="#be185d" strokeWidth={2} dot={false} connectNulls={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function Shares({ title, rows, names, nameOf = null }) {
  if (!rows?.length) return null;
  const max = Math.max(...rows.map((r) => r.share_pct || 0), 1);
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <ul className="space-y-1.5">
        {rows.map((r) => (
          <Meter key={r.key} label={nameOf ? nameOf(r.key, r.label) : r.label || (names && names[r.key]) || CHANNEL_LABELS[r.key] || r.key} value={r.share_pct || 0} max={max} valueText={pctText(r.share_pct)} />
        ))}
      </ul>
    </div>
  );
}

function Card({ title, children }) {
  return (
    <section className={`${box} space-y-3`}>
      {title ? <h2 className="text-base font-semibold text-slate-900">{title}</h2> : null}
      {children}
    </section>
  );
}

function useMetaNames(kind) {
  const state = useTrend(kind, {});
  const fl = state.data?.filters;
  return {
    markets: Object.fromEntries((fl?.markets || []).map((m) => [m.key, m.label])),
    sectors: Object.fromEntries((fl?.sector_names || fl?.sectors || []).map((m) => [m.key, m.label])),
    types: kind === "mentions" ? mentionTypes(state.data) : [],
  };
}

export function TrendingTermPage() {
  const { id } = useParams();
  const state = useTrend(`trending/${encodeURIComponent(id)}`, {});
  const names = useMetaNames("trending");
  const t = state.data ? { ...state.data, term: state.data.term || state.data.label } : null;
  const isConcept = t?.kind === "concept";
  return (
    <ExploreShell path="/explore/trending" title={t?.term ? `Trending: ${t.term}` : "Trending term"} heading={t?.term || "Trending term"}
      next={{ to: "/explore/trending", label: "Back to what is new" }}>
      <Intro kind="trending" />
      {state.loading ? (
        <LoadingState label="Loading…" />
      ) : state.error ? (
        <Failed state={state} what="term" />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
            <StatusChip status={t.status} label={t.status_label} />
            {t.first_seen ? <span>First seen {dayText(t.first_seen, true)}</span> : null}
            {t.peak ? <span>· peaked {dayText(t.peak, true)}</span> : null}
          </div>
          {isConcept ? (
            <Card title="Where it started">
              {(t.variants || []).length > 1 ? <p className="text-sm text-slate-700">Variants counted together: {listJoin(t.variants.map((v) => `\u201c${v}\u201d`))}.</p> : null}
              {t.first_sectors?.length ? (
                <p className="text-sm text-slate-700">
                  First used by {listJoin(t.first_sectors.map((s) => String(names.sectors[s] || s).toLowerCase()))} brands
                  {t.first_markets?.length ? ` in ${listJoin(t.first_markets.map((m) => names.markets[m] || countryLabel(m)))}` : ""}
                  {t.first_seen ? `, ${dayText(t.first_seen, true)}` : ""}.
                </p>
              ) : null}
              {t.spread_path?.length ? (
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-slate-900">How it spread</h3>
                  <ol className="space-y-0.5 text-sm text-slate-700">
                    {t.spread_path.map((s, i) => (
                      <li key={i}>
                        {dayText(s.date)}: {[names.markets[s.market] || countryLabel(s.market), names.sectors[s.sector] || s.sector, CHANNEL_LABELS[s.channel] || s.channel].filter(Boolean).join(", ")}
                      </li>
                    ))}
                  </ol>
                </div>
              ) : null}
            </Card>
          ) : null}
          <Card title="Trend">
            <TrendLine rows={t.weekly} label={`${t.term}: weekly trend, 100 = its highest week`} />
            {t.daily?.length ? (
              <>
                <h3 className="text-sm font-semibold text-slate-900">Last 14 days</h3>
                <TrendLine rows={t.daily} label={`${t.term}: last 14 days`} />
              </>
            ) : null}
            {t.history_years?.length ? (
              <p className="text-sm text-slate-700">
                Earlier years peaked {listJoin(t.history_years.map((y) => `${dayText(y.peak_week)} ${y.year}`))}.
              </p>
            ) : null}
            <p className="text-xs text-slate-600">Index of the term&apos;s own share of messages, 100 = its highest point.</p>
          </Card>
          <Card title="Where it shows up">
            <div className="grid gap-6 sm:grid-cols-3">
              <Shares title="By country" rows={t.markets} nameOf={countryLabel} />
              <Shares title="By sector" rows={t.sectors} nameOf={(k, l) => names.sectors[k] || marketName(k, l)} />
              <Shares title="By channel" rows={t.channels} />
            </div>
            {t.spread?.length ? (
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-slate-900">Where it spread first</h3>
                <ol className="space-y-0.5 text-sm text-slate-700">
                  {t.spread.slice(0, 8).map((s, i) => (
                    <li key={i}>
                      {dayText(s.date)}: {[names.markets[s.market] || countryLabel(s.market), names.sectors[s.sector] || s.sector].filter(Boolean).join(", ")}
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}
          </Card>
          {t.related?.length ? (
            <Card title="Moves with it">
              <ul className="flex flex-wrap gap-2">
                {t.related.map((r) => (
                  <li key={r.term_id}>
                    <Link to={termHref(r.term_id)} className="inline-flex min-h-[44px] items-center rounded-full border border-slate-200 px-3 text-sm font-semibold text-slate-800 hover:border-pink-300 hover:text-pink-700">
                      {r.term}
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
          {t.examples?.length ? (
            <Card title="Examples">
              <Examples rows={t.examples} />
            </Card>
          ) : null}
        </div>
      )}
    </ExploreShell>
  );
}

// ------------------------------------------------------------------------------------------------ Mentions
function EntityRow({ e }) {
  return (
    <li className="flex items-center justify-between gap-3 border-t border-slate-100 py-2 first:border-t-0">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Link to={entityHref(e.entity_id)} className="truncate text-sm font-semibold text-slate-900 hover:text-pink-700 hover:underline">
            {e.label}
          </Link>
          <StatusChip status={e.status} label={e.status_label} />
        </div>
        <p className="text-xs text-slate-600">
          {[e.share_pct != null ? `${pctText(e.share_pct)} of messages` : null, e.growth_index != null ? growthText(e.growth_index) : null]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      <Spark rows={sparkRows(e.spark)} label={`${e.label}: trend`} />
    </li>
  );
}

function TypeGroup({ g: raw }) {
  // run 5 item 7: each name in one section only (utils/trending mentionSections)
  const g = RUN5_WEB ? { ...raw, ...mentionSections(raw) } : raw;
  return (
    <section className={`${box} space-y-3`}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-base font-semibold text-slate-900">{g.label}</h2>
        {g.inferred ? <InferredChip model={MENTIONS_R4 ? g.model : null} /> : null}
      </div>
      {MENTIONS_R4 && g.inferred && g.care ? <p className="text-sm text-amber-900" data-care>{g.care}</p> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">Most named</h3>
          {g.top?.length ? <ul>{g.top.map((e) => <EntityRow key={e.entity_id} e={e} />)}</ul> : <p className="py-2 text-sm text-slate-500">{RUN5_WEB ? "Nothing else named often this week." : "–"}</p>}
        </div>
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">Rising</h3>
          {g.rising?.length ? <ul>{g.rising.map((e) => <EntityRow key={e.entity_id} e={e} />)}</ul> : <p className="py-2 text-sm text-slate-500">{RUN6_WEB ? risingEmptyText(g.top) : RUN5_WEB ? "Nothing else rising this week." : "–"}</p>}
        </div>
      </div>
      {RUN5_WEB && g.past?.length ? (
        <p className="text-sm text-slate-600" data-past-peak>
          Past their peak:{" "}
          {g.past.map((e, i) => (
            <React.Fragment key={e.entity_id}>
              {i ? ", " : ""}
              <Link to={entityHref(e.entity_id)} className="font-semibold text-slate-800 hover:text-pink-700 hover:underline">{e.label}</Link>
            </React.Fragment>
          ))}
        </p>
      ) : null}
    </section>
  );
}

// Run 5 item 7: the visitor's saved market (Watch's "This week in", the send-time check), read once.
function savedMarkets() {
  try {
    return [window.localStorage.getItem(MARKET_KEY), window.localStorage.getItem(CHECK_MARKET_KEY)].filter(Boolean);
  } catch {
    return [];
  }
}

function SectorTabs({ tabs, current, onPick }) {
  if (!tabs.length) return null;
  const all = [{ key: "all", label: "All sectors" }, ...tabs];
  return (
    <nav aria-label="Mentions by sector" className="flex flex-wrap gap-2" data-mention-sectors>
      {all.map((t) => (
        <button key={t.key} type="button" onClick={() => onPick(t.key)} aria-pressed={current === t.key}
          className={`inline-flex min-h-[44px] items-center rounded-full border px-4 text-sm font-semibold ${current === t.key ? "border-pink-700 bg-pink-50 text-pink-800" : "border-slate-200 text-slate-700 hover:border-slate-300"}`}>
          {t.label}
        </button>
      ))}
    </nav>
  );
}

export function MentionsPage() {
  const { f, signedOut, onChange, onLocked, sheet } = useListFilters("/explore/mentions");
  const state = useTrend("mentions", listParams(f));
  const data = mentionsView(state.data, MENTIONS_V3, MENTIONS_R4);
  // run 5 item 7: sector tabs over this answer's rows (only when no sector filter is applied at the API)
  const tabs = RUN5_WEB && data && f.sector === "all" ? mentionSectorTabs(data.types, state.canon) : [];
  const [picked, setPicked] = useState(null);
  const sector = picked || (tabs.length ? defaultMentionSector(tabs, savedMarkets(), state.canon) : "all");
  const groups = RUN5_WEB ? filterTypesBySector(data?.types, sector, state.canon) : data?.types;
  return (
    <ExploreShell path="/explore/mentions" title="Explore: mentions" purpose={data ? mentionsLine(mentionTypes(data)) : null}
      next={{ to: "/explore/trending", label: "See what is new in brand messages" }} asOf={data?.data_to || null}>
      <Intro kind="mentions" text={data ? mentionsIntro(mentionTypes(data)) : null} />
      <GuideLink id="explore-mentions" />
      <TrendFilters filters={data?.filters} f={f} onChange={onChange} signedOut={signedOut} onLocked={onLocked} types={data?.type_labels || null} />
      {state.loading ? (
        <LoadingState label="Loading…" />
      ) : state.error ? (
        <Failed state={state} what="list" />
      ) : (
        <div className="space-y-4">
          {RUN5_WEB ? <p className="text-sm text-slate-600" data-trend-range>{servedRangeText(data, f.window)}</p> : data.period ? <p className="text-sm text-slate-600">{periodText(data.period)}</p> : null}
          <TeaserLine data={data} />
          <SectorTabs tabs={tabs} current={sector} onPick={setPicked} />
          {data.empty_line ? <p role="status" className={`${box} text-sm text-slate-700`}>{data.empty_line}</p> : null}
          {(groups || []).filter((g) => g.top?.length || g.rising?.length).map((g) => (
            <TypeGroup key={g.key} g={g} />
          ))}
          {RUN5_WEB && sector !== "all" && !(groups || []).some((g) => g.top?.length || g.rising?.length) ? (
            <p role="status" className={`${box} text-sm text-slate-700`}>No names stand out in {marketName(sector).toLowerCase()} messages this week. See all sectors above.</p>
          ) : null}
          <p className="text-xs text-slate-600">Shares of messages that name each one. People are public figures only.</p>
        </div>
      )}
      {sheet}
    </ExploreShell>
  );
}

export function MentionsEntityPage() {
  const { id } = useParams();
  const state = useTrend(`mentions/${encodeURIComponent(id)}`, {});
  const names = useMetaNames("mentions");
  const e = state.data;
  return (
    <ExploreShell path="/explore/mentions" title={e?.label ? `Mentions: ${e.label}` : "Mention"} heading={e?.label || "Mention"}
      next={{ to: "/explore/mentions", label: "Back to every mention" }}>
      <Intro kind="mentions" text={names.types.length ? mentionsIntro(names.types) : null} />
      {state.loading ? (
        <LoadingState label="Loading…" />
      ) : state.error ? (
        <Failed state={state} what="entity" />
      ) : (
        <div className="space-y-6">
          <div className="space-y-1">
            {e.description ? <p className="text-sm text-slate-600">{e.description}</p> : null}
            {e.summary_line ? <p className="text-base font-semibold text-slate-900">{e.summary_line}</p> : null}
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
              <StatusChip status={e.status} label={e.status_label} />
              {MENTIONS_V3 && e.fine_types?.length ? (
                <span className="inline-flex flex-wrap items-center gap-1.5" data-fine-types>
                  {e.fine_types.map((t) => <span key={t.key} className="rounded-full bg-slate-100 px-2 py-0.5 text-[12px] font-semibold text-slate-800">{t.label}</span>)}
                  <InferredChip model={MENTIONS_R4 ? e.inferred_model : null} />
                </span>
              ) : null}
              {MENTIONS_R4 && e.fine_types?.find((t) => t.care) ? <span className="text-amber-900" data-care>{e.fine_types.find((t) => t.care).care}</span> : null}
              {e.share_pct != null ? <span>{pctText(e.share_pct)} of messages</span> : null}
              {e.aliases_merged?.length ? <span>· also as {listJoin(e.aliases_merged)}</span> : null}
            </div>
          </div>
          <Card title="Trend">
            <TrendLine rows={e.weekly} label={`${e.label}: weekly trend, 100 = its highest week`} />
            <p className="text-xs text-slate-600">Index of its own share of messages, 100 = its highest point.</p>
          </Card>
          <Card title="Who names it">
            <div className="grid gap-6 sm:grid-cols-3">
              <Shares title="By sector" rows={e.sectors} nameOf={(k, l) => names.sectors[k] || marketName(k, l)} />
              <Shares title="By country" rows={e.markets} nameOf={countryLabel} />
              <Shares title="By channel" rows={e.channels} />
            </div>
          </Card>
          {e.co_mentions?.length ? (
            <Card title="Named with">
              <ul className="flex flex-wrap gap-2">
                {e.co_mentions.map((c) => (
                  <li key={c.entity_id}>
                    <Link to={entityHref(c.entity_id)} className="inline-flex min-h-[44px] items-center rounded-full border border-slate-200 px-3 text-sm font-semibold text-slate-800 hover:border-pink-300 hover:text-pink-700">
                      {c.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
          {e.examples?.length ? (
            <Card title="Examples">
              <Examples rows={e.examples} />
            </Card>
          ) : null}
        </div>
      )}
    </ExploreShell>
  );
}
