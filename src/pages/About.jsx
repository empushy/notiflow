// /about: what NotiFlow is, in one message (marketing.md item 4, insights.md 1.2/1.5, MINIMAL.md).
// Rules: no capture wording (how pushes are gathered is never described), no invented figures, no engagement or
// urgency framing, and the only privacy claim is the methodology one ("personal details are masked").
// Kieran, 8 Dec 2026: no ADAPT/IBM/PayPal, no "not a ranking" line, no "archive" or day/month dates (year only), the
// only size line is his approved "650k+ in-the-wild notifications from brands across 45+ categories", and the
// sample card is HTML text so it reads at every width. Decision 22: it is the Watchlist sample (no old digest PNG).
// Decision 19: the product named here is Watchlist (/watchlist).
// UX round 2 (2026-12-19): "Four ways in" moved here from the landing page (copy unchanged).
import React from "react";
import PublicShell from "../components/layout/PublicShell";
import { btn, eyebrow, ruleList, type } from "../components/ui/tokens";
import WatchlistSampleCard from "../components/ui/WatchlistSampleCard";
import { HowTo } from "../components/ui/LandingDetail";
import { ARCHIVE_SCALE_LINE, TRACKER_BUY_URL } from "../constants.js";
import KieranImage from "../images/kieran_image.jpg";

const NOT = [
  { title: "Not engagement data", body: "No taps, opens or conversions: sends, not engagement." },
  { title: "Not personal data", body: "Personal details are masked in every output." },
];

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
            <a href="/methodology" className={btn.cta}>
              See how the data is built&nbsp;→
            </a>
          </div>
          <p className="text-sm text-slate-600">{ARCHIVE_SCALE_LINE}.</p>
        </div>
        <WatchlistSampleCard />
      </section>

      <HowTo />

      <section aria-labelledby="not-h">
        <h2 id="not-h" className={type.h2}>
          What NotiFlow is not
        </h2>
        <ul className={`mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2 ${ruleList.wrap}`}>
          {NOT.map((n) => (
            <li key={n.title} className={ruleList.item}>
              <p className="font-semibold text-slate-900">{n.title}</p>
              <p className="mt-1 text-sm max-sm:text-base text-slate-600">{n.body}</p>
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
