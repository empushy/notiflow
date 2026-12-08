// /pricing while in-app billing is off (DECISIONS item 1): one offer. Decision 19 (8 Dec 2026): that offer is
// Watchlist, EUR 99 a month for up to five brands, started at /watchlist. More brands, the data itself and paid API
// access are "Custom" (contact). The old EUR 0/5/25 API plan cards are gone: they never matched the API's plans
// (trial/basic/pro request limits, no prices), so paid API access is by email.
// MINIMAL.md: one block, one pink button, Custom as one line, no feature checklists.
import React from "react";
import PublicShell from "../components/layout/PublicShell";
import { btn, card, eyebrow, ruleList, type } from "../components/ui/tokens";
import { CONTACT_EMAIL, TRACKER_BUY_URL } from "../constants.js";

const customMailto = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("NotiFlow custom")}`;

// Kieran, 8 Dec 2026: "Who you're buying from" is gone; that slot now says what a buyer gets on day one (the trading
// name stays in the footer and the terms). Decision 19: the product is Watchlist (/watchlist), up to five brands.
const TRUST = [
  {
    title: "What you get on day one",
    body: <>Each brand's last 12 weeks: busy days, offer mix and campaigns, then alerts as they change.</>,
  },
  {
    title: "How far to trust each figure",
    body: (
      <>
        Every figure carries a coverage label.{" "}
        <a href="/methodology" className={btn.link}>
          How the data is built
        </a>
      </>
    ),
  },
  {
    title: "Cancel any time",
    body: <>No contract. You keep access until the end of the month you paid for.</>,
  },
];

function Pricing() {
  return (
    <PublicShell
      title="Pricing: Watchlist €99 a month"
      description="NotiFlow Watchlist: follow the push notifications of up to five brands you compete with, with alerts when they change. €99 a month."
      path="/pricing"
      width="max-w-4xl"
      innerClassName="px-6 lg:px-8 pt-10 pb-16 space-y-10"
    >
      <header className="space-y-3">
        <p className={eyebrow}>Pricing</p>
        <h1 className={type.pageH1}>See what your competitors push, every week.</h1>
        <p className={type.lead}>Pick up to five brands. See each one against its own usual week, with alerts when a campaign or sale starts.</p>
      </header>

      {/* The Watchlist block comes first at every width (mobile included). */}
      <section aria-labelledby="watchlist-h" className={`${card.featured} flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between`}>
        <div className="space-y-1">
          <h2 id="watchlist-h" className="text-sm font-semibold text-pink-700">
            Watchlist
          </h2>
          <p className="text-slate-950">
            <span className="text-4xl font-extrabold tracking-tight sm:text-5xl">€99</span>
            <span className="text-base font-medium text-slate-600"> a month, up to five brands</span>
          </p>
          <p className="text-sm text-slate-600">Prices are final: nothing is added at checkout.</p>
        </div>
        <div className="flex flex-col items-stretch gap-3 sm:items-end">
          <a href={TRACKER_BUY_URL} className={btn.primary}>
            Start your watchlist
          </a>
        </div>
      </section>

      <p className="text-slate-700">
        <span className="font-semibold text-slate-900">Custom:</span> more than five brands, the data itself or paid API
        access.{" "}
        <a href={customMailto} className={btn.link}>
          Email {CONTACT_EMAIL}
        </a>
      </p>

      <section aria-labelledby="trust-h" className={`grid grid-cols-1 gap-6 sm:grid-cols-3 ${ruleList.wrap}`}>
        <h2 id="trust-h" className="sr-only">
          Before you buy
        </h2>
        {TRUST.map((t) => (
          <div key={t.title} className={ruleList.item}>
            <p className="text-sm font-semibold text-slate-900">{t.title}</p>
            <p className="mt-1 text-sm text-slate-600">{t.body}</p>
          </div>
        ))}
      </section>
    </PublicShell>
  );
}

export default Pricing;
