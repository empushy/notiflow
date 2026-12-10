// Explore (decision 33, structure B): "what is normal in your market", as tabs, one chart per tab.
//   /explore          Market norms: when retail apps push (the send-times heatmap), with the retail calendar linked
//   /explore/tone     Tone: which labels lead and how one label moves week to week (the fixed tone feed)
//   /explore/search   Search pushes, word for word (sign-in needed: free)
//   Campaigns joins as a tab only with VITE_FEATURE_CAMPAIGN_INSIGHTS=1 (labels refreshed); /campaign-insights.
import React, { lazy, Suspense } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { Link, NavLink, useLocation } from "react-router-dom";

import AppShell from "../../components/layout/AppShell";
import { NextStep, PageHead } from "../../components/ui/PageHead";
import { LoadingState } from "../../components/ui/States";
import { btn } from "../../components/ui/tokens";
import { CAMPAIGN_INSIGHTS } from "../../flags.js";
import { MAIN_NAV, exploreTabs } from "../../nav.js";
import { authPath } from "../../utils/next.js";

const SendTimes = lazy(() => import("../tools/SendTimes").then((m) => ({ default: m.SendTimes })));
const ToneExplorer = lazy(() => import("../../components/explore/ToneExplorer"));
const Search = lazy(() => import("../Search"));

export function ExploreTabs() {
  const tabs = exploreTabs({ CAMPAIGN_INSIGHTS });
  return (
    <nav aria-label="Explore" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
      <ul className="flex gap-2">
        {tabs.map((t) => (
          <li key={t.to}>
            <NavLink
              to={t.to}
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

function ExploreShell({ path, title, children, next = { to: "/watch", label: "See your rivals against this" } }) {
  const { isAuthenticated } = useAuth0();
  return (
    <AppShell title={title} description={MAIN_NAV[1].purpose} path={path} width="max-w-6xl" className="space-y-6" index={!isAuthenticated}>
      <PageHead kicker="Explore" title="What is normal in your market" purpose={MAIN_NAV[1].purpose} />
      <ExploreTabs />
      <Suspense fallback={<LoadingState label="Loading…" />}>{children}</Suspense>
      <NextStep to={next.to}>{next.label}</NextStep>
    </AppShell>
  );
}

export function ExploreNorms() {
  return (
    <ExploreShell path="/explore" title="Explore: market norms">
      <p className="text-sm text-slate-700">
        Retail apps, Irish time. For when campaigns start before Christmas and other moments, see the{" "}
        <Link to="/tools/calendar" className="font-semibold text-pink-700 hover:underline">
          retail calendar&nbsp;→
        </Link>
      </p>
      <SendTimes embedded />
    </ExploreShell>
  );
}

export function ExploreTone() {
  return (
    <ExploreShell path="/explore/tone" title="Explore: tone">
      <ToneExplorer />
    </ExploreShell>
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

export default ExploreNorms;
