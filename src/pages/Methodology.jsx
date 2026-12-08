// /methodology: how NotiFlow data is built (trust pack doc 1 + doc 2 in words). Behind VITE_FEATURE_METHODOLOGY
// (inline check in App.jsx, so a build with the flag off drops this page and its copy from the bundle).
// Rules for this copy: never state how data is captured; no counts of pushes or apps; no provider names; no
// engagement rates; no embargoed research fields. The licence template's attribution clause links here.
//
// PII_STORAGE_LIVE: the storage-time personal-data detector (masked copy, typed placeholders, exposes_pii) is built
// but NOT deployed yet (REPLY-2026-12-04-tv-1). Until it is deployed, the page claims only what is true today:
// personal details are masked in every output. Set VITE_PII_STORAGE_LIVE=1 only after the deploy.
import React from "react";
import { Card, Caveat, ToolShell } from "../components/tools/ToolParts";
import { CONTACT_EMAIL } from "../constants.js";

import { PII_STORAGE_LIVE } from "../flags.js";
const VERSION = "Version 1.1, 6 Dec 2026";

const h2 = "font-extrabold text-2xl text-slate-950 mb-3";
const li = "flex gap-3";
const dot = "mt-2 h-2 w-2 flex-none rounded-full bg-pink-500";
const pill = {
  good: "bg-emerald-100 text-emerald-800",
  partial: "bg-amber-100 text-amber-900",
  thin: "bg-pink-100 text-pink-800",
};

function List({ items }) {
  return (
    <ul className="space-y-2 text-slate-700">
      {items.map(([b, t]) => (
        <li key={b} className={li}>
          <span className={dot} aria-hidden="true" />
          <span>
            <strong className="text-slate-900">{b}</strong> {t}
          </span>
        </li>
      ))}
    </ul>
  );
}

const PERIODS = [
  ["Archive, early", "Oct 2020 - Oct 2024", "Volume, copy, offer and length figures. Clock times from this period are not used."],
  ["Archive, benchmark", "Jan 2025 - Apr 2026", "The benchmark window. Timing figures (hour of day, quiet hours) start here."],
  ["Live", "from mid-Oct 2026", "Refreshed daily. Every live figure carries a coverage label."],
];

const COMPONENTS = [
  ["Completeness", "share of hours in the window with data", "at least 95%", "at least 85%"],
  ["Volume", "pushes per week in the market, after cleaning", "internal", "internal"],
  ["Breadth", "how many apps sent in the window", "internal", "internal"],
  ["Concentration", "share of the market sent by its biggest sender", "at most 25%", "at most 40%"],
  ["Message rate", "share of pushes that carry a real message", "at least 95%", "at least 85%"],
  ["Language identified", "share of pushes whose language is identified", "at least 90%", "at least 75%"],
  ["English share", "share in the buyer's target language (skew flag)", "at least 70%", "at least 40%"],
];

export default function Methodology() {
  return (
    <ToolShell
      title="Methodology: how NotiFlow data is built"
      description="What NotiFlow measures, how the data is cleaned and labelled, how coverage is scored, how personal details are handled, and how often it all updates."
      path="/methodology"
      skipLabel="Skip to the methodology"
      wide
    >
      <header className="pt-2">
        <span className="inline-block text-[13px] font-bold uppercase tracking-wider text-pink-700 bg-pink-100 rounded-full px-3 py-1">
          Methodology
        </span>
        <h1 className="font-extrabold text-[2rem] leading-tight sm:text-5xl sm:leading-tight tracking-tight text-slate-950 mt-3 mb-3">
          How NotiFlow data is built
        </h1>
        <p className="text-lg text-slate-700">
          NotiFlow tracks the push notifications apps send to their opted-in users. This page sets out what we measure, how
          the data is cleaned, how far to trust each figure, and how personal details are handled.
        </p>
        <p className="text-sm text-slate-500 mt-2">{VERSION}. Changes to these rules are dated here.</p>
      </header>

      <Card>
        <h2 className={h2}>What we measure</h2>
        <p className="text-slate-700 mb-4">
          Marketing and editorial push notifications from mobile apps, plus web push from a defined list of websites, from
          October 2020 to today.
        </p>
        <List
          items={[
            ["Who and when:", "brand or app, store category, market, date, hour and weekday (Europe/Dublin time)."],
            ["Copy:", "title and body, length, emoji, questions, personalisation markers, seasonal moments."],
            ["Offers:", "offer type, % or amount off, \"up to\", minimum spend, whether a code is used (never the code itself)."],
            ["Patterns:", "template reuse, campaign sequences (beta), repeat-send labels."],
            ["Language:", "a language tag on every push, with an English translation alongside any non-English text."],
          ]}
        />
        <Caveat>
          What it is not: sends, not engagement. There are no tap, open or conversion figures, no audience sizes and no
          recipient profiles. Brands segment and personalise, so volumes are directional, not a brand's total output.
        </Caveat>
      </Card>

      <Card>
        <h2 className={h2}>Three labelled periods</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-slate-500">
                <th className="py-2 pr-4 font-semibold">Period</th>
                <th className="py-2 pr-4 font-semibold">Dates</th>
                <th className="py-2 font-semibold">Use</th>
              </tr>
            </thead>
            <tbody className="text-slate-700">
              {PERIODS.map(([p, d, u]) => (
                <tr key={p} className="border-t border-slate-200">
                  <td className="py-2 pr-4 font-semibold text-slate-900">{p}</td>
                  <td className="py-2 pr-4 whitespace-nowrap">{d}</td>
                  <td className="py-2">{u}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Caveat>
          Known gaps (no usable data from late April to mid-October 2026, apart from a short window in summer) are shown as
          labelled breaks, never as zeros. Rates count days with data only, and year-on-year comparisons use windows that
          exist in both years.
        </Caveat>
      </Card>

      <Card>
        <h2 className={h2}>Cleaning</h2>
        <List
          items={[
            ["Loops excluded.", "Apps that re-post the same item in rapid bursts are flagged weekly and left out of every figure."],
            ["Blanks dropped.", "Records with no text, or only the app's name, are dropped. Short label-only pushes count as \"no message\"."],
            ["Notices excluded.", "Password resets, order status, delivery updates and system notices are not marketing."],
            ["Duplicates removed.", "The same text from the same app within 60 minutes counts once."],
            ["Repeats labelled.", "Re-sends are kept and labelled (duplicate delivery, within the hour, later) for repeat-send analysis."],
          ]}
        />
      </Card>

      <Card>
        <h2 className={h2}>Coverage scoring</h2>
        <p className="text-slate-700 mb-4">
          Every live figure carries a label:{" "}
          <span className={`inline-block rounded-full px-2 py-0.5 text-sm font-semibold ${pill.good}`}>good</span>{" "}
          <span className={`inline-block rounded-full px-2 py-0.5 text-sm font-semibold ${pill.partial}`}>partial</span>{" "}
          <span className={`inline-block rounded-full px-2 py-0.5 text-sm font-semibold ${pill.thin}`}>thin</span>
          , plus <strong className="text-slate-900">skewed</strong> when one sender, one language or publishers from outside
          Ireland & UK weigh too heavily. Each market and week is graded on these components, and the label is the worst
          grade among the first six.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-slate-500">
                <th className="py-2 pr-4 font-semibold">Component</th>
                <th className="py-2 pr-4 font-semibold">What it measures</th>
                <th className="py-2 pr-4 font-semibold">Good</th>
                <th className="py-2 font-semibold">Partial</th>
              </tr>
            </thead>
            <tbody className="text-slate-700">
              {COMPONENTS.map(([c, w, g, p]) => (
                <tr key={c} className="border-t border-slate-200">
                  <td className="py-2 pr-4 font-semibold text-slate-900">{c}</td>
                  <td className="py-2 pr-4">{w}</td>
                  <td className="py-2 pr-4 whitespace-nowrap">{g}</td>
                  <td className="py-2 whitespace-nowrap">{p}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Caveat>
          Volume and breadth thresholds are internal. Below partial is thin. Language and region shares can cap a label at partial but never make a market thin on their own.
        </Caveat>
      </Card>

      <Card>
        <h2 className={h2}>Statistics</h2>
        <List
          items={[
            ["Each app counts once.", "We take each app's own value, then the median across apps, with the 25th-75th percentile range."],
            ["Small cells suppressed.", "A cell with too few apps to report is withheld, not estimated."],
            ["Dominance rule.", "A pooled figure is withheld when one app supplies more than half of its values."],
            ["No totals.", "Volumes are per-app rates, indices (a normal day = 100) or shares."],
            ["Uncertainty.", "Comparisons resample apps (cluster bootstrap, 95% intervals); differences whose interval includes zero are labelled not significant."],
          ]}
        />
      </Card>

      <Card>
        <h2 className={h2}>Personal details</h2>
        <List
          items={[
            PII_STORAGE_LIVE
              ? ["Masked in every output.", "Names addressed to the reader, email addresses, telephone numbers, order and tracking numbers, postcodes and one-time codes become typed placeholders such as {NAME} or {EMAIL_ADDR}. Product, place, price and promotion details are kept."]
              : ["Masked in every output.", "Names, email addresses, telephone numbers and order or tracking numbers in push text are masked before any text leaves NotiFlow."],
            ...(PII_STORAGE_LIVE
              ? [["Detected at storage.", "An automated detector flags personal details when a push is stored, so every product uses the masked copy."]]
              : []),
            ["Personalised pushes never shown.", "Pushes built from an individual's own activity (basket, viewed items, wishlist) are never quoted."],
            ["Source text access-restricted.", "The original text is kept in a restricted store so that detection can be re-checked and improved. Customers receive aggregates and masked copy only."],
            ["No re-identification.", "Licences forbid customers from trying to re-identify anyone or from profiling individuals."],
          ]}
        />
      </Card>

      <Card>
        <h2 className={h2}>How often it updates</h2>
        <List
          items={[
            ["Daily:", "live data refresh and automated integrity checks."],
            ["Weekly:", "coverage labels recomputed for every market; loop and duplicate checks."],
            ["On change:", "any change to these rules is dated on this page, and affected figures are re-run."],
            ["Corrections:", `if you find an error, email ${CONTACT_EMAIL}. We check it, correct it and date the correction here.`],
          ]}
        />
        <Caveat>
          Pushes tracked by NotiFlow. Apps segment and personalise sends, so treat volumes as directional. Medians are across
          apps; small cells are suppressed. Questions: {CONTACT_EMAIL}.
        </Caveat>
      </Card>
    </ToolShell>
  );
}
