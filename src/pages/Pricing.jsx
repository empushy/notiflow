// /pricing while in-app billing is off (DECISIONS item 1): one offer, the EUR 99 per-market tracker, sold on
// www.empushy.com/tracker (the single checkout). Per-brand tracking, named competitors and paid API access are
// "Custom" (contact). The old EUR 0/5/25 API plan cards are gone: they never matched the API's plans
// (trial/basic/pro request limits, no prices), so paid API access is by email.
// MINIMAL.md: one block, one pink button, Custom as one line, no feature checklists.
import React from "react";
import PublicShell from "../components/layout/PublicShell";
import { btn, card, eyebrow, ruleList, type } from "../components/ui/tokens";
import { CONTACT_EMAIL, TRACKER_BUY_URL } from "../constants.js";

const SAMPLE_URL = "https://www.empushy.com/tracker#sample";
const TERMS_URL = "https://www.empushy.com/terms/tracker";
const PRIVACY_URL = "https://www.empushy.com/privacy-policy";
const customMailto = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("NotiFlow custom")}`;

const TRUST = [
  {
    title: "First-digest guarantee",
    body: <>Not useful? Email us within 14 days of paying for a full refund.</>,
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
    title: "Who you're buying from",
    body: (
      <>
        Kieran Fraser, trading as NotiFlow, Dublin.{" "}
        <span className="whitespace-nowrap">
          <a href={TERMS_URL} className={btn.link}>
            Terms
          </a>{" "}
          ·{" "}
          <a href={PRIVACY_URL} className={btn.link}>
            Privacy
          </a>
        </span>
      </>
    ),
  },
];

function Pricing() {
  return (
    <PublicShell
      title="Pricing: market tracker €99 a month"
      description="The NotiFlow market tracker: a two-page digest of your market every Monday. €99 a month per market, or €990 a year."
      path="/pricing"
      width="max-w-4xl"
      innerClassName="px-6 lg:px-8 pt-10 pb-16 space-y-10"
    >
      <header className="space-y-3">
        <p className={eyebrow}>Pricing</p>
        <h1 className={type.pageH1}>See what your market pushes, every week.</h1>
        <p className={type.lead}>One market, one two-page digest every Monday, with alerts when it moves.</p>
      </header>

      {/* The tracker block comes first at every width (mobile included). */}
      <section aria-labelledby="tracker-h" className={`${card.featured} flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between`}>
        <div className="space-y-1">
          <h2 id="tracker-h" className="text-sm font-semibold text-pink-700">
            Market tracker
          </h2>
          <p className="text-slate-950">
            <span className="text-4xl font-extrabold tracking-tight sm:text-5xl">€99</span>
            <span className="text-base font-medium text-slate-600"> a month, per market</span>
          </p>
          <p className="text-sm text-slate-600">or €990 a year. Prices are final: nothing is added at checkout.</p>
        </div>
        <div className="flex flex-col items-stretch gap-3 sm:items-end">
          <a href={TRACKER_BUY_URL} className={btn.primary}>
            Start the market tracker
          </a>
          <a href={SAMPLE_URL} className={`${btn.link} text-left text-sm sm:text-center`}>
            See a sample digest&nbsp;→
          </a>
        </div>
      </section>

      <p className="text-slate-700">
        <span className="font-semibold text-slate-900">Custom:</span> named competitors, more than one market, the data
        itself or paid API access.{" "}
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
