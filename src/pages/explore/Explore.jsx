// Explore v2 (insights spec 2026-12-10): start from all markets, then filter down. Tabs, one message each:
//   /explore          Overview: findings, four headline shares vs a year ago, one card per market (weekly index)
//   /explore/when     When a market pushes: hour x weekday heat map, weekday shares, cadence, length, night share
//   /explore/tone     Tone: five tone families (top 3 free, all + weekly trend with Watchlist)
//   /explore/compare  Brand vs brand and vs its market (2 brands free, up to 6 with Watchlist; decision 35)
//   /explore/rankings Ranked tables per market (top 3 free, full + CSV export with Watchlist; decisions 34 + 35)
//   /explore/search   Search pushes, word for word (sign-in needed: free)
//   Campaigns joins as a tab only with VITE_FEATURE_CAMPAIGN_INSIGHTS=1 (labels refreshed); /campaign-insights.
//   /explore/email    Brand newsletters by market (VITE_FEATURE_EMAIL_INSIGHTS=1; pages/explore/ExploreEmail.jsx)
// Every filtered tab shares the sticky filter bar (market, brand, window, same weeks last year), kept in the URL.
// Above it, the channel switch (All push / Mobile push / Web push / Email; channels, 2026-12-20) on Overview,
// When, Tone and Rankings: ?channel= travels with the filters and the API cuts each view to it.
// Filters a tab cannot use show disabled with the reason; each card says its scope (utils/explore CARDS).
// Figures come pre-built from /web/explore/* (hub/pipelines/explore/build_explore.py); nothing is computed here.
// Decision 36 (sign-up gate): signed out, only Overview and When open. Tone, Rankings, Compare brands, Search pushes
// and the brand overlay show a lock and a sign-up sheet (components/explore/SignUpGate.jsx); the API answers 401.
import React, { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { NavLink, Navigate, useLocation, useNavigate } from "react-router-dom";

import AppShell from "../../components/layout/AppShell";
import ChannelSwitch from "../../components/explore/ChannelSwitch";
import FilterBar from "../../components/explore/FilterBar";
import { LockIcon, LockedSection, SignUpSheet } from "../../components/explore/SignUpGate";
import { BrandStrip, ExploreCompareSection, ExploreRankingsSection } from "../../components/explore/BrandSections";
import { ExploreOverviewSection, ExploreToneSection, ExploreWhenSection, useExplore } from "../../components/explore/Sections";
import { NextStep, PageHead } from "../../components/ui/PageHead";
import { ErrorState, LoadingState } from "../../components/ui/States";
import { API_URL, CAMPAIGN_INSIGHTS, EMAIL_INSIGHTS, MARKET_PICKERS, RUN9_WEB, SEARCH_COVERAGE, TONE_HELD } from "../../flags.js";
import useTrendLive from "../../components/explore/useTrendLive";
import { EXPLORE_TABS, MAIN_NAV, exploreTabs, withKeptFilters } from "../../nav.js";
import {
  TAB_FILTERS, askedSector, cardScope, exploreBrandByKey, loadMeta, readFilters, retryText, searchExploreBrands, sectorLinkState, signedOutView,
  topExploreBrands, writeFilters,
} from "../../utils/explore";
import { isComingSoon, marketName } from "../../utils/marketList.js";

const Search = lazy(() => import("../Search"));

// Explore's pages as underlined tabs (Kieran 2026-12-14: the old pills looked like the filter buttons beside them).
// One clear current tab; the page's one-line hint sits under the title. On desktop, signed in, the sidebar lists the
// same pages with their hints, so the strip is for phones and signed-out visitors.
const tab = (on) =>
  `-mb-px inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap border-b-[3px] px-3 text-sm font-semibold transition ${
    on ? "border-pink-700 text-pink-800" : "border-transparent text-slate-700 hover:border-slate-300 hover:text-slate-950"
  }`;

export function ExploreTabs() {
  const live = useTrendLive();
  // run 7: the Tone tab is not listed while tone is held (/explore/tone opens the industry report)
  const tabs = exploreTabs({ CAMPAIGN_INSIGHTS, EMAIL_INSIGHTS, TRENDING: live.trending, MENTIONS: live.mentions }).filter((t) => !(TONE_HELD && t.to === "/explore/tone"));
  const { isAuthenticated, isLoading } = useAuth0();
  // the filters (and only they) travel with the tabs that read them
  const { pathname, search } = useLocation();
  const [sheet, setSheet] = useState(null);         // the locked tab the visitor tapped
  // On phones the strip scrolls sideways: bring the current tab into view (UX audit 2026-12-18: on /explore/email at
  // 360 px the current "Email" tab sat off-screen, so the page showed no current tab at all).
  const strip = useRef(null);
  useEffect(() => {
    const nav = strip.current;
    const cur = nav && nav.querySelector('[aria-current="page"]');
    if (!nav || !cur || nav.scrollWidth <= nav.clientWidth) return;
    const left = cur.getBoundingClientRect().left - nav.getBoundingClientRect().left + nav.scrollLeft;
    if (left < nav.scrollLeft || left + cur.offsetWidth > nav.scrollLeft + nav.clientWidth)
      nav.scrollLeft = Math.max(0, left - (nav.clientWidth - cur.offsetWidth) / 2);
  }, [pathname, isAuthenticated, isLoading]);
  return (
    <nav ref={strip} aria-label="Explore pages" className={`-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 ${isAuthenticated ? "lg:hidden" : ""}`}>
      <ul className="flex gap-1 border-b border-slate-200">
        {tabs.map((t) => {
          const to = withKeptFilters(t.to, search, t.filters);
          if (t.account && !isAuthenticated && !isLoading)
            return (
              <li key={t.to}>
                <button type="button" onClick={() => setSheet({ section: t.account, to })} className={tab(pathname === t.to)}
                  aria-label={`${t.label} (free account)`} aria-current={pathname === t.to ? "page" : undefined}>
                  <LockIcon />
                  {t.label}
                </button>
              </li>
            );
          return (
            <li key={t.to}>
              <NavLink to={to} end={!!t.end} className={({ isActive }) => tab(isActive)}>
                {t.label}
              </NavLink>
            </li>
          );
        })}
      </ul>
      {sheet && <SignUpSheet section={sheet.section} returnTo={sheet.to} onClose={() => setSheet(null)} />}
    </nav>
  );
}

// One heading per page (UX audit 2026-12-18: When, Tone, Rankings, Compare and Search all said "What is normal in
// your market", so the H1 never told you which page you were on). The tab hint stays the line under it.
const HEADINGS = {
  "/explore/when": ["When your market pushes", "Busiest hours and days, against the same weeks last year."],
  "/explore/tone": ["How pushes sound", "The tone families pushes use, and how they shift."],
  "/explore/rankings": ["Top brands in each market", "Who leads on offers, emoji and timing."],
  "/explore/compare": ["Compare brands side by side", "Their rhythm and wording, next to each other and their market."],
  "/explore/search": ["Search pushes, word for word", "Find any push by a word or phrase."],
  "/explore/trending": ["New in brand messages", "Concepts brands have never used before, then the terms on the rise."],
  "/explore/mentions": ["Who and what brands name", "Who and what brands name in their messages."],   // the page passes the served types
};

// Figures' end date ("Figures to 14 Dec"), so Explore never reads as live next to Watch's daily pace (real-data UX test
// 2026-12-19: Explore served figures to 14 Dec while Watch counted to 18 Dec, with no date on Explore).
const dayMonth = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

export function ExploreShell({ path, title, heading, purpose = null, children, next = { to: "/watch", label: "See your rivals against this" }, bar = null, asOf = null }) {
  const { isAuthenticated } = useAuth0();
  const { search } = useLocation();
  const here = EXPLORE_TABS.find((t) => t.to === path);
  const [h1, line] = HEADINGS[path] || [];
  heading = heading || h1 || "What is normal in your market";
  return (
    <AppShell title={title} description={MAIN_NAV[1].purpose} path={path} width="max-w-6xl" className="space-y-6" index={!isAuthenticated}>
      <PageHead
        kicker="Explore"
        crumbs={here && here.to !== "/explore" ? [{ to: withKeptFilters("/explore", search, true), label: "Explore" }, { label: here.label }] : null}
        title={heading}
        purpose={purpose || line || (here?.hint ? `${here.hint}.` : MAIN_NAV[1].purpose)}
      >
        {asOf ? <p className="text-sm text-slate-600">Figures to {dayMonth(asOf)}, Irish time.</p> : null}
      </PageHead>
      <ExploreTabs />
      {bar}
      <Suspense fallback={<LoadingState label="Loading…" />}>{children}</Suspense>
      <NextStep to={next.to}>{next.label}</NextStep>
    </AppShell>
  );
}

// The industry last picked in the sidebar (redesign Shell, localStorage nf.industry), else Shopping & beauty.
function savedIndustry() {
  try {
    const k = (localStorage.getItem("nf.industry") || "").toLowerCase();
    return /^[a-z][a-z_-]{0,30}$/.test(k) ? k : "retail";
  } catch {
    return "retail";
  }
}

// Meta (which markets pass in which window) + filters from the URL; the bar writes back to the URL.
function useExploreFilters() {
  const { isAuthenticated, getAccessTokenSilently } = useAuth0();
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const { search, pathname } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    let live = true;
    setError(null);
    loadMeta(API_URL).then((m) => live && setMeta(m), (e) => live && setError(e));
    return () => {
      live = false;
    };
  }, [attempt]);
  // Persona run 9 (R9-15): signed in, Rankings opens on the industry picked in the sidebar (news sites led "Deepest %
  // off" under All markets); ?sector=all still shows every market (RUN9_WEB).
  const rankDefault = RUN9_WEB && isAuthenticated && pathname === "/explore/rankings";
  const askedMarket = /[?&](sector|market)=/.test(search || "");
  const search2 = rankDefault && !askedMarket ? `${search ? `${search}&` : "?"}sector=${savedIndustry()}` : search;
  const filters = meta ? readFilters(search2, meta) : null;
  // Brands named in the URL (the brand filter and Compare's ?brands=), resolved one key at a time: the page never
  // loads the brand list (decision 47). Pickers search the server as you type.
  const [brands, setBrands] = useState([]);
  const wanted = [filters?.brand, ...(new URLSearchParams(search).get("brands") || "").split(",")]
    .map((k) => (k || "").trim().toLowerCase())
    .filter((k) => /^[a-z0-9-]{1,80}$/.test(k))
    .join(",");
  useEffect(() => {
    let live = true;
    if (!meta || !wanted) return undefined;
    const have = new Set(brands.map((b) => b.slug));
    const missing = wanted.split(",").filter((k) => !have.has(k));
    if (!missing.length) return undefined;
    Promise.all(missing.map((k) => exploreBrandByKey(API_URL, meta, k).catch(() => null))).then((found) => {
      const add = found.filter(Boolean);
      if (live && add.length) setBrands((prev) => [...prev, ...add.filter((b) => !prev.some((p) => p.slug === b.slug))]);
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta, wanted]);
  // Signed in, the picker sends the token: one letter is enough and the top 8 show on focus (channels, 2026-12-20).
  const token = async () => {
    if (!isAuthenticated) return undefined;
    try {
      return await getAccessTokenSilently();
    } catch {
      return undefined;
    }
  };
  const channel = filters?.channel || "all";
  const searchBrands = async (q) => searchExploreBrands(API_URL, meta, q, { channel, token: await token() });
  const topBrands = async (market = filters?.market || "all") => topExploreBrands(API_URL, meta, { channel, market }, { token: await token() });
  const setFilters = (f, to = pathname) => {
    let q = writeFilters(f, meta);
    if (rankDefault && to === pathname && (f.market || "all") === "all" && f.channel !== "web") q = `${q ? `${q}&` : "?"}sector=all`;
    // Compare keeps its own ?brands= list when the window changes
    const keep = to === pathname ? new URLSearchParams(search).get("brands") : null;
    if (keep) q = `${q ? `${q}&` : "?"}brands=${encodeURIComponent(keep)}`;
    navigate(`${to}${q}`, { replace: to === pathname });
  };
  return { meta, filters, setFilters, brands, searchBrands, topBrands, error, retry: () => setAttempt((a) => a + 1) };
}

// A sector link with nothing to show (R9, audit 2026-12-29): a "coming soon" market, or one with no figures in this
// look-back. Says so, with a way to every market; never the all-market figures under the sector's name.
function SectorNote({ kind, label, allHref }) {
  return (
    <div role="status" className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5" data-sector-note={kind}>
      <p className="text-base font-semibold text-slate-900">
        {kind === "soon" ? `${label}: coming soon` : `No figures for ${label.toLowerCase()} over this look-back`}
      </p>
      <p className="text-sm text-slate-700">
        {kind === "soon" ? "This market is being added. Every other market is open now." : "Pick another market or a longer look-back."}
      </p>
      <NavLink to={allHref} className="inline-flex min-h-[44px] items-center text-sm font-semibold text-pink-700 hover:underline">
        See all markets&nbsp;→
      </NavLink>
    </div>
  );
}

// One tab under the filter bar. `tab` keys utils/explore TAB_FILTERS + CARDS: which filters apply here and what each
// card responds to. Signed out, a URL asking for another window or a brand shows the open view (default window) with
// the sign-up sheet over it; the API answers 401 for those anyway. A sector link keeps its sector signed out (R9,
// audit 2026-12-29): each section shows that sector or its gate (Sections.jsx Loadable), never all markets.
function FilteredExplore({ path, title, heading, Section, tab, strip = true, account = null }) {
  const { meta, filters: asked, setFilters, brands, searchBrands, topBrands, error, retry } = useExploreFilters();
  const { isAuthenticated, isLoading } = useAuth0();
  const { pathname, search } = useLocation();
  const [sheet, setSheet] = useState(null);            // {section, returnTo}
  const signedOut = !isAuthenticated && !isLoading;
  const view = signedOut ? signedOutView(asked, meta) : { filters: asked, locked: false };
  const locked = !!asked && view.locked;
  const applies = TAB_FILTERS[tab];
  let filters = view.filters;
  if (filters && applies.brand !== true) filters = { ...filters, brand: "" };
  const sectorWanted = applies.market === true ? askedSector(search) : "";
  const linkState = filters ? sectorLinkState(sectorWanted, filters, MARKET_PICKERS ? isComingSoon : () => false) : "ok";
  useEffect(() => {
    if (locked) setSheet({ section: "filters", returnTo: pathname + search });
  }, [locked, pathname, search]);
  // the one brand overlay, shared by the strip and every card that can take it
  const brandState = useExplore("brand", { brand: filters?.brand, window: filters?.window }, { auth: true, skip: !filters?.brand || !isAuthenticated });
  const brand = filters?.brand && brandState.data && !brandState.data.figures?.withheld ? brandState.data : null;
  const brandName = brands.find((b) => b.slug === filters?.brand)?.name || brandState.data?.brand?.name || "";
  const bar = meta ? (
    <div className="space-y-3">
    {tab !== "compare" && <ChannelSwitch current={filters.channel || "all"} signedOut={signedOut} />}
    <FilterBar
      meta={meta}
      filters={filters}
      brands={brands}
      searchBrands={searchBrands}
      topBrands={signedOut ? null : topBrands}
      tab={tab}
      signedOut={signedOut}
      onLocked={(patch) =>
        setSheet({ section: "filters", returnTo: `${path}${writeFilters({ ...filters, ...patch, brand: patch.brand === "pick" ? "" : patch.brand ?? filters.brand }, meta)}` })
      }
      onChange={(f) => setFilters(f, path)}
    />
    </div>
  ) : null;
  return (
    <ExploreShell path={path} title={title} heading={heading} bar={bar} asOf={meta?.data_to || null}>
      {error ? (
        <ErrorState onRetry={retry}>{retryText(error)}</ErrorState>
      ) : !meta || (account && isLoading) ? (
        <LoadingState label="Loading…" />
      ) : account && signedOut ? (
        <LockedSection section={account} returnTo={pathname + search} />
      ) : linkState !== "ok" ? (
        <SectorNote kind={linkState} label={marketName(sectorWanted)} allHref={`${path}${writeFilters({ ...filters, market: "all" }, meta)}`} />
      ) : (
        <div className="space-y-6">
          {strip && filters.brand && isAuthenticated && (
            <BrandStrip meta={meta} filters={filters} state={brandState} scope={cardScope(tab, "strip", { filters, meta, brandName })} />
          )}
          <Section meta={meta} filters={filters} brands={brands} searchBrands={searchBrands} brand={brand} brandName={brand ? brandName : ""} tab={tab} />
        </div>
      )}
      {sheet && <SignUpSheet section={sheet.section} returnTo={sheet.returnTo} onClose={() => setSheet(null)} />}
    </ExploreShell>
  );
}

export function ExploreOverview() {
  return (
    <FilteredExplore path="/explore" title="Explore: every market" heading="Push across every market" Section={ExploreOverviewSection} tab="overview" />
  );
}

export function ExploreWhen() {
  return <FilteredExplore path="/explore/when" title="Explore: when markets push" Section={ExploreWhenSection} tab="when" />;
}

export function ExploreTone() {
  if (TONE_HELD) return <Navigate to="/industries" replace />;
  return <FilteredExplore path="/explore/tone" title="Explore: tone" Section={ExploreToneSection} tab="tone" account="tone" />;
}

export function ExploreCompare() {
  return (
    <FilteredExplore path="/explore/compare" title="Explore: compare brands" Section={ExploreCompareSection} tab="compare" strip={false} account="compare" />
  );
}

export function ExploreRankings() {
  return (
    <FilteredExplore path="/explore/rankings" title="Explore: rankings" Section={ExploreRankingsSection} tab="rankings" strip={false} account="rankings" />
  );
}

export function ExploreSearch() {
  const { isAuthenticated, isLoading } = useAuth0();
  const { pathname, search } = useLocation();
  // Signed out (audit 2026-12-29, C2): the coverage check is open to everyone, so it is the next step from the gate
  // (the brand pages need an account).
  const openCoverage = SEARCH_COVERAGE && !isAuthenticated && !isLoading;
  const next = openCoverage ? { to: "/coverage", label: "Check which brands we track" } : { to: "/watch/brands", label: "Open one brand's page" };
  return (
    <ExploreShell path="/explore/search" title="Explore: search pushes" next={next}>
      {isLoading ? (
        <LoadingState label="Loading…" />
      ) : isAuthenticated ? (
        <Search embedded />
      ) : (
        <LockedSection section="search" returnTo={pathname + search} />
      )}
    </ExploreShell>
  );
}

// kept for imports of the old name
export const ExploreNorms = ExploreOverview;
export default ExploreOverview;
