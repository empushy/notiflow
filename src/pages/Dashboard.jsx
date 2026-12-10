// src/pages/Dashboard.jsx: the public landing page (/), the entrance (Kieran, 10 Dec 2026, after dashboard B went
// live: bring back the page that explains what NotiFlow is). Signed-in users go straight on to /watch.
// MINIMAL.md: one message, one pink button, at most 3 short sections.
//   1. Hero: what NotiFlow is, the Watchlist button (decision 19: EUR 99 a month), the free way in (Check), the
//      Watchlist sample card and Kieran's approved size line "650k+ in-the-wild notifications from 1.1k+ brands in
//      45+ categories" (the only size figure allowed outward).
//   2. How to use it: four short examples, each linking into the product (Check, Watch, Explore, Pricing).
//   3. From the data: approved finding cards (src/data/findings.json), each only from its show_from date.
// The tone feed that used to sit here lives in Explore > Tone.
// Decision 37 (2026-12-10): "Latest pushes" (newest 4 across brands, every 60 s) sits under the hero for visitors.
import React, { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

import PublicShell from "../components/layout/PublicShell";
import EmpushyBackground from "../components/EmpushyBackground";
import WatchlistSampleCard from "../components/ui/WatchlistSampleCard";
import LatestPushes from "../components/watch/LatestPushes";
import { btn, eyebrow, ruleList, type } from "../components/ui/tokens";
import { TRACKER_BUY_URL } from "../constants.js";
import { FINDINGS_CAVEAT, FINDINGS_URL, liveFindings } from "../utils/findings";

// Each example: a job someone has, what to do, where it lives.
export const HOW_TO = [
  {
    to: "/check",
    title: "Check a push before you send it",
    body: "Paste a title and message. See where phones cut it off, how it compares with pushes in your market, and similar real pushes.",
    cta: "Check a push",
  },
  {
    to: "/watch",
    title: "Watch up to five rivals",
    body: "Each week, see what each rival sent against its own usual week, and get an alert when a sale or campaign starts.",
    cta: "Watch your rivals",
  },
  {
    to: "/explore",
    title: "Explore a market",
    body: "When retail apps push, which tones and offers lead, and the pushes themselves, word for word.",
    cta: "Explore a market",
  },
  {
    to: "/pricing",
    title: "Pick a plan",
    body: "Check and Explore are free. Watchlist is €99 a month for up to five brands, with alerts.",
    cta: "See pricing",
  },
];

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
            NotiFlow tracks the push notifications brands send. Check your own pushes for free, explore what is normal in
            your market, and watch up to five rivals with alerts.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <a href={TRACKER_BUY_URL} className={`${btn.primary} w-full sm:w-auto`}>
              Start your watchlist: €99 a month
            </a>
            <Link to="/check" className={`${btn.link} text-center sm:text-left`}>
              Or check a push for free&nbsp;→
            </Link>
          </div>
          <p className="text-sm text-slate-600">650k+ in-the-wild notifications from 1.1k+ brands in 45+ categories.</p>
        </div>
        <WatchlistSampleCard />
      </div>
    </section>
  );
}

function HowTo() {
  return (
    <section aria-labelledby="howto-h" className="mx-auto max-w-6xl px-6 py-12 lg:px-8">
      <p className={type.kicker}>How to use it</p>
      <h2 id="howto-h" className={type.h2}>
        Four ways in
      </h2>
      <ul className={`mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 ${ruleList.wrap}`}>
        {HOW_TO.map((h) => (
          <li key={h.to} className={ruleList.item}>
            <h3 className={type.h3}>{h.title}</h3>
            <p className="mt-1 text-base text-slate-700">{h.body}</p>
            <Link to={h.to} className={`${btn.link} mt-2 inline-block text-sm`}>
              {h.cta}&nbsp;→
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Approved findings, newest-approved copy only. Title + headline per card; the rest lives on www /findings.
function FromTheData() {
  const cards = liveFindings().slice(0, 3);
  if (!cards.length) return null;
  return (
    <section aria-labelledby="findings-h" className="mx-auto max-w-6xl px-6 pb-16 lg:px-8">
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

function Dashboard() {
  const { isAuthenticated } = useAuth0();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) navigate("/watch", { replace: true });
  }, [isAuthenticated, navigate]);

  return (
    <PublicShell path="/" width="none">
      <Hero />
      <LatestPushes className="mx-auto max-w-6xl px-6 pt-4 lg:px-8" headingClass={type.h2} />
      <HowTo />
      <FromTheData />
    </PublicShell>
  );
}

export default Dashboard;
