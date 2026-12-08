// /about: what NotiFlow is, in one message (marketing.md item 4, insights.md 1.2/1.5, MINIMAL.md).
// Rules: no capture wording (how pushes are gathered is never described), no invented figures, no engagement or
// urgency framing, and the only privacy claim is the methodology one ("personal details are masked").
import React from "react";
import PublicShell from "../components/layout/PublicShell";
import { btn, eyebrow, type } from "../components/ui/tokens";
import { ARCHIVE, ARCHIVE_TEXT, TRACKER_BUY_URL } from "../constants.js";
import { SAMPLE } from "../utils/markets";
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
      innerClassName="px-4 sm:px-6 lg:px-8 pt-10 pb-16 space-y-14"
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
            <a href="/methodology" className={`${btn.link} text-center sm:text-left`}>
              See how the data is built →
            </a>
          </div>
          <p className="text-sm text-slate-600">
            {ARCHIVE_TEXT.pushes} pushes · {ARCHIVE_TEXT.brands} brands and apps · {ARCHIVE_TEXT.categories} app
            categories ({ARCHIVE.label}).
          </p>
        </div>
        <figure className="mx-auto w-full max-w-xs">
          <img
            src={SAMPLE.src}
            width={SAMPLE.width}
            height={SAMPLE.height}
            alt={SAMPLE.alt}
            loading="lazy"
            className="w-full rounded-2xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.12)]"
          />
          <figcaption className="mt-2 text-sm text-slate-600">A real Monday digest: Entertainment &amp; video, week of 23 Nov 2026.</figcaption>
        </figure>
      </section>

      <section aria-labelledby="not-h">
        <h2 id="not-h" className={type.h2}>
          What NotiFlow is not
        </h2>
        <ul className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-3">
          {NOT.map((n) => (
            <li key={n.title} className="border-l-4 border-pink-500 pl-4">
              <p className="font-semibold text-slate-900">{n.title}</p>
              <p className="mt-1 text-sm text-slate-600">{n.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="founder-h" className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <img src={KieranImage} alt="Kieran Fraser" width="96" height="96" loading="lazy" className="h-24 w-24 flex-none rounded-full object-cover" />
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
