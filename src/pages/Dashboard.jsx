// src/pages/Dashboard.jsx: the public landing page (/).
// MINIMAL.md (8 Dec 2026): one message, one pink button, hero + at most 3 short sections.
//   1. Hero: the market tracker (EUR 99) with the real sample digest page, archive figures as one quiet line.
//   2. From the data: approved finding cards (src/data/findings.json), each only from its show_from date.
//   3. The tone feed (DECISIONS item 2: it stays, locked tabs included).
import React, { useEffect, useState } from "react";
import { LockIcon } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

import PublicShell from "../components/layout/PublicShell";
import EmpushyBackground from "../components/EmpushyBackground";
import EmotionalToneTrends from "../partials/dashboard/NotificationToneCard";
import { btn, eyebrow, type } from "../components/ui/tokens";
import { ARCHIVE_TEXT, ARCHIVE, TRACKER_BUY_URL } from "../constants.js";
import { SAMPLE } from "../utils/markets";
import { FINDINGS_CAVEAT, FINDINGS_URL, liveFindings } from "../utils/findings";

const SAMPLE_URL = "https://www.empushy.com/tracker#sample";

const FILTERS = ["Emotional Tone", "Context Awareness", "Behavioral Triggers", "Call-to-Emotion", "Promotions"];
const LOCKED_FILTERS = ["Behavioral Triggers", "Call-to-Emotion", "Promotions"];
const ITEMS_PER_PAGE = 6;

function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-pink-100">
      <EmpushyBackground contained />
      <div className="relative z-10 mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-10 sm:px-6 sm:py-16 lg:grid-cols-[1.1fr_0.9fr] lg:px-8">
        <div className="space-y-5">
          <p className={eyebrow}>Push notification intelligence, since 2020</p>
          <h1 className={type.display}>
            See what your market pushes, <span className="nf-grad">every Monday</span>.
          </h1>
          <p className={`${type.lead} max-w-xl`}>
            NotiFlow tracks the push notifications apps send to their opted-in users, and turns your market into a
            two-page digest each Monday.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <a href={TRACKER_BUY_URL} className={`${btn.primary} w-full sm:w-auto`}>
              Start the market tracker: €99 a month
            </a>
            <a href={SAMPLE_URL} className={`${btn.link} text-center sm:text-left`}>
              See a sample digest →
            </a>
          </div>
          <p className="text-sm text-slate-600">
            Archive: <strong className="font-semibold text-slate-900">{ARCHIVE_TEXT.pushes}</strong> pushes ·{" "}
            <strong className="font-semibold text-slate-900">{ARCHIVE_TEXT.brands}</strong> brands and apps ·{" "}
            <strong className="font-semibold text-slate-900">{ARCHIVE_TEXT.categories}</strong> app categories ({ARCHIVE.label}).
          </p>
        </div>
        <figure className="mx-auto w-full max-w-md">
          <img
            src={SAMPLE.src}
            width={SAMPLE.width}
            height={SAMPLE.height}
            alt={SAMPLE.alt}
            loading="eager"
            className="w-full rounded-2xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.12)]"
          />
          <figcaption className="mt-2 text-sm text-slate-600">A real Monday digest, page 1: {SAMPLE.caption}</figcaption>
        </figure>
      </div>
    </section>
  );
}

// Approved findings, newest-approved copy only. Title + headline per card; the rest lives on www /findings.
function FromTheData() {
  const cards = liveFindings().slice(0, 3);
  if (!cards.length) return null;
  return (
    <section aria-labelledby="findings-h" className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <p className={type.kicker}>From the data</p>
      <h2 id="findings-h" className={type.h2}>What apps sent in 2026</h2>
      <ul className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
        {cards.map((c) => (
          <li key={c.id} className="border-l-4 border-pink-500 pl-4">
            <p className="text-sm font-semibold text-pink-700">{c.title}</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">{c.headline}</p>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-xs text-slate-500">{FINDINGS_CAVEAT}</p>
      <a href={FINDINGS_URL} className={`${btn.link} mt-2 inline-block text-sm`}>
        More findings →
      </a>
    </section>
  );
}

function ToneFeed({ isAuthenticated }) {
  const [selectedFilter, setSelectedFilter] = useState(FILTERS[0]);
  const [currentPage, setCurrentPage] = useState(1);
  return (
    <section aria-labelledby="tone-h" className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 lg:px-8">
      <p className={type.kicker}>Trends feed</p>
      <h2 id="tone-h" className={type.h2}>Explore notification tone</h2>
      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Tone view">
        {FILTERS.map((filter) => {
          const locked = LOCKED_FILTERS.includes(filter) && !isAuthenticated;
          const active = selectedFilter === filter;
          return (
            <button
              key={filter}
              type="button"
              role="tab"
              aria-selected={active}
              aria-disabled={locked}
              title={locked ? "Sign in to see this view" : undefined}
              onClick={() => {
                if (locked) return;
                setSelectedFilter(filter);
                setCurrentPage(1);
              }}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition ${
                active
                  ? "bg-slate-900 text-white"
                  : locked
                  ? "cursor-not-allowed border border-slate-200 bg-slate-50 text-slate-500"
                  : "border border-slate-300 bg-white text-slate-800 hover:border-slate-900"
              }`}
            >
              {locked && <LockIcon className="h-3.5 w-3.5" aria-hidden="true" />}
              {filter}
              {locked && <span className="sr-only"> (sign in to see this view)</span>}
            </button>
          );
        })}
      </div>
      <EmotionalToneTrends
        trendType={selectedFilter}
        currentPage={currentPage}
        itemsPerPage={ITEMS_PER_PAGE}
        onPageChange={setCurrentPage}
      />
    </section>
  );
}

function Dashboard() {
  const { isAuthenticated } = useAuth0();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) navigate("/home", { replace: true });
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
