// Redesign screen 8: website /pricing (artboard WebPricing) when REDESIGN is on. Prices exactly as live and as in
// marketing/social/queue/KIERAN-PAYMENT-LINKS-2026-12-30.md. Feature lines come from the live pricing copy
// (utils/pricingPlans.js: every line follows what the app and API gate today); "Coming soon" rows are dropped.
// Buttons: VITE_CHECKOUT_URL_<PLAN> through utils/checkout.js (aac1d8a, merged): a Stripe link -> "Buy ...", plus "Or
// request an invoice"; empty -> "Request an invoice" (a pre-filled email the buyer sends). The redesign always shows a
// button: with VITE_FEATURE_CHECKOUT=0 it is the invoice email, never nothing.
import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import WebShell, { RivalLookup } from "../WebShell.jsx";
import { btn } from "../../components/ui/tokens";
import { ACADEMIC_PLANS, AGENCY_NOTES, API_PRICE_BANDS, PLAN_ROWS, REPORT_LINE, WHITE_LABEL_PDF } from "../../utils/pricingPlans.js";
import { AGENCY_UI, GAPS_WEB, STRONGYES_WEB } from "../../flags.js";
import { checkoutAction as action } from "../../utils/checkout.js";
import { CONTACT_EMAIL } from "../../constants.js";

const live = (v) => v && v !== "Coming soon";
const col = (i) => PLAN_ROWS.filter((r) => live(r[i])).map((r) => r[i]);
const band = (name) => (API_PRICE_BANDS.find((b) => b[0] === name) || [])[1] || "";
const acad = (name) => ACADEMIC_PLANS.find((p) => p.name.startsWith(name)) || {};

// Run 7 bug 31 (STRONGYES_WEB): the Agency card said "As Watchlist" and never named the white-label PDF.
const AGENCY_ITEMS = [
  "Everything in Watchlist",
  "Five brands for each of up to five clients",
  AGENCY_UI ? "A client switcher: each client's brands on your dashboard" : "A Watchlist login for each client",
  AGENCY_UI ? "A white-label PDF brief per client, with your logo and no NotiFlow branding, made in the app any time" : "A white-label PDF brief per client each month, with your logo",
  "CSV export of every chart",
];
// Agency-only rows for the compare table (the shared PLAN_ROWS keep "As Watchlist" for the older page).
const AGENCY_ROWS = [
  ["Client watchlists", "", "", AGENCY_UI ? "Up to five, with a client switcher" : "Up to five client logins"],
  ["White-label client brief (PDF)", "", "", AGENCY_UI ? "Per client, your logo, any time" : "Per client each month, your logo"],
];

const SEGMENTS = {
  brands: {
    label: "Brands & agencies",
    plans: [
      { name: "Free", price: "€0", per: "no card needed", who: "Look around before you buy.", items: col(1), cta: { to: "/auth?next=%2Fdashboard", label: "Start free" } },
      { name: "Watchlist", price: "€99", per: "a month", who: "For a brand team watching its rivals.", items: col(2), key: "watchlist", featured: true },
      { name: "Agency", price: "€249", per: "a month", who: "For agencies with several clients.", items: STRONGYES_WEB ? AGENCY_ITEMS : ["Everything in Watchlist", ...col(3).filter((t) => !/^(As Watchlist|Included)$/.test(t)), AGENCY_NOTES[0].a.split(". ")[0] + "."], key: "agency", link: STRONGYES_WEB ? { href: WHITE_LABEL_PDF, label: "See a sample white-label brief (PDF)" } : null },
      { name: "Competitor report", price: "€400", per: "one-off", who: "Done for you.", items: [REPORT_LINE.replace(/^€400 one-off: (.)/, (_, c) => c.toUpperCase())], key: "report" },
    ],
  },
  data: {
    label: "Data & API",
    plans: [
      { name: "Test key", price: "€0", per: "14 days", who: "Try the API on real aggregates.", items: [band("Test key").replace(/^free for 14 days\. /, "")], cta: { to: "/partner/benchmark-api", label: "Get a test key" } },
      { name: "Market API", price: "€500", per: "a month", who: "Industry and market aggregates.", items: [band("Market API").replace(/^€500 a month\. /, "")], key: "api_market", featured: true },
      { name: "Market API + 25 brands", price: "€1,500", per: "a month", who: "Adds brand-level figures.", items: [band("Market API + 25 brands").replace(/^€1,500 a month\. /, "")], key: "api_brands" },
      { name: "Custom or data feed", price: "from €500", per: "a month", who: "Custom cuts from €500 a month. Data feed from €2,500 a month.", items: [band("Data feed").replace(/^from €2,500 a month\. /, "")], key: "custom", fallback: { href: `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("NotiFlow Custom or data feed")}`, label: `Email ${CONTACT_EMAIL}` } },
    ],
  },
  uni: {
    label: "Universities",
    plans: [
      { name: "Thesis", price: "Free", per: acad("Thesis").per, who: "For a Masters or PhD thesis.", items: [acad("Thesis").line], cta: { to: "/academic", label: "Apply" } },
      { name: "Research Watchlist", price: "€490", per: "a year", who: "For a research group.", items: [acad("Research Watchlist").line], key: "academic_research", featured: true },
      { name: "Research data cut", price: "€250", per: "per paper", who: "A dataset for one paper.", items: [acad("Research data cut").line], key: "academic_data_cut" },
      { name: "Teaching", price: "€390", per: "per module-year", who: "Or €1,200 per department a year.", items: ["Class access for one module, cases and a class dataset each term."], key: "academic_teaching", extra: "academic_department" },
    ],
  },
};

// Always a button here: the Payment Link when set, else the invoice email (also with the CHECKOUT flag off).
const checkoutAction = (key) => action(key) || action(key, { enabled: true });

function Buy({ plan, dark }) {
  if (plan.cta)
    return <Link to={plan.cta.to} className={dark ? btn.primary : btn.secondary}>{plan.cta.label}</Link>;
  const a = checkoutAction(plan.key);
  if (!a) return <a href={plan.fallback?.href} className={btn.secondary}>{plan.fallback?.label}</a>;
  const b = plan.extra ? checkoutAction(plan.extra) : null;
  return (
    <div className="flex flex-col items-start gap-1">
      <a href={a.href} data-checkout={a.kind} data-plan={plan.key} className={dark ? btn.primary : btn.secondary} {...(a.kind === "buy" ? { target: "_blank", rel: "noopener" } : {})}>{a.label}</a>
      {a.kind === "buy" ? <a href={a.invoiceHref} className={`text-sm ${dark ? "text-pink-200" : "text-pink-700"} underline-offset-4 hover:underline`}>Or request an invoice</a> : null}
      {b ? <a href={b.href} data-checkout={b.kind} data-plan={plan.extra} className={`text-sm ${dark ? "text-pink-200" : "text-pink-700"} underline-offset-4 hover:underline`}>{GAPS_WEB ? "Department (€1,200 a year)" : "Department (€1,200)"}: {b.label.toLowerCase()}</a> : null}
    </div>
  );
}

function PlanCard({ plan }) {
  const dark = !!plan.featured;
  return (
    <article className={`flex flex-col rounded-2xl p-5 ${dark ? "bg-slate-900 text-white shadow-[0_12px_32px_rgba(15,23,42,0.25)]" : "border border-slate-200 bg-white shadow-[0_6px_24px_rgba(15,23,42,0.06)]"}`}>
      <div className="flex items-center justify-between gap-2">
        <h3 className={`text-lg font-semibold ${dark ? "text-white" : "text-slate-900"}`}>{plan.name}</h3>
        {dark ? <span className="rounded-full bg-[#FDC12A] px-2 py-0.5 text-[11px] font-bold text-slate-900">Recommended</span> : null}
      </div>
      <p className="mt-3"><span className={`text-4xl font-extrabold tabular-nums ${dark ? "text-white" : "text-slate-950"}`}>{plan.price}</span> <span className={dark ? "text-slate-300" : "text-slate-600"}>{plan.per}</span></p>
      <p className={`mt-2 text-sm ${dark ? "text-slate-200" : "text-slate-700"}`}>{plan.who}</p>
      <ul className="mt-4 space-y-2 text-sm">
        {plan.items.filter(Boolean).map((t) => (
          <li key={t} className="flex gap-2">
            <span aria-hidden="true" className={dark ? "text-[#FDC12A]" : "text-pink-700"}>{"\u2713"}</span>
            <span className={dark ? "text-slate-100" : "text-slate-800"}>{t}</span>
          </li>
        ))}
      </ul>
      {plan.link ? <a href={plan.link.href} className={`mt-3 text-sm font-semibold underline underline-offset-4 ${dark ? "text-pink-200" : "text-pink-800"}`}>{plan.link.label}</a> : null}
      <div className="mt-auto pt-5"><Buy plan={plan} dark={dark} /></div>
    </article>
  );
}

const FAQ = [
  ["Do you track my rivals?", "Use the lookup below. If a brand is missing, we show similar ones and you can ask us to add it."],
  ["Do you have open or click rates?", "No. NotiFlow shows what brands send: timing, offers, tone and words."],
  ["Can I pay by invoice?", "Yes, on any paid plan: use Request an invoice. Universities pay by invoice or purchase order."],
  ["Is VAT added?", "No. Nothing is added at checkout."],
];
// Run 7 bug 31 (STRONGYES_WEB): one FAQ per tab instead of the brand FAQ on every tab.
const FAQS = {
  brands: [
    FAQ[0],
    FAQ[1],
    ["How do I pay?", "By card on a secure payment page when the Buy button shows, or by invoice on any plan: use Request an invoice and we reply within one working day. The price shown is what you pay."],
    ["What does an agency get?", "Five brands for each of up to five clients, a switcher between them, and a white-label PDF brief per client with your logo and no NotiFlow branding."],
  ],
  data: [
    ["What is in the API?", "Industry and market aggregates as shares and indices (100 = the usual week), never raw counts. Market API + 25 brands adds brand-level figures."],
    ["Can I try it first?", "Yes: a test key on real aggregates for 14 days. See the API page."],
    ["How do I pay?", "By card on a secure payment page when the Buy button shows, or by invoice: use Request an invoice."],
  ],
  uni: [
    ["Who can use the university plans?", "Staff and students at universities and research institutes, for research and teaching."],
    ["How do universities pay?", "By invoice or purchase order: use Request an invoice."],
    ["Can I cite the data?", "Yes. The methodology page has the citation, and research data cuts carry a DOI."],
  ],
};

export default function Pricing() {
  const [params] = useSearchParams();
  const [seg, setSeg] = useState(SEGMENTS[params.get("for")] ? params.get("for") : "brands");
  const S = SEGMENTS[seg];
  const rows = [...PLAN_ROWS.filter((r) => r.slice(1).every((v) => v !== "Coming soon")), ...(STRONGYES_WEB ? AGENCY_ROWS : [])];
  return (
    <WebShell meta={{ title: "Pricing", description: "Free, Watchlist €99 a month, Agency €249 a month, API and university plans.", path: "/pricing" }}>
      <section className="mx-auto max-w-[1200px] px-4 pt-6 text-center sm:px-6">
        <p className="text-[13px] font-bold uppercase tracking-wider text-pink-800">Pricing</p>
        <h1 className="mt-2 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">Start free. Pay when you watch rivals.</h1>
        <div className="mt-6 inline-flex flex-wrap justify-center rounded-xl border border-slate-200 bg-white p-1" role="group" aria-label="Plans for">
          {Object.entries(SEGMENTS).map(([k, v]) => (
            <button key={k} type="button" aria-pressed={seg === k} onClick={() => setSeg(k)}
              className={`min-h-[44px] rounded-lg px-4 text-sm font-semibold ${seg === k ? "bg-slate-900 text-white" : "text-slate-700 hover:text-slate-950"}`}>
              {v.label}
            </button>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-8 grid max-w-[1200px] gap-4 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4" aria-label={S.label}>
        {S.plans.map((p) => <PlanCard key={p.name} plan={p} />)}
      </section>
      {STRONGYES_WEB && seg === "brands" ? (
        <p className="mx-auto mt-4 max-w-[1200px] px-4 text-sm text-slate-700 sm:px-6">
          More brands or clients? <button type="button" onClick={() => setSeg("data")} className="min-h-[44px] font-semibold text-pink-800 underline underline-offset-4">Custom plans start at €500 a month</button>.
        </p>
      ) : null}

      {seg === "brands" ? (
        <section className="mx-auto mt-10 max-w-[1200px] px-4 sm:px-6" aria-labelledby="cmp">
          <h2 id="cmp" className="text-xl font-bold text-slate-950">Compare plans</h2>
          <div className="mt-3 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="bg-slate-50 text-left">
                  <th className="p-3 font-semibold text-slate-600"><span className="sr-only">Feature</span></th>
                  <th className="p-3 font-semibold text-slate-900">Free</th>
                  <th className="p-3 font-semibold text-pink-800">Watchlist {"\u00b7"} €99</th>
                  <th className="p-3 font-semibold text-slate-900">Agency {"\u00b7"} €249</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r[0]} className="border-t border-slate-100 align-top">
                    <th scope="row" className="p-3 text-left font-medium text-slate-700">{r[0]}</th>
                    {r.slice(1).map((v, i) => <td key={i} className="p-3 text-slate-800">{STRONGYES_WEB && i === 2 && v === "As Watchlist" ? "As Watchlist, for each client" : v || "\u2013"}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <section className="mx-auto mt-10 grid max-w-[1200px] gap-4 px-4 sm:px-6 md:grid-cols-2" aria-labelledby="faq">
        <h2 id="faq" className="text-xl font-bold text-slate-950 md:col-span-2">Questions</h2>
        {(STRONGYES_WEB ? FAQS[seg] : FAQ).map(([q, a]) => (
          <div key={q} className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="font-semibold text-slate-900">{q}</h3>
            <p className="mt-1 text-slate-700">{a}</p>
          </div>
        ))}
      </section>

      <div className="mt-10 px-4 sm:px-6"><RivalLookup dark={false} /></div>
    </WebShell>
  );
}
