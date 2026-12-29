// /pricing while in-app billing is off (DECISIONS item 1): one offer. Decision 19 (8 Dec 2026): that offer is
// Watchlist, EUR 99 a month for up to five brands, started at /watchlist. More brands, the data itself and paid API
// access are "Custom" (contact). The old EUR 0/5/25 API plan cards are gone: they never matched the API's plans
// (trial/basic/pro request limits, no prices), so paid API access is by email.
// MINIMAL.md: one block, one pink button, Custom as one line. UX audit 2026-12-29: plus one free vs paid table (C3,
// data in utils/pricingPlans.js), its own H1 (not Home's), and no card/checkout promise while the button is an email (R5).
import React from "react";
import PublicShell from "../components/layout/PublicShell";
import SampleLink from "../components/ui/SampleLink";
import { btn, card, eyebrow, ruleList, type } from "../components/ui/tokens";
import { CONTACT_EMAIL, WATCHLIST_BUY_URL, WATCHLIST_MAILTO, WATCHLIST_TERMS_PATH } from "../constants.js";
import { CUSTOM_LINE, REPORT_LINE, planCards, shownPlans } from "../utils/pricingPlans.js";
import { PRICING_CUSTOM_PLANS } from "../flags.js";

const { columns: PLAN_COLUMNS, rows: PLAN_ROWS } = shownPlans(PRICING_CUSTOM_PLANS);

const customMailto = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("NotiFlow custom")}`;
// R5 (2026-12-29): the button opens an email until a Stripe Payment Link is pasted into constants.js.
const BY_EMAIL = WATCHLIST_BUY_URL === WATCHLIST_MAILTO;
// Growth copy (REPLY-2026-12-29-audit-fixes-growth.md items 2 and 7).
const START_LINE = BY_EMAIL ? "Email us to start; we send a payment link. No contract." : "Secure payment through Stripe.";
const BUY_LABEL = BY_EMAIL ? "Email us to start" : "Start your watchlist";

// Kieran, 8 Dec 2026: "Who you're buying from" is gone; that slot now says what a buyer gets on day one (the trading
// name stays in the footer and the terms). Decision 19: the product is Watchlist (/watchlist), up to five brands.
const TRUST = [
  {
    title: "What you get on day one",
    body: <>Each brand's last 12 weeks: busy days, offer mix and campaigns, against its market.</>,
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

// Five Watchlist questions (decision 25, ported from the parked www FAQ). No copy check or export, no guarantee.
const FAQ = [
  [
    "How do I start?",
    <>
      {BY_EMAIL ? "Email us the brands you want to follow. We check we cover them and send you a payment link." : START_LINE} Then sign in at{" "}
      <a href="/watch" className={btn.link}>
        notiflow.empushy.com
      </a>{" "}
      with the same email and pick up to five brands.
    </>,
  ],
  [
    "What does each brand page show?",
    "The brand against its own usual week, its offer mix and a timeline of its campaigns. Shares and indices, never raw totals.",
  ],
  // Decisions row 1 (2026-12-22): sale notices are switched off, so this page promises none. Growth's answer
  // (PRICING-PAGE-COPY.md, 20 Dec), reworded; a web test guards the whole file.
  ["Will you tell me when a rival starts a sale?", "Coming soon. We switch that on only when it's right more than 8 times in 10."],
  [
    "How do I cancel?",
    `Email ${CONTACT_EMAIL}, or use the billing link in your receipt. There is no contract: your plan stops renewing and you keep access to the end of the month you paid for.`,
  ],
  [
    "How far can I trust the figures?",
    <>
      Brands segment and personalise their sends, so read every figure as directional. Thin data is labelled. There are
      no taps, opens or conversions, and no personal data.{" "}
      <a href="/methodology" className={btn.link}>
        How the data is built
      </a>
    </>,
  ],
];

const dash = (
  <span className="text-slate-400" aria-label="Not included">
    –
  </span>
);

// Free vs Watchlist vs Custom. A real table from sm up; one stacked block per plan on phones (MINIMAL.md "Mobile").
function PlanTable() {
  return (
    <section aria-labelledby="plans-h" className="space-y-4">
      <h2 id="plans-h" className={type.h2}>
        What each plan includes
      </h2>
      <div className="max-sm:hidden overflow-x-auto">
        <table className="w-full table-fixed border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-300 align-bottom">
              <th scope="col" className="w-[22%] py-3 pr-4">
                <span className="sr-only">Feature</span>
              </th>
              {PLAN_COLUMNS.map((c) => (
                <th key={c.key} scope="col" className={`py-3 pr-4 ${c.featured ? "bg-pink-50 pl-3 text-pink-700" : "text-slate-900"}`}>
                  <span className="block font-semibold">{c.name}</span>
                  <span className="block text-lg font-extrabold text-slate-950">
                    {c.price}
                    {c.per && <span className="text-sm font-medium text-slate-600"> {c.per}</span>}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {PLAN_ROWS.map(([label, ...cells]) => (
              <tr key={label} className="align-top">
                <th scope="row" className="py-3 pr-4 font-semibold text-slate-900">
                  {label}
                </th>
                {cells.map((v, i) => (
                  <td key={PLAN_COLUMNS[i].key} className={`py-3 pr-4 text-slate-700 ${PLAN_COLUMNS[i].featured ? "bg-pink-50 pl-3" : ""}`}>
                    {v || dash}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="sm:hidden divide-y divide-slate-200 border-y border-slate-200">
        {planCards(PLAN_COLUMNS, PLAN_ROWS).map((c) => (
          <div key={c.key} className="py-4">
            <h3 className={`text-base font-semibold ${c.featured ? "text-pink-700" : "text-slate-900"}`}>
              {c.name}: <span className="text-slate-950">{c.price}</span>
              {c.per && <span className="font-medium text-slate-600"> {c.per}</span>}
            </h3>
            <dl className="mt-2 space-y-2 text-base">
              {c.items.map(([label, v]) => (
                <div key={label}>
                  <dt className="font-semibold text-slate-900">{label}</dt>
                  <dd className="text-slate-700">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </section>
  );
}

function Pricing() {
  return (
    <PublicShell
      title="Pricing: Watchlist €99 a month"
      description="NotiFlow Watchlist: follow the push notifications of up to five brands you compete with, each against its own usual week. €99 a month."
      path="/pricing"
      width="max-w-4xl"
      innerClassName="px-6 lg:px-8 pt-10 pb-16 space-y-10"
    >
      <header className="space-y-3">
        <p className={eyebrow}>Pricing</p>
        <h1 className={type.pageH1}>
          {PRICING_CUSTOM_PLANS ? "Free to start. €99 a month to watch five rivals." : "Follow five rivals for €99 a month."}
        </h1>
        <p className={type.lead}>Check and Explore are free. Pay when you want your rivals watched.</p>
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
          <p className="text-sm max-sm:text-base text-slate-600">
            {START_LINE}{" "}
            <a href={WATCHLIST_TERMS_PATH} className={btn.link}>
              Watchlist terms
            </a>
          </p>
        </div>
        <div className="flex flex-col items-stretch gap-3 sm:items-end">
          <a href={WATCHLIST_BUY_URL} className={btn.primary}>
            {BUY_LABEL}
          </a>
          <SampleLink />
        </div>
      </section>

      {PRICING_CUSTOM_PLANS ? (
        <div className="space-y-2 text-slate-700">
          <p>
            <span className="font-semibold text-slate-900">Custom,</span> {CUSTOM_LINE}{" "}
            <a href={customMailto} className={btn.link}>
              Email {CONTACT_EMAIL}
            </a>
          </p>
          <p>
            <span className="font-semibold text-slate-900">Competitor report,</span> {REPORT_LINE}
          </p>
        </div>
      ) : (
        <p className="text-slate-700">
          <span className="font-semibold text-slate-900">Custom:</span> more than five brands, the data itself or paid API
          access.{" "}
          <a href={customMailto} className={btn.link}>
            Email {CONTACT_EMAIL}
          </a>
        </p>
      )}

      <PlanTable />

      <section aria-labelledby="trust-h" className={`grid grid-cols-1 gap-6 sm:grid-cols-3 ${ruleList.wrap}`}>
        <h2 id="trust-h" className="sr-only">
          Before you buy
        </h2>
        {TRUST.map((t) => (
          <div key={t.title} className={ruleList.item}>
            <p className="text-sm font-semibold text-slate-900">{t.title}</p>
            <p className="mt-1 text-sm max-sm:text-base text-slate-600">{t.body}</p>
          </div>
        ))}
      </section>
      <section aria-labelledby="faq-h" className="max-w-3xl">
        <h2 id="faq-h" className={type.h2}>
          Questions
        </h2>
        <div className="mt-3 divide-y divide-slate-200 border-y border-slate-200">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group py-3">
              <summary className="min-h-[44px] cursor-pointer py-3 font-semibold text-slate-900">{q}</summary>
              <p className="mt-2 text-slate-700">{a}</p>
            </details>
          ))}
        </div>
      </section>
    </PublicShell>
  );
}

export default Pricing;
