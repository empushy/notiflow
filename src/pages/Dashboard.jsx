// src/pages/Dashboard.jsx: the public landing page (/).
// MINIMAL.md (8 Dec 2026): one message, one pink button, hero + at most 3 short sections.
//   1. Hero: Watchlist (decision 19: EUR 99 a month, up to five brands, alerts), the Watchlist sample card as an HTML
//      visual (Kieran, 8 Dec: easier to read and simpler, not removed), and Kieran's approved size
//      line "650k+ in-the-wild notifications from 1.1k+ brands in 45+ categories" (no archive counts, no sample
//      digest: the digest belongs to the tracker, which is off).
//   2. From the data: approved finding cards (src/data/findings.json), each only from its show_from date.
//   3. The tone feed: every tab is an open preview (decision 9, 8 Dec: persuasion embargo lifted). Full data is
//      Watchlist's, so one quiet link sits under it.
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

import PublicShell from "../components/layout/PublicShell";
import EmpushyBackground from "../components/EmpushyBackground";
import ToneFeedPreview from "../partials/dashboard/ToneFeedPreview";
import WatchlistSampleCard from "../components/ui/WatchlistSampleCard";
import { btn, eyebrow, ruleList, type } from "../components/ui/tokens";
import { TRACKER_BUY_URL } from "../constants.js";
import { FINDINGS_CAVEAT, FINDINGS_URL, liveFindings } from "../utils/findings";

const FILTERS = ["Emotional Tone", "Context Awareness", "Behavioral Triggers", "Call-to-Emotion", "Promotions"];

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <EmpushyBackground contained />
      <div className="relative z-10 mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-6 py-10 sm:py-16 lg:grid-cols-[1.1fr_0.9fr] lg:px-8">
        <div className="space-y-5">
          <p className={eyebrow}>
            Push notification intelligence<span className="max-sm:hidden">, since 2020</span>
          </p>
          <h1 className={type.display}>
            See what your competitors push, <span className="nf-grad">every week</span>.
          </h1>
          <p className={`${type.lead} max-w-xl`}>
            Pick up to five brands. See each one against its own usual week, and get an alert when a campaign or sale
            starts.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <a href={TRACKER_BUY_URL} className={`${btn.primary} w-full sm:w-auto`}>
              Start your watchlist: €99 a month
            </a>
            <a href="/pricing" className={`${btn.link} hidden sm:inline`}>
              See pricing&nbsp;→
            </a>
          </div>
          <p className="text-sm text-slate-600">650k+ in-the-wild notifications from 1.1k+ brands in 45+ categories.</p>
        </div>
        <WatchlistSampleCard />
      </div>
    </section>
  );
}

// Approved findings, newest-approved copy only. Title + headline per card; the rest lives on www /findings.
function FromTheData() {
  const cards = liveFindings().slice(0, 3);
  if (!cards.length) return null;
  return (
    <section aria-labelledby="findings-h" className="mx-auto max-w-6xl px-6 py-12 lg:px-8">
      <p className={type.kicker}>From the data</p>
      <h2 id="findings-h" className={type.h2}>What apps sent in 2026</h2>
      <ul className={`mt-6 grid grid-cols-1 gap-6 md:grid-cols-3 ${ruleList.wrap}`}>
        {cards.map((c) => (
          <li key={c.id} className={ruleList.item}>
            <p className="text-sm font-semibold text-pink-700">{c.title}</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">{c.headline}</p>
          </li>
        ))}
      </ul>
      <p className={`mt-6 ${type.fine}`}>{FINDINGS_CAVEAT}</p>
      <a href={FINDINGS_URL} className={`${btn.link} mt-2 inline-block text-sm`}>
        More findings&nbsp;→
      </a>
    </section>
  );
}

function ToneFeed({ isAuthenticated }) {
  const [selectedFilter, setSelectedFilter] = useState(FILTERS[0]);
  return (
    <section aria-labelledby="tone-h" className="mx-auto max-w-6xl px-6 pb-16 lg:px-8">
      <p className={type.kicker}>Trends feed</p>
      <h2 id="tone-h" className={type.h2}>Explore notification tone</h2>
      {/* Toggle buttons (aria-pressed), not tabs: the buttons switch one shared view below, which has no per-tab panel. */}
      <div
        className="-mx-6 mt-4 flex gap-2 overflow-x-auto px-6 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
        role="group"
        aria-label="Tone view"
      >
        {FILTERS.map((filter) => {
          const active = selectedFilter === filter;
          return (
            <button
              key={filter}
              type="button"
              aria-pressed={active}
              aria-controls="tone-view"
              onClick={() => {
                setSelectedFilter(filter);
              }}
              className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-700 focus-visible:ring-offset-2 sm:min-h-[40px] ${
                active
                  ? "bg-slate-900 text-white"
                  : "border border-slate-300 bg-white text-slate-800 hover:border-slate-900"
              }`}
            >
              {filter}
            </button>
          );
        })}
      </div>
      <div id="tone-view">
        <ToneFeedPreview trendType={selectedFilter} />
      </div>
      <p className="mt-6 text-sm text-slate-600">
        A preview of the top labels.{" "}
        <a href="/pricing" className={btn.link}>
          Full data for the brands you follow comes with Watchlist&nbsp;→
        </a>
      </p>
    </section>
  );
}

function Dashboard() {
  const { isAuthenticated } = useAuth0();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) navigate("/watch", { replace: true });
  }, [isAuthenticated, navigate]);

  return (
    <PublicShell path="/" width="none">
      <Hero />
      <FromTheData />
      <ToneFeed isAuthenticated={isAuthenticated} />
    </PublicShell>
  );
}

export default Dashboard;
