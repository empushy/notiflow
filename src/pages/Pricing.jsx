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
import SignUpFree from "../components/layout/SignUpFree";
import CheckoutButton from "../components/ui/CheckoutButton";
import { checkoutAction } from "../utils/checkout.js";
import {
  AGENCY_NOTES,
  API_DOCS_PATH,
  CUSTOM_DATA_LINE,
  SANDBOX_LINE,
  CUSTOM_LINE,
  API_PRICE_BANDS,
  PLAN_MAIL,
  REPORT_LINE,
  SAMPLE_CSV_PATH,
  HISTORY_CSV_URL,
  HISTORY_CSV_PATH,
  SAMPLE_README_PATH,
  planCards,
  planMailto,
  shownPlans,
  TEST_KEY_REPLY,
} from "../utils/pricingPlans.js";
import { ACADEMIC_PRICES, API_PRICES, RUN4_WEB, RUN5_WEB, RUN6_WEB, BULK_COVERAGE, CUSTOM_DATA_KIT, GUIDE, DATA_LICENCE, PRICING_BUY_CTAS, PRICING_CUSTOM_PLANS, SAMPLE_PAGES_V2, SAMPLES_RUN3 } from "../flags.js";

const { columns: PLAN_COLUMNS, rows: PLAN_ROWS } = shownPlans(PRICING_CUSTOM_PLANS);

const customMailto = PRICING_BUY_CTAS
  ? planMailto("custom", CONTACT_EMAIL)
  : `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(API_PRICES ? "NotiFlow Custom, from €500 a month" : "NotiFlow custom")}`;
// R5 (2026-12-29): the button opens an email until a Stripe Payment Link is pasted into constants.js.
// CHECKOUT (2026-12-30, utils/checkout.js): "Buy Watchlist" opens VITE_CHECKOUT_URL_WATCHLIST; empty -> "Request an
// invoice" (a pre-filled email). Off: the R5 email button below.
const WATCHLIST_ACTION = checkoutAction("watchlist");
const BY_EMAIL = WATCHLIST_ACTION ? WATCHLIST_ACTION.kind === "invoice" : WATCHLIST_BUY_URL === WATCHLIST_MAILTO;
// Growth copy (REPLY-2026-12-29-audit-fixes-growth.md items 2 and 7).
const START_LINE = WATCHLIST_ACTION
  ? BY_EMAIL
    ? "Request an invoice: we check we cover your brands, then email it. No contract."
    : "Secure payment through Stripe to EmPushy, the company behind NotiFlow: EmPushy is the name on your card statement. No contract."
  : BY_EMAIL
    ? "Email us to start; we send a payment link. No contract."
    : "Secure payment through Stripe.";
const BUY_LABEL = WATCHLIST_ACTION ? WATCHLIST_ACTION.label : BY_EMAIL ? "Email us to start" : "Start your watchlist";
const WATCHLIST_HREF = WATCHLIST_ACTION ? WATCHLIST_ACTION.href : WATCHLIST_BUY_URL;
// The API bands that can be bought (the free test key and "from" prices stay on email).
const BAND_PLAN = { "Market API": "api_market", "Market API + 25 brands": "api_brands", "Data feed": "data_feed" };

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
      {BY_EMAIL
        ? WATCHLIST_ACTION
          ? "Request an invoice with the brands you want to follow. We check we cover them and email you the invoice."
          : "Email us the brands you want to follow. We check we cover them and send you a payment link."
        : START_LINE}{" "}
      Then sign in at{" "}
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
  ...(GUIDE
    ? [[
        "What does each feature do?",
        <>
          Every feature in a few lines, with an example, in the{" "}
          <a href="/guide" className={btn.link}>
            guide
          </a>
          .
        </>,
      ]]
    : []),
  // Decisions row 1 (2026-12-22): sale notices are switched off, so this page promises none. Growth's answer
  // (PRICING-PAGE-COPY.md, 20 Dec), reworded; a web test guards the whole file.
  ["Will you tell me when a rival starts a sale?", "Each Watchlist brand shows whether a sale is likely in the next 7 days. An email when a rival starts a sale: coming soon."],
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

// Persona re-run 2026-12-29 (PRICING_BUY_CTAS): a button under every plan. Outline style, so the Watchlist block
// above keeps the page's one pink button.
function PlanCta({ planKey }) {
  const cls = `${btn.secondary} w-full text-sm sm:text-sm`;
  if (planKey === "free") return <SignUpFree className={cls} returnTo="/explore" />;
  if (planKey === "watchlist")
    return (
      <a href={WATCHLIST_HREF} className={cls} data-checkout={WATCHLIST_ACTION?.kind} data-plan="watchlist">
        {BUY_LABEL}
      </a>
    );
  if (checkoutAction(planKey)) return <CheckoutButton planKey={planKey} className={cls} invoiceLink />;
  if (PLAN_MAIL[planKey])
    return (
      <a href={planMailto(planKey, CONTACT_EMAIL)} className={cls}>
        {PLAN_MAIL[planKey].label}
      </a>
    );
  return null;
}

function AgencyNotes() {
  return (
    <div className="divide-y divide-slate-200 border-y border-slate-200">
      {AGENCY_NOTES.map((n) => (
        <details key={n.q} className="py-1">
          <summary className="min-h-[44px] cursor-pointer py-3 font-semibold text-slate-900">{n.q}</summary>
          <p className="pb-3 text-slate-700 max-sm:text-base">{n.a}</p>
          {SAMPLES_RUN3 && n.link ? (
            <p className="pb-3 text-slate-700 max-sm:text-base">
              <a href={n.link.href} className={btn.link}>
                {n.link.text}
              </a>{" "}
              {n.link.note}
            </p>
          ) : null}
        </details>
      ))}
      {BULK_COVERAGE ? (
        <p className="py-3 text-slate-700 max-sm:text-base">
          <a href="/coverage/bulk" className={btn.link}>
            Check your clients&apos; rivals, up to 25 at once
          </a>
        </p>
      ) : null}
    </div>
  );
}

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
          {PRICING_BUY_CTAS ? (
            <tfoot>
              <tr className="border-t border-slate-300 align-top">
                <th scope="row" className="py-3 pr-4">
                  <span className="sr-only">Start</span>
                </th>
                {PLAN_COLUMNS.map((c) => (
                  <td key={c.key} className={`py-3 pr-4 ${c.featured ? "bg-pink-50 pl-3" : ""}`}>
                    <PlanCta planKey={c.key} />
                  </td>
                ))}
              </tr>
            </tfoot>
          ) : null}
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
            {PRICING_BUY_CTAS ? (
              <div className="mt-3">
                <PlanCta planKey={c.key} />
              </div>
            ) : null}
          </div>
        ))}
      </div>
      {PRICING_BUY_CTAS && PRICING_CUSTOM_PLANS ? (
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-slate-900">Agency</h3>
          <AgencyNotes />
        </div>
      ) : null}
      {SAMPLE_PAGES_V2 ? (
        <p className="text-sm text-slate-700 max-sm:text-base">
          <a href="/sample/brief" className={btn.link}>
            See a sample weekly brief
          </a>
        </p>
      ) : null}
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
          <a href={WATCHLIST_HREF} className={btn.primary} data-checkout={WATCHLIST_ACTION?.kind} data-plan="watchlist">
            {BUY_LABEL}
          </a>
          {WATCHLIST_ACTION?.kind === "buy" ? (
            <a href={WATCHLIST_ACTION.invoiceHref} className={`${btn.link} text-sm`} data-checkout="invoice-alt" data-plan="watchlist">
              Or request an invoice
            </a>
          ) : null}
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
            {checkoutAction("custom") ? (
              <>
                {" · "}
                <CheckoutButton planKey="custom" className={btn.link} />
              </>
            ) : null}
          </p>
          {CUSTOM_DATA_KIT ? (
            <p className="text-sm max-sm:text-base">
              <span className="font-semibold text-slate-900">API and data.</span> {CUSTOM_DATA_LINE}{" "}
              <a href={API_DOCS_PATH} className={btn.link}>
                Read the API docs
              </a>
              {" · "}
              <a href={SAMPLE_CSV_PATH} download className={btn.link}>
                Download the sample dataset (CSV)
              </a>
              {" · "}
              <a href={HISTORY_CSV_PATH} download className={btn.link}>
                Market history since 2020 (CSV)
              </a>
              {" "}
              <a href={SAMPLE_README_PATH} className={btn.link}>
                (README)
              </a>
              {RUN4_WEB ? (
                <>
                  {" · "}
                  <a href={HISTORY_CSV_URL} download className={btn.link}>
                    All markets, updated weekly (live CSV)
                  </a>
                </>
              ) : null}
              {DATA_LICENCE ? (
                <>
                  {" · "}
                  <a href="/terms/data" className={btn.link}>
                    Data licence
                  </a>
                </>
              ) : null}
            </p>
          ) : null}
          {CUSTOM_DATA_KIT && API_PRICES ? (
            <ul className="list-disc space-y-1 pl-5 text-sm max-sm:text-base" aria-label="API and data prices">
              {API_PRICE_BANDS.map(([head, body]) => (
                <li key={head}>
                  <span className="font-semibold text-slate-900">{head}:</span> {body}
                  {BAND_PLAN[head] ? (
                    <>
                      {" "}
                      <CheckoutButton planKey={BAND_PLAN[head]} className={btn.link} />
                    </>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
          {CUSTOM_DATA_KIT ? (
            <p className="text-sm max-sm:text-base">
              {SANDBOX_LINE}{" "}
              {RUN6_WEB ? (
                <span data-key-path>
                  <a href="/settings/api-keys" className={btn.link}>Make your key at Settings &gt; API keys</a>, then{" "}
                  <a href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("NotiFlow API test key")}`} className={btn.link}>
                    email us
                  </a>{" "}
                  to switch on a free 14-day test on that key.
                </span>
              ) : (
                <a href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("NotiFlow API test key")}`} className={btn.link}>
                  Ask for a test key
                </a>
              )}
              {RUN5_WEB ? <span data-test-key-reply>{" "}{TEST_KEY_REPLY}</span> : null}
            </p>
          ) : null}
          <p>
            <span className="font-semibold text-slate-900">Competitor report,</span> {REPORT_LINE}
          </p>
          {PRICING_BUY_CTAS ? (
            <div className="flex flex-wrap gap-3 pt-1">
              <CheckoutButton
                planKey="report"
                invoiceLink
                fallback={
                  <a href={planMailto("report", CONTACT_EMAIL)} className={btn.secondary}>
                    {PLAN_MAIL.report.label}
                  </a>
                }
              />
            </div>
          ) : null}
          {DATA_LICENCE ? (
            <p className="text-sm text-slate-600 max-sm:text-base">
              Reports, exports, Custom data and API responses are covered by our{" "}
              <a href="/terms/data" className={btn.link}>
                data licence
              </a>
              .
            </p>
          ) : null}
          {ACADEMIC_PRICES ? (
            <p>
              <span className="font-semibold text-slate-900">Academic &amp; research,</span> from free for a thesis.{" "}
              <a href="/academic" className={btn.link}>
                See academic plans
              </a>
            </p>
          ) : null}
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
