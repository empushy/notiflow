// Explore v2 (insights spec 2026-12-10): start from all markets, then filter down. Tabs, one message each:
//   /explore          Overview: findings, four headline shares vs a year ago, one card per market (weekly index)
//   /explore/when     When a market pushes: hour x weekday heat map, weekday shares, cadence, length, night share
//   /explore/tone     Tone: five tone families (top 3 free, all + weekly trend with Watchlist)
//   /explore/compare  Brand vs brand and vs its market (2 brands free, up to 6 with Watchlist; decision 35)
//   /explore/rankings Ranked tables per market (top 3 free, full + CSV export with Watchlist; decisions 34 + 35)
//   /explore/search   Search pushes, word for word (sign-in needed: free)
//   Campaigns joins as a tab only with VITE_FEATURE_CAMPAIGN_INSIGHTS=1 (labels refreshed); /campaign-insights.
// Overview, When and Tone share the sticky filter bar (market, window, same weeks last year), kept in the URL.
// Figures come pre-built from /web/explore/* (hub/pipelines/explore/build_explore.py); nothing is computed here.
// Decision 36 (sign-up gate): signed out, only Overview and When open. Tone, Rankings, Compare brands, Search pushes
// and the brand overlay show a lock and a sign-up sheet (components/explore/SignUpGate.jsx); the API answers 401.
import React, { lazy, Suspense, useEffect, useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";

import AppShell from "../../components/layout/AppShell";
import FilterBar from "../../components/explore/FilterBar";
import { LockIcon, LockedSection, SignUpSheet } from "../../components/explore/SignUpGate";
import { BrandStrip, ExploreCompareSection, ExploreRankingsSection } from "../../components/explore/BrandSections";
import { ExploreOverviewSection, ExploreToneSection, ExploreWhenSection } from "../../components/explore/Sections";
import { NextStep, PageHead } from "../../components/ui/PageHead";
import { ErrorState, LoadingState } from "../../components/ui/States";
import { API_URL, CAMPAIGN_INSIGHTS } from "../../flags.js";
import { MAIN_NAV, exploreTabs } from "../../nav.js";
import { loadExploreBrands, loadMeta, readFilters, writeFilters } from "../../utils/explore";

const Search = lazy(() => import("../Search"));

const pill = (on) =>
  `inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition sm:min-h-[40px] ${
    on ? "bg-pink-700 text-white" : "border border-slate-300 bg-white text-slate-800 hover:border-slate-900"
  }`;

export function ExploreTabs() {
  const tabs = exploreTabs({ CAMPAIGN_INSIGHTS });
  const { isAuthenticated, isLoading } = useAuth0();
  const { pathname } = useLocation();
  const [sheet, setSheet] = useState(null);         // the locked tab the visitor tapped
  // the filters (and only they) travel with the tabs that read them
  const q = new URLSearchParams(useLocation().search);
  const kept = new URLSearchParams([...q].filter(([k]) => ["market", "window", "compare"].includes(k))).toString();
  return (
    <nav aria-label="Explore" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
      <ul className="flex gap-2">
        {tabs.map((t) => {
          const to = t.filters && kept ? `${t.to}?${kept}` : t.to;
          if (t.account && !isAuthenticated && !isLoading)
            return (
              <li key={t.to}>
                <button type="button" onClick={() => setSheet({ section: t.account, to })} className={pill(pathname === t.to)}
                  aria-label={`${t.label} (free account)`}>
                  <LockIcon />
                  {t.label}
                </button>
              </li>
            );
          return (
            <li key={t.to}>
              <NavLink to={to} end={!!t.end} className={({ isActive }) => pill(isActive)}>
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

function ExploreShell({ path, title, heading = "What is normal in your market", children, next = { to: "/watch", label: "See your rivals against this" }, bar = null }) {
  const { isAuthenticated } = useAuth0();
  return (
    <AppShell title={title} description={MAIN_NAV[1].purpose} path={path} width="max-w-6xl" className="space-y-6" index={!isAuthenticated}>
      <PageHead kicker="Explore" title={heading} purpose={MAIN_NAV[1].purpose} />
      {bar}
      <ExploreTabs />
      <Suspense fallback={<LoadingState label="Loading…" />}>{children}</Suspense>
      <NextStep to={next.to}>{next.label}</NextStep>
    </AppShell>
  );
}

// Meta (which markets pass in which window) + filters from the URL; the bar writes back to the URL.
function useExploreFilters() {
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
  // the picker list (brands with a passing market); the bar works without it while it loads
  const [brands, setBrands] = useState([]);
  useEffect(() => {
    let live = true;
    if (meta) loadExploreBrands(API_URL, meta).then((b) => live && setBrands(b), () => live && setBrands([]));
    return () => {
      live = false;
    };
  }, [meta]);
  const filters = meta ? readFilters(search, meta) : null;
  const setFilters = (f, to = pathname) => {
    let q = writeFilters(f, meta);
    // Compare keeps its own ?brands= list when the window changes
    const keep = to === pathname ? new URLSearchParams(search).get("brands") : null;
    if (keep) q = `${q ? `${q}&` : "?"}brands=${encodeURIComponent(keep)}`;
    navigate(`${to}${q}`, { replace: to === pathname });
  };
  return { meta, filters, setFilters, brands, error, retry: () => setAttempt((a) => a + 1) };
}

function FilteredExplore({ path, title, heading, Section, overview = false, strip = true, bar: barProps = {}, account = null }) {
  const { meta, filters, setFilters, brands, error, retry } = useExploreFilters();
  const { isAuthenticated, isLoading } = useAuth0();
  const { pathname, search } = useLocation();
  const [brandSheet, setBrandSheet] = useState(false);
  const signedOut = !isAuthenticated && !isLoading;
  const bar = meta ? (
    <FilterBar
      meta={meta}
      filters={filters}
      brands={brands}
      // the brand overlay is an account feature (decision 36): signed out, the picker shows a lock
      brandLocked={signedOut}
      onLockedBrand={() => setBrandSheet(true)}
      {...barProps}
      // Overview is all markets; picking a market (not a brand) opens that market's When view
      onChange={(f) => setFilters(f, overview && f.market !== "all" && f.brand === filters.brand ? "/explore/when" : path)}
    />
  ) : null;
  return (
    <ExploreShell path={path} title={title} heading={heading} bar={bar}>
      {error ? (
        <ErrorState onRetry={retry}>The figures are being rebuilt. Please try again in a moment.</ErrorState>
      ) : !meta || (account && isLoading) ? (
        <LoadingState label="Loading…" />
      ) : account && signedOut ? (
        <LockedSection section={account} returnTo={pathname + search} />
      ) : (
        <div className="space-y-6">
          {strip && filters.brand && isAuthenticated && <BrandStrip meta={meta} filters={filters} />}
          <Section meta={meta} filters={overview ? { ...filters, market: "all" } : filters} brands={brands} />
        </div>
      )}
      {brandSheet && <SignUpSheet section="brand" returnTo={pathname + search} onClose={() => setBrandSheet(false)} />}
    </ExploreShell>
  );
}

export function ExploreOverview() {
  return (
    <FilteredExplore path="/explore" title="Explore: every market" heading="Push across every market" Section={ExploreOverviewSection} overview />
  );
}

export function ExploreWhen() {
  return <FilteredExplore path="/explore/when" title="Explore: when markets push" Section={ExploreWhenSection} />;
}

export function ExploreTone() {
  return <FilteredExplore path="/explore/tone" title="Explore: tone" Section={ExploreToneSection} account="tone" />;
}

export function ExploreCompare() {
  return (
    <FilteredExplore path="/explore/compare" title="Explore: compare brands" Section={ExploreCompareSection} strip={false}
      bar={{ showMarket: false, showCompare: false, showBrand: false }} account="compare" />
  );
}

export function ExploreRankings() {
  return (
    <FilteredExplore path="/explore/rankings" title="Explore: rankings" Section={ExploreRankingsSection} strip={false}
      bar={{ showCompare: false }} account="rankings" />
  );
}

export function ExploreSearch() {
  const { isAuthenticated, isLoading } = useAuth0();
  const { pathname, search } = useLocation();
  return (
    <ExploreShell path="/explore/search" title="Explore: search pushes" next={{ to: "/watch/brands", label: "Open one brand's page" }}>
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
