// /about: what NotiFlow is, in one message (marketing.md item 4, insights.md 1.2/1.5, MINIMAL.md).
// Rules: no capture wording (how pushes are gathered is never described), no invented figures, no engagement or
// urgency framing, and the only privacy claim is the methodology one ("personal details are masked").
import React from "react";
import PublicShell from "../components/layout/PublicShell";
import { btn, eyebrow, ruleList, type } from "../components/ui/tokens";
import SampleFigure from "../components/ui/SampleFigure";
import { ARCHIVE, ARCHIVE_TEXT, TRACKER_BUY_URL } from "../constants.js";
import KieranImage from "../images/kieran_image.jpg";

const NOT = [
  { title: "Not engagement data", body: "No taps, opens or conversions: sends, not engagement." },
  { title: "Not a ranking", body: "We never rank brands against each other by volume." },
  { title: "Not personal data", body: "Personal details are masked in every output." },
];

function About() {
  return (
    <PublicShell
      title="About NotiFlow"
      description="NotiFlow tracks the push notifications apps send to their opted-in users, and turns that record into benchmarks and a Monday market digest."
      path="/about"
      width="max-w-5xl"
      innerClassName="px-6 lg:px-8 pt-10 pb-16 space-y-14"
    >
      <section className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-5">
          <p className={eyebrow}>About NotiFlow</p>
          <h1 className={type.pageH1}>The push notification record your team never had.</h1>
          <p className={type.lead}>
            NotiFlow tracks the push notifications apps send to their opted-in users, and has done since 2020. We turn
            that record into benchmarks and a Monday digest for CRM, retention and growth teams.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <a href={TRACKER_BUY_URL} className={`${btn.primary} w-full sm:w-auto`}>
              Start the market tracker
            </a>
            <a href="/methodology" className={`${btn.link} text-left`}>
              See how the data is built&nbsp;→
            </a>
          </div>
          <p className="text-[13px] text-slate-600 sm:hidden">
            Archive: {ARCHIVE_TEXT.pushes} pushes, {ARCHIVE.period}
          </p>
          <p className="hidden text-sm text-slate-600 sm:block">
            {ARCHIVE_TEXT.pushes} pushes · {ARCHIVE_TEXT.brands} brands and apps · {ARCHIVE_TEXT.categories} app
            categories ({ARCHIVE.label}).
          </p>
        </div>
        <SampleFigure
          className="mx-auto w-full max-w-xs"
          caption="A real Monday digest: Entertainment & video, week of 23 Nov 2026."
        />
      </section>

      <section aria-labelledby="not-h">
        <h2 id="not-h" className={type.h2}>
          What NotiFlow is not
        </h2>
        <ul className={`mt-5 grid grid-cols-1 gap-6 sm:grid-cols-3 ${ruleList.wrap}`}>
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
            Kieran has worked on push notifications since his PhD, and has built notification and data systems at the
            ADAPT Centre, IBM and PayPal.
          </p>
        </div>
      </section>
    </PublicShell>
  );
}

export default About;
