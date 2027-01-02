// Detail moved off the landing page (UX round 2, 2026-12-19: one main message on /, detail on sub-pages; MINIMAL.md,
// improve-not-remove). "Four ways in" now sits on /about, "From the data" on /newsletter. Copy unchanged.
import React from "react";
import { Link } from "react-router-dom";

import { btn, ruleList, type } from "./tokens";
import { RUN9_BRIEF } from "../../flags.js";
import { FINDINGS_CAVEAT, FINDINGS_URL, liveFindings } from "../../utils/findings";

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
    body: RUN9_BRIEF
      ? "Each week, see what each rival sent against its own usual week, with a weekly brief every Monday."
      : "Each week, see what each rival sent against its own usual week. Alerts: coming soon.",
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
    body: "Check and Explore are free. Watchlist is €99 a month for up to five brands.",
    cta: "See pricing",
  },
];

export function HowTo({ className = "" }) {
  return (
    <section aria-labelledby="howto-h" className={className}>
      <p className={type.kicker}>How to use it</p>
      <h2 id="howto-h" className={type.h2}>
        Four ways in
      </h2>
      <ul className={`mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 ${ruleList.wrap}`}>
        {HOW_TO.map((h) => (
          <li key={h.to} className={ruleList.item}>
            <h3 className={type.h3}>{h.title}</h3>
            <p className="mt-1 text-base text-slate-700">{h.body}</p>
            <Link to={h.to} className={`${btn.cta} mt-1`}>
              {h.cta}&nbsp;→
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Approved findings, newest-approved copy only. Title + headline per card.
export function FromTheData({ className = "" }) {
  const cards = liveFindings().slice(0, 3);
  if (!cards.length) return null;
  return (
    <section aria-labelledby="findings-h" className={className}>
      <p className={type.kicker}>From the data</p>
      <h2 id="findings-h" className={type.h2}>What apps sent in 2026</h2>
      <ul className={`mt-6 grid grid-cols-1 gap-6 md:grid-cols-3 ${ruleList.wrap}`}>
        {cards.map((c) => (
          <li key={c.id} className={ruleList.item}>
            <p className="text-sm font-semibold text-pink-700">{c.title}</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">{c.headline}</p>
            {/* the window, as written in the file, so a full-year figure never reads against an 8-week one */}
            {c.window && <p className="mt-1 text-sm text-slate-600">{c.window}</p>}
          </li>
        ))}
      </ul>
      <p className={`mt-6 ${type.fine}`}>{FINDINGS_CAVEAT}</p>
      {FINDINGS_URL ? (
        <a href={FINDINGS_URL} className={`${btn.cta} mt-1`}>
          More findings&nbsp;→
        </a>
      ) : null}
    </section>
  );
}
