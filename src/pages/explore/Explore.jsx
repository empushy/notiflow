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
import React, { lazy, Suspense, useEffect, useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";

import AppShell from "../../components/layout/AppShell";
import FilterBar from "../../components/explore/FilterBar";
import { BrandStrip, ExploreCompareSection, ExploreRankingsSection } from "../../components/explore/BrandSections";
import { ExploreOverviewSection, ExploreToneSection, ExploreWhenSection } from "../../components/explore/Sections";
import { NextStep, PageHead } from "../../components/ui/PageHead";
import { ErrorState, LoadingState } from "../../components/ui/States";
import { btn } from "../../components/ui/tokens";
import { API_URL, CAMPAIGN_INSIGHTS } from "../../flags.js";
import { MAIN_NAV, exploreTabs } from "../../nav.js";
import { loadExploreBrands, loadMeta, readFilters, writeFilters } from "../../utils/explore";
import { authPath } from "../../utils/next.js";

const Search = lazy(() => import("../Search"));

export function ExploreTabs() {
  const tabs = exploreTabs({ CAMPAIGN_INSIGHTS });
  // the filters (and only they) travel with the tabs that read them
  const q = new URLSearchParams(useLocation().search);
  const kept = new URLSearchParams([...q].filter(([k]) => ["market", "window", "compare"].includes(k))).toString();
  return (
    <nav aria-label="Explore" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
      <ul className="flex gap-2">
        {tabs.map((t) => (
          <li key={t.to}>
            <NavLink
              to={t.filters && kept ? `${t.to}?${kept}` : t.to}
              end={!!t.end}
              className={({ isActive }) =>
                `inline-flex min-h-[44px] items-center whitespace-nowrap rounded-full px-4 text-sm font-semibold transition sm:min-h-[40px] ${
                  isActive ? "bg-pink-700 text-white" : "border border-slate-300 bg-white text-slate-800 hover:border-slate-900"
                }`
              }
            >
              {t.label}
            </NavLink>
          </li>
        ))}
      </ul>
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

function FilteredExplore({ path, title, heading, Section, overview = false, strip = true, bar: barProps = {} }) {
  const { meta, filters, setFilters, brands, error, retry } = useExploreFilters();
  const bar = meta ? (
    <FilterBar
      meta={meta}
      filters={filters}
      brands={brands}
      {...barProps}
      // Overview is all markets; picking a market (not a brand) opens that market's When view
      onChange={(f) => setFilters(f, overview && f.market !== "all" && f.brand === filters.brand ? "/explore/when" : path)}
    />
  ) : null;
  return (
    <ExploreShell path={path} title={title} heading={heading} bar={bar}>
      {error ? (
        <ErrorState onRetry={retry}>The figures are being rebuilt. Please try again in a moment.</ErrorState>
      ) : !meta ? (
        <LoadingState label="Loading…" />
      ) : (
        <div className="space-y-6">
          {strip && filters.brand && <BrandStrip meta={meta} filters={filters} />}
          <Section meta={meta} filters={overview ? { ...filters, market: "all" } : filters} brands={brands} />
        </div>
      )}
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
  return <FilteredExplore path="/explore/tone" title="Explore: tone" Section={ExploreToneSection} />;
}

export function ExploreCompare() {
  return (
    <FilteredExplore path="/explore/compare" title="Explore: compare brands" Section={ExploreCompareSection} strip={false}
      bar={{ showMarket: false, showCompare: false, showBrand: false }} />
  );
}

export function ExploreRankings() {
  return (
    <FilteredExplore path="/explore/rankings" title="Explore: rankings" Section={ExploreRankingsSection} strip={false}
      bar={{ showCompare: false }} />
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
        <section className="max-w-xl space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-semibold text-slate-900">Search the pushes brands sent, word for word</h2>
          <p className="text-sm text-slate-700">The last 90 days, by word, phrase or brand. Free with an account.</p>
          <Link to={authPath(pathname + search)} className={btn.primary}>
            Sign in to search
          </Link>
        </section>
      )}
    </ExploreShell>
  );
}

// kept for imports of the old name
export const ExploreNorms = ExploreOverview;
export default ExploreOverview;
