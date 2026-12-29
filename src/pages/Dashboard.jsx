// src/pages/Dashboard.jsx: the public landing page (/), the entrance (Kieran, 10 Dec 2026, after dashboard B went
// live: bring back the page that explains what NotiFlow is). Signed-in users go straight on to /watch.
// MINIMAL.md: one message, one pink button. UX round 2 (2026-12-19, Kieran approved): one main message plus one
// supporting section; the detail moved to sub-pages, copy unchanged (components/ui/LandingDetail.jsx).
//   1. Hero (the message): what NotiFlow is, the Watchlist button (decision 19: EUR 99 a month), the free way in
//      (Sign up free, audit 2026-12-29 row 17; Check stays in the lead and nav), the Watchlist sample card and the size line (audit 2026-12-29 R1: no number; HOME_SCALE_LINE).
//   2. Latest pushes (decision 37): the newest 4 across brands, every 60 s, so a visitor sees it is live.
// Moved: "Four ways in" -> /about (the header and tab bar already lead to each), "From the data" -> /newsletter.
// The tone feed that used to sit here lives in Explore > Tone.
import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

import PublicShell from "../components/layout/PublicShell";
import EmpushyBackground from "../components/EmpushyBackground";
import WatchlistSampleCard from "../components/ui/WatchlistSampleCard";
import SampleLink from "../components/ui/SampleLink";
import LatestPushes from "../components/watch/LatestPushes";
import SignUpFree from "../components/layout/SignUpFree";
import { btn, eyebrow, type } from "../components/ui/tokens";
import { HOME_SCALE_LINE, TRACKER_BUY_URL } from "../constants.js";

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <EmpushyBackground contained />
      <div className="relative z-10 mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-6 py-10 sm:py-16 lg:grid-cols-[1.1fr_0.9fr] lg:px-8">
        <div className="space-y-5">
          <p className={eyebrow}>
            Push and email intelligence<span className="max-sm:hidden">, push since 2020</span>
          </p>
          <h1 className={type.display}>
            See what your competitors send, <span className="nf-grad">every week</span>.
          </h1>
          <p className={`${type.lead} max-w-xl`}>
            NotiFlow follows what brands send by mobile push, web push and email. Check your own pushes for free, explore what is normal in
            your market, and watch up to five rivals, each against its own usual week.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <a href={TRACKER_BUY_URL} className={`${btn.primary} w-full sm:w-auto`}>
              Start your watchlist: €99 a month
            </a>
            <SignUpFree className={`${btn.cta} justify-center sm:justify-start`}>Or sign up free&nbsp;→</SignUpFree>
          </div>
          <SampleLink />
          <p className="text-sm text-slate-600">{HOME_SCALE_LINE}.</p>
        </div>
        <WatchlistSampleCard />
      </div>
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
      <LatestPushes className="mx-auto max-w-6xl px-6 pb-16 pt-4 lg:px-8" headingClass={type.h2} />
    </PublicShell>
  );
}

export default Dashboard;
