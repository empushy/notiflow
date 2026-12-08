// /about: what NotiFlow is, in one message (marketing.md item 4, insights.md 1.2/1.5, MINIMAL.md).
// Rules: no capture wording (how pushes are gathered is never described), no invented figures, no engagement or
// urgency framing, and the only privacy claim is the methodology one ("personal details are masked").
// Kieran, 8 Dec 2026: no ADAPT/IBM/PayPal, no "not a ranking" line, no "archive" or day/month dates (year only), the
// only size line is his approved "650k+ in-the-wild notifications from 1.1k+ brands in 45+ categories", and the
// sample card is HTML text so it reads at every width. Decision 22: it is the Watchlist sample (no old digest PNG).
// Decision 19: the product named here is Watchlist (/watchlist).
import React from "react";
import PublicShell from "../components/layout/PublicShell";
import { btn, eyebrow, ruleList, type } from "../components/ui/tokens";
import WATCHLIST_SAMPLE from "../data/watchlistSample.json";
import { TRACKER_BUY_URL } from "../constants.js";
import KieranImage from "../images/kieran_image.jpg";

const NOT = [
  { title: "Not engagement data", body: "No taps, opens or conversions: sends, not engagement." },
  { title: "Not personal data", body: "Personal details are masked in every output." },
];

// Decision 22: the Watchlist sample card, from insights' about-card.json (display fields only, copied into
// src/data/watchlistSample.json; the checks and build notes stay internal because this repo is public). One anonymised
// brand: shares, an index and an hour only, no counts, no dates beyond the year.
function WatchlistSample() {
  const d = WATCHLIST_SAMPLE;
  return (
    <figure className="mx-auto w-full max-w-md">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.10)]">
        <div className="flex h-1.5" aria-hidden="true">
          <span className="w-3/4 bg-pink-500" />
          <span className="w-1/4 bg-amber-400" />
        </div>
        <div className="p-5 sm:p-6">
          <p className="text-sm text-slate-600">{d.heading}</p>
          <p className="mt-0.5 text-xl font-bold tracking-tight text-slate-950">{d.brand_label}</p>
          <p className="text-sm text-slate-600">{d.market_label}</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {d.tiles.map((t) => (
              <div key={t.label} className="rounded-xl bg-pink-50 px-3.5 py-3">
                <p className="text-[1.75rem] font-extrabold leading-none tracking-tight text-pink-700">{t.value}</p>
                <p className="mt-1.5 text-sm leading-snug text-slate-700">{t.label}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-xl bg-amber-50 px-3.5 py-3">
            <p className="text-sm font-semibold text-slate-900">{d.alerts_heading}</p>
            <ul className="mt-1.5 space-y-1 text-[15px] leading-snug text-slate-700">
              {d.alerts.map((a) => (
                <li key={a} className="flex gap-2">
                  <span aria-hidden="true" className="mt-[7px] h-2 w-2 flex-none rounded-sm bg-pink-500" />
                  {a}
                </li>
              ))}
            </ul>
          </div>
          <p className="mt-3 text-[13px] leading-snug text-slate-600">{d.coverage_label}</p>
        </div>
      </div>
      <figcaption className="mt-3 text-sm text-slate-600">
        {d.caption}
        <details className="mt-1">
          <summary className={`${btn.link} cursor-pointer text-sm`}>How this was built</summary>
          <p className="mt-1 text-[13px] leading-snug text-slate-600">{d.method_note}</p>
        </details>
      </figcaption>
    </figure>
  );
}

function About() {
  return (
    <PublicShell
      title="About NotiFlow"
      description="NotiFlow tracks the push notifications apps send to their opted-in users, and turns that record into benchmarks and a watchlist of the brands you compete with."
      path="/about"
      width="max-w-5xl"
      innerClassName="px-6 lg:px-8 pt-10 pb-16 space-y-14"
    >
      <section className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-5">
          <p className={eyebrow}>About NotiFlow</p>
          <h1 className={type.pageH1}>The push notification record your team never had.</h1>
          <p className={type.lead}>
            NotiFlow tracks the push notifications apps send to their opted-in users, and has done since 2020. Watchlist
            turns that record into a weekly view of up to five brands you compete with, with alerts when they change.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <a href={TRACKER_BUY_URL} className={`${btn.primary} w-full sm:w-auto`}>
              Start your watchlist
            </a>
            <a href="/methodology" className={`${btn.link} text-left`}>
              See how the data is built&nbsp;→
            </a>
          </div>
          <p className="text-sm text-slate-600">650k+ in-the-wild notifications from 1.1k+ brands in 45+ categories.</p>
        </div>
        <WatchlistSample />
      </section>

      <section aria-labelledby="not-h">
        <h2 id="not-h" className={type.h2}>
          What NotiFlow is not
        </h2>
        <ul className={`mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2 ${ruleList.wrap}`}>
          {NOT.map((n) => (
            <li key={n.title} className={ruleList.item}>
              <p className="font-semibold text-slate-900">{n.title}</p>
              <p className="mt-1 text-sm text-slate-600">{n.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="founder-h" className="flex flex-row items-start gap-4 sm:items-center sm:gap-5">
        <img src={KieranImage} alt="Kieran Fraser" width="96" height="96" loading="lazy" className="h-16 w-16 flex-none rounded-full object-cover sm:h-24 sm:w-24" />
        <div>
          <h2 id="founder-h" className={type.h3}>
            Kieran Fraser, PhD, founder. Dublin.
          </h2>
          <p className="mt-1 max-w-2xl text-slate-700">
            Kieran has worked on push notifications since his PhD at Trinity College Dublin.
          </p>
        </div>
      </section>
    </PublicShell>
  );
}

export default About;
