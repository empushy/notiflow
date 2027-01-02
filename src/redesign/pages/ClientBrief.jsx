// Agency white-label client brief (AGENCY_UI, Priya, run 7): /clients/brief?client=<id>. One page per client with the
// agency's own name and logo and no NotiFlow branding; what is on screen is what prints ("Save as PDF" = the browser's
// print to PDF, so the PDF matches the screen). Per brand, live routes only:
//   /web/coverage/brand (name, industry, how sure), /web/brand-profile (one-line summary, busiest time, peer stats),
//   /web/explore/brand (offer / emoji / overnight shares and the industry average), /web/explore/pace (vs usual week),
//   /web/brand-profile/pushes (latest pushes, word for word).
// Shares and changes only, never counts; UK & Irish time; no per-app ranks.
import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

import usePageMeta from "../../components/layout/usePageMeta";
import { useGet } from "../ui.jsx";
import { useClients, useTier } from "../syui.jsx";
import { TZ_LABEL, isThinBrand, slugLabel, whenLocal } from "../strongyes.js";
import { GAPS_WEB, R9_RIVALS, RUN8_WEB } from "../../flags.js";
import { figuresEmpty, isThinBrandR8, sureShown } from "../run8.js";
import { longBasis, oneSure } from "../run9.js";
import { dayName, hourBand, pct, shortDate, signed, sureWord, tidyJoin } from "../lib.js";
import { btn } from "../../components/ui/tokens";

function Stat({ label, value, industry }) {
  return (
    <div className="rounded-xl border border-slate-200 p-3 print:border-slate-300">
      <p className="text-[12px] text-slate-600">{label}</p>
      <p className="mt-0.5 text-xl font-bold tabular-nums text-slate-950">{value}</p>
      {industry ? <p className="text-[12px] text-slate-600">Industry average {industry}</p> : null}
    </div>
  );
}

function BriefBrand({ slug }) {
  const cov = useGet(`/web/coverage/brand?slug=${encodeURIComponent(slug)}`);
  const b = cov.data?.brand;
  const name = b?.name || (GAPS_WEB ? slugLabel(slug) : slug.replace(/-/g, " "));
  const fig = useGet(`/web/explore/brand?brand=${encodeURIComponent(slug)}`, { auth: true });
  const prof = useGet(`/web/brand-profile?brand=${encodeURIComponent(slug)}`, { auth: true });
  const pace = useGet(b ? `/web/explore/pace?brand=${encodeURIComponent(name)}` : "", { auth: true, skip: !b });
  const pushes = useGet(`/web/brand-profile/pushes?brand=${encodeURIComponent(slug)}&limit=3`, { auth: true });
  if (cov.loading || fig.loading || prof.loading) return <div className="h-48 animate-pulse rounded-xl bg-slate-100 print:hidden" />;
  const F = fig.data?.figures || {};
  const M = fig.data?.market?.figures || {};
  const P = prof.data || {};
  const thin = RUN8_WEB ? isThinBrandR8(F, P) : isThinBrand(F, P);
  const change = Number.isFinite(pace.data?.pace?.pct) ? pace.data.pace.pct : null;
  const busy = P.timing?.busiest;
  // run 9 (R9-7): the API's one word (coverage/brand brand.sure), the same as the brand page and its summary
  const sure = R9_RIVALS ? oneSure(b, b?.history, { thin: thin || figuresEmpty(F) }) : RUN8_WEB ? sureShown(sureWord(b?.history), { thin: thin || figuresEmpty(F) }) : sureWord(b?.history);
  const long = longBasis(fig.data);
  const rows = (pushes.data?.notifications || []).slice(0, 3);
  return (
    <section className="break-inside-avoid border-t border-slate-200 pt-5" aria-label={name}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-bold text-slate-950">{name}</h2>
        <p className="text-[13px] text-slate-600">{[b?.market?.label, sure ? `How sure we are: ${sure}` : ""].filter(Boolean).join(" \u00b7 ")}</p>
      </div>
      {!b ? <p className="mt-2 text-sm text-slate-700">Collection for {name} has been requested; its figures join this brief once it starts.</p> : null}
      {P.summary?.text ? <p className="mt-2 text-[15px] font-semibold text-slate-900">{P.summary.text}</p> : null}
      {b && !thin ? (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Sending vs its usual week" value={change == null ? "\u2013" : signed(change)} />
          <Stat label="Pushes with an offer" value={pct(F.offer)} industry={Number.isFinite(M.offer) ? pct(M.offer) : ""} />
          <Stat label="Pushes with an emoji" value={pct(F.emoji)} industry={Number.isFinite(M.emoji) ? pct(M.emoji) : ""} />
          <Stat label="Busiest" value={busy ? `${dayName(busy.weekday)} ${hourBand(busy.hour)}` : "\u2013"} />
          {long ? <p className="col-span-2 text-[12px] text-slate-600 sm:col-span-4">{name} sends now and then, so its offer, emoji and busiest figures cover the {long}.</p> : null}
        </div>
      ) : b ? (
        <p className="mt-2 text-sm text-slate-700">Weekly averages for {name} switch on once it sends steadily; until then this brief shows what it sent, word for word.</p>
      ) : null}
      {rows.length ? (
        <div className="mt-3">
          <p className="text-[12px] font-bold uppercase tracking-wider text-slate-600">Latest notifications, word for word</p>
          <ul className="mt-1 space-y-1.5">
            {rows.map((n) => (
              <li key={n.id} className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-800 print:bg-white print:border print:border-slate-200">
                <span className="mr-2 tabular-nums text-slate-600">{whenLocal(n.posted)}</span>{tidyJoin(n.text)}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

export default function ClientBrief() {
  usePageMeta({ title: "Client brief", noindex: true });
  const [params] = useSearchParams();
  const { isAuthenticated, isLoading } = useAuth0();
  const tier = useTier();
  const clients = useClients();
  const meta = useGet("/web/explore/meta");
  const [credit, setCredit] = useState(false);
  const set = clients.state.sets.find((s) => s.id === params.get("client")) || clients.active;
  const ag = clients.state.agency;
  const today = new Date().toISOString().slice(0, 10);
  const dataTo = meta.data?.data_to;
  if (isLoading || tier.loading || clients.loading) return <div className="mx-auto max-w-3xl p-8"><div className="h-64 animate-pulse rounded-xl bg-slate-100" /></div>;
  if (!isAuthenticated || !tier.agency || !set)
    return (
      <main className="mx-auto max-w-2xl p-8 font-inter">
        <h1 className="text-2xl font-bold text-slate-950">Client brief</h1>
        <p className="mt-2 text-slate-700">{!isAuthenticated || !tier.agency ? "The white-label client brief is part of the Agency plan." : "Pick a client first."}</p>
        <Link to={!isAuthenticated || !tier.agency ? "/pricing?for=brands" : "/clients"} className={`${btn.primary} mt-4`}>{!isAuthenticated || !tier.agency ? "See Agency" : "Open clients"}</Link>
      </main>
    );
  return (
    <div className="min-h-screen bg-slate-100 font-inter text-slate-900 print:bg-white">
      <div className="sticky top-0 z-10 border-b border-slate-200 bg-white print:hidden">
        <div className="mx-auto flex max-w-[820px] flex-wrap items-center gap-3 px-4 py-3">
          <Link to="/clients" className={btn.secondary}>Back to clients</Link>
          <button type="button" onClick={() => window.print()} className={btn.primary}>Save as PDF</button>
          <label className="inline-flex min-h-[44px] items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={credit} onChange={(e) => setCredit(e.target.checked)} className="h-5 w-5 rounded border-slate-400" />
            Credit the source
          </label>
          <p className="w-full text-[13px] text-slate-600">In the print window choose {"\u201c"}Save as PDF{"\u201d"}. The PDF is this page: your name and logo, no NotiFlow branding.</p>
        </div>
      </div>
      <main className="mx-auto my-6 max-w-[820px] rounded-2xl bg-white p-8 shadow-sm print:my-0 print:max-w-none print:rounded-none print:p-0 print:shadow-none">
        <header className="flex flex-wrap items-center justify-between gap-4 pb-5">
          <div className="flex items-center gap-3">
            {ag.logo ? <img src={ag.logo} alt={ag.name ? `${ag.name} logo` : "Agency logo"} className="h-12 max-w-[180px] object-contain" /> : null}
            {ag.name ? <span className="text-lg font-bold text-slate-950">{ag.name}</span> : null}
          </div>
          <p className="text-sm text-slate-600">{shortDate(today)} {today.slice(0, 4)}</p>
        </header>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-950">Competitor brief: {set.name}</h1>
        <p className="mt-1 text-sm text-slate-600">Push notifications, last 8 weeks{dataTo ? ` to ${shortDate(dataTo)} ${dataTo.slice(0, 4)}` : ""}. Times in {TZ_LABEL}.</p>
        <div className="mt-6 space-y-6">
          {set.brands.length ? set.brands.map((s) => <BriefBrand key={s} slug={s} />) : <p className="text-slate-700">No brands in this client yet. <Link to="/clients" className={btn.link}>Add brands</Link></p>}
        </div>
        <footer className="mt-8 border-t border-slate-200 pt-3 text-[12px] text-slate-600">
          Figures are shares of each brand{"\u2019"}s pushes and changes against its own usual week, never counts. {"\u201c"}How sure we are{"\u201d"} says how much history stands behind each brand.{credit ? " Source: NotiFlow." : ""}
        </footer>
      </main>
    </div>
  );
}
