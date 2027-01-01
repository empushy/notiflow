// /methodology: how NotiFlow data is built (trust pack doc 1 + doc 2 in words). Behind VITE_FEATURE_METHODOLOGY
// (inline check in App.jsx, so a build with the flag off drops this page and its copy from the bundle).
// Rules for this copy: never state how data is captured; no counts of pushes or apps; no provider names; no
// engagement rates; no embargoed research fields. The licence template's attribution clause links here.
//
// PII_STORAGE_LIVE: the storage-time personal-data detector (masked copy, typed placeholders, exposes_pii) is built
// but NOT deployed yet (REPLY-2026-12-04-tv-1). Until it is deployed, the page claims only what is true today:
// personal details are masked in every output. Set VITE_PII_STORAGE_LIVE=1 only after the deploy.
import React from "react";
import { Caveat, ToolShell } from "../components/tools/ToolParts";
import CoverageChip, { ReadinessChip } from "../components/ui/CoverageChip";
import { btn } from "../components/ui/tokens";
import { CONTACT_EMAIL, TRACKER_BUY_URL } from "../constants.js";

import { GUIDE, MARKET_PICKERS, MENTIONS_R4, MENTIONS_V3, PII_STORAGE_LIVE, TONE3 } from "../flags.js";
import { marketName } from "../utils/marketList.js";
import { ACADEMIC_FORM, ACADEMIC_PRICES, DATA_LICENCE, EMAIL_LIVE, RUN4_WEB } from "../flags.js";
import { HISTORY_CSV_PATH, HISTORY_CSV_URL } from "../utils/pricingPlans.js";
import AcademicForm from "../components/AcademicForm";
// 1.2 (persona re-run 2026-12-29, items 5 + 13): the page covers email too, cites, and offers non-commercial research.
const VERSION = "Version 1.2, 29 Dec 2026";
const VERSION_NO = "1.2";
const NONCOMMERCIAL_MAILTO = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("NotiFlow non-commercial research")}`;
const BIBTEX = `@misc{notiflow_methodology,
  author       = {{EmPushy}},
  title        = {NotiFlow: push and email notification intelligence. Methodology, version ${VERSION_NO}},
  year         = {2026},
  howpublished = {\\url{https://notiflow.empushy.com/methodology}},
  note         = {Accessed <date>}
}`;

const h2 = "font-extrabold text-2xl text-slate-950 mb-3";
const li = "flex gap-3";
const dot = "mt-2 h-2 w-2 flex-none rounded-full bg-pink-500";

// MINIMAL.md: the page's message is the market table and the coverage timeline; every detail section is a closed
// <details> the reader opens on demand.
function Section({ title, children, open = false }) {
  return (
    <details className="group border-b border-slate-200 py-4" open={open}>
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 py-2 text-xl font-bold text-slate-950">
        <h2 className="text-xl font-bold">{title}</h2>
        <svg className="h-5 w-5 shrink-0 text-slate-500 transition-transform group-open:rotate-180" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd" />
        </svg>
      </summary>
      <div className="mt-4">{children}</div>
    </details>
  );
}

// Which markets NotiFlow covers, in the product's market names (UX audit 2026-12-18 C3: the old tracker table said
// retail was "Waitlist, not on sale yet" while Pricing sells Watchlist with a Shopping & beauty sample).
// PROPOSED WORDING, Kieran to confirm. Status only: no app counts, no volumes.
// Names from the one market list (utils/marketList.js, audit 2026-12-29 C10).
// Persona re-run 2026-12-29 (item 5): one status per channel, Push and Email, in the app's words (Live / Thin history:
// market view / Coming soon). Games and Lifestyle & health are push-live (API /web/explore/markets); travel, finance
// and sport have email figures (Explore > Email) and no push market yet.
// Run 5 (EMAIL_LIVE, Kieran "email should be live"): no "push coming soon" next to a live email market. Push status
// follows GET /web/explore/markets push.status on 30 Dec 2026: travel, finance, sport and education are "tracked"
// (brands tracked on push, market figures not built yet), food & drink has email only.
const TRACKED_NOTE = "Email market figures are live in Explore > Email. Brands tracked on push have their own pages; market push figures start once enough brands have history.";
const MARKETS_RUN5_TAIL = [
  [marketName("travel"), "tracked", "live", TRACKED_NOTE],
  [marketName("finance"), "tracked", "live", TRACKED_NOTE],
  [marketName("sports"), "tracked", "live", TRACKED_NOTE],
  [marketName("education"), "tracked", "live", TRACKED_NOTE],
  [marketName("food"), "none", "live", "Email market figures are live in Explore > Email. Not tracked on push yet."],
  ["Home", "none", "none", "Tell us if you need it."],
];
const MARKETS_ALL = [
  [marketName("retail"), "live", "live", "On sale now: follow up to five brands. The Watchlist sample on the home page is from this market."],
  [marketName("news"), "live", "live", "An international read: many publishers are outside Ireland and the UK."],
  [marketName("streaming"), "live", "live", MARKET_PICKERS ? "Includes short drama. Each figure carries its coverage label." : "Each figure carries its coverage label."],
  [marketName("books"), "live", "live", "Each figure carries its coverage label."],
  [marketName("games"), "live", "live", "Each figure carries its coverage label."],
  [marketName("lifestyle"), "live", "live", "Includes health and fitness apps. Each figure carries its coverage label."],
  // Run 3 item 5: travel brands push too (GetYourGuide since 2023), so push is Live on their brand pages; the travel market view in Explore is email for now.
  ["Travel", "live", "live", "Travel brands have pages on every channel they use. The travel market view in Explore is email for now."],
  ["Finance", "soon", "live", "Email figures in Explore > Email; push coming soon."],
  ["Sport", "soon", "live", "Email figures in Explore > Email; push coming soon."],
  ["Home", "none", "none", "Tell us if you need it."],
];
const MARKETS = EMAIL_LIVE ? [...MARKETS_ALL.slice(0, 6), ...MARKETS_RUN5_TAIL] : MARKETS_ALL;

// Coverage timeline: months since Oct 2020 (0) to Dec 2026 (74). Gaps are striped and labelled, never drawn as zero.
const T_END = 74;
const SEGMENTS = [
  { from: 0, to: 48, label: "Archive, early", fill: "#F98EB7" },
  { from: 51, to: 67, label: "Archive, benchmark", fill: "#F53F85" },
  { from: 72.5, to: T_END, label: "Live", fill: "#D10B57" },
];
const GAPS = [
  [48, 51],
  [67, 72.5],
];
const YEARS = [2021, 2022, 2023, 2024, 2025, 2026];
const x = (m) => (m / T_END) * 1000;

// Desktop: 1000 x 86 units. Mobile (below 640 px the svg is ~340 px wide): taller bars and 38-unit year labels so
// they render at about 13 px (MINIMAL.md "Mobile": small print never under 13 px).
const TL_DESKTOP = { h: 86, bar: 28, tick: 38, fs: 13, ty: 58 };
const TL_MOBILE = { h: 150, bar: 60, tick: 72, fs: 38, ty: 118 };

function CoverageTimeline() {
  return (
    <figure className="mt-2">
      <TimelineSvg g={TL_DESKTOP} id="tl" className="hidden w-full sm:block" />
      <TimelineSvg g={TL_MOBILE} id="tlm" className="w-full sm:hidden" />
      <figcaption className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-slate-600">
        {SEGMENTS.map((s) => (
          <span key={s.label} className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm" style={{ background: s.fill }} aria-hidden="true" />
            {s.label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-sm border border-slate-300 bg-slate-100" aria-hidden="true" />
          No usable data<span className="max-sm:hidden">&nbsp;(a labelled break, never a zero)</span>
        </span>
      </figcaption>
    </figure>
  );
}

function TimelineSvg({ g, id, className }) {
  return (
      <svg viewBox={`0 0 1000 ${g.h}`} className={className} role="img" aria-labelledby={`${id}-title ${id}-desc`}>
        <title id={`${id}-title`}>What the data covers, Oct 2020 to Dec 2026</title>
        <desc id={`${id}-desc`}>
          Archive, early: Oct 2020 to Oct 2024. No usable data Oct 2024 to Jan 2025. Archive, benchmark: Jan 2025 to Apr
          2026. No usable data Apr to mid-Oct 2026. Live: from mid-Oct 2026.
        </desc>
        <defs>
          <pattern id={`${id}-gap`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="#F1F5F9" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="#CBD5E1" strokeWidth="2" />
          </pattern>
        </defs>
        {GAPS.map(([a, b]) => (
          <rect key={a} x={x(a) + 1} y="8" width={x(b) - x(a) - 2} height={g.bar} fill={`url(#${id}-gap)`} />
        ))}
        {SEGMENTS.map((s) => (
          <rect key={s.label} x={x(s.from) + 1} y="8" width={Math.max(4, x(s.to) - x(s.from) - 2)} height={g.bar} rx="3" fill={s.fill} />
        ))}
        {YEARS.map((y) => {
          const m = (y - 2020) * 12 - 9; // months from Oct 2020 to Jan of year y
          return (
            <g key={y}>
              <line x1={x(m)} x2={x(m)} y1={g.tick} y2={g.tick + 6} stroke="#94A3B8" />
              <text x={x(m)} y={g.ty} textAnchor="middle" fontSize={g.fs} fill="#475569">
                {y}
              </text>
            </g>
          );
        })}
      </svg>
  );
}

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
        <span className="inline-block text-[13px] font-bold uppercase tracking-wider text-pink-800 bg-pink-100 rounded-full px-3 py-1">
          Methodology
        </span>
        <h1 className="font-extrabold text-[2rem] leading-[1.15] sm:text-5xl sm:leading-tight tracking-tight text-slate-950 mt-3 mb-3">
          How NotiFlow data is built
        </h1>
        <p className="text-[17px] leading-normal text-slate-700 sm:text-lg">
          NotiFlow follows what brands send on three channels: mobile push, web push and email. Push history goes back to
          2020; email history starts in late 2026 and grows every week. Below: which markets we cover on each channel, and
          how far to trust each figure.
        </p>
        <p className="text-[13px] text-slate-500 mt-2 sm:text-sm">{VERSION}. Changes to these rules are dated here.</p>
        {GUIDE ? (
          <p className="text-[15px] text-slate-700 mt-2">
            How to use each feature:{" "}
            <a href="/guide" className={btn.link}>
              the guide
            </a>
            .
          </p>
        ) : null}
      </header>

      <section aria-labelledby="markets-h" id="markets">
        <h2 id="markets-h" className={h2}>Markets</h2>
        <div className="overflow-x-auto">
          <table className="nf-stack w-full text-left text-sm max-sm:text-base">
            <thead>
              <tr className="text-slate-500">
                <th className="py-2 pr-4 font-semibold">Market</th>
                <th className="py-2 pr-4 font-semibold">Push</th>
                <th className="py-2 pr-4 font-semibold">Email</th>
                <th className="py-2 font-semibold">Notes</th>
              </tr>
            </thead>
            <tbody className="text-slate-700">
              {MARKETS.map(([m, push, email, n]) => (
                <tr key={m} className="border-t border-slate-200">
                  <td className="py-2 pr-4 font-semibold text-slate-900 whitespace-nowrap">{m}</td>
                  <td className="py-2 pr-4" data-label="Push">
                    <ReadinessChip status={push} />
                  </td>
                  <td className="py-2 pr-4" data-label="Email">
                    <ReadinessChip status={email} />
                  </td>
                  <td className="py-2">{n}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="timeline-h">
        <h2 id="timeline-h" className={h2}>What the data covers</h2>
        <CoverageTimeline />
      </section>

      <div>

      <Section title="What we measure">
        <p className="text-slate-700 mb-4">
          Marketing and editorial push notifications from mobile apps, plus web push from a defined list of websites, from
          October 2020 to today.
        </p>
        <List
          items={[
            ["Who and when:", "brand or app, store category, market, date, hour and weekday (Irish time)."],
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
      </Section>

      {/* audit 2026-12-29 (C8): email had no methodology. What it covers in plain words; no capture method. */}
      <Section title="Email" open>
        <p className="text-slate-700 mb-4">
          Brand marketing emails and newsletters in European markets, read for when they arrive, how deep the offer goes
          and what the subject line does. Same coverage labels as push. Email history is shorter than push, so long
          look-backs use push only. Explore &gt; Email shows what a typical brand in each market sends.
        </p>
        <List
          items={[
            ["When:", "the weekday and time of day emails land, in each market's local time, and how often a brand sends."],
            ["Subject lines:", "length, emoji, questions and other features of the subject line and preheader."],
            ["Offers:", "how often an email states a % off, how deep it goes and whether it is framed as \"up to\"."],
            ["The first week:", "how soon the first email arrives after sign-up and whether the brand asks you to confirm."],
            ["Email tools:", "the email, CRM and cookie consent tools seen on brands' websites (read as at least)."],
          ]}
        />
        <Caveat>
          Each brand counts once, and figures are shares and bands. There are no open or click figures and no email text is
          shown. Brands segment their lists, so treat every figure as directional.
        </Caveat>
      </Section>

      <Section title="Three labelled periods">
        <div className="overflow-x-auto">
          <table className="nf-stack w-full text-left text-sm max-sm:text-base">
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
        {/* Run 4 item 17 (RUN4_WEB): the long-history weekly index as a download, eras and gaps labelled */}
        {RUN4_WEB ? (
          <p className="text-base text-slate-700" data-history-csv>
            Each market's weekly index across all three periods:{" "}
            <a href={HISTORY_CSV_PATH} download className={btn.link}>
              market history since 2020 (CSV)
            </a>
            , with breaks and missing weeks labelled (also{" "}
            <a href={HISTORY_CSV_URL} download className={btn.link}>
              live from the API
            </a>
            ). Indices only: compare within a period, not levels across periods.
          </p>
        ) : null}
      </Section>

      <Section title="Cleaning">
        <List
          items={[
            ["Loops excluded.", "Apps that re-post the same item in rapid bursts are flagged weekly and left out of every figure."],
            ["Blanks dropped.", "Records with no text, or only the app's name, are dropped. Short label-only pushes count as \"no message\"."],
            ["Notices excluded.", "Password resets, order status, delivery updates and system notices are not marketing."],
            ["Duplicates removed.", "The same text from the same app within 60 minutes counts once."],
            ["Repeats labelled.", "Re-sends are kept and labelled (duplicate delivery, within the hour, later) for repeat-send analysis."],
          ]}
        />
      </Section>

      <Section title="Coverage scoring">
        <p className="text-slate-700 mb-4">
          Every live figure carries a label:{" "}
          <CoverageChip label="good" /> <CoverageChip label="partial" /> <CoverageChip label="thin" />
          , plus <strong className="text-slate-900">skewed</strong> when one sender, one language or publishers from outside
          Ireland & UK weigh too heavily. Each market and week is graded on these components, and the label is the worst
          grade among the first six.
        </p>
        <div className="overflow-x-auto">
          <table className="nf-stack w-full text-left text-sm max-sm:text-base">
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
                  <td className="py-2 pr-4 whitespace-nowrap" data-label="Good">{g}</td>
                  <td className="py-2 whitespace-nowrap" data-label="Partial">{p}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Caveat>
          Volume and breadth thresholds are internal. Below partial is thin. Language and region shares can cap a label at partial but never make a market thin on their own.
        </Caveat>
      </Section>

      {MENTIONS_V3 ? (
        <div id="model-labels">
          <Section title="Labels read by models (Inferred)">
            <List
              items={[
                ["Marked Inferred.", "A label with the Inferred chip is a trained model's reading of the message text, not something the brand states."],
                MENTIONS_R4
                  ? ["Mention types.", "The types on Explore > Mentions and Trends come from the mentions type model, a small classifier on the message text with no brand name as an input. Each type uses the version that passed its check: Holiday and Clothing & apparel use mn-type-5; Countries, Cities, Regions, Apps & platforms, Media outlets and Consumer brands use mn-type-6. The Inferred chip names the version."]
                  : ["Mention types.", "Holiday and Clothing & apparel on Explore > Mentions and Trends come from the mentions type model, version mn-type-5: a small classifier on the message text, with no brand name as an input."],
                ["Checked before it shows.", "Each type was scored once on hand-labelled messages from brands held out of training. A type is shown only when at least 85% of the names it labels are right on those brands; every other type stays hidden."],
                ...(MENTIONS_R4 ? [["Read with care.", "Consumer brands passed that check by a small margin, so its page says so. A consumer brand here is a brand named inside other brands' notifications, not the brand's own page."]] : []),
                ["Seasonal trigger.", "Seasonal on industry pages is read by a small trained classifier on the push text. It is right about 8 in 10 times it calls a push seasonal, and it misses some seasonal pushes."],
                ...(TONE3 ? [
                  ["Tone of a push.", "A brand's recent notifications can carry one tone: Urgent, Teaser (it teases something to make you curious) or Informative. A small trained classifier reads it from the push text, the kind of app and the time sent, with no brand name as an input. It was checked once on messages from brands held out of training. Most pushes get no tone; other tones did not pass the check and are not shown."],
                  ["How often it is right.", "Teaser is right about 9 in 10 times it names a push, and so is Informative. Teaser is named rarely, so many teasing pushes carry no tone."],
                  ["Urgent, read with care.", "Urgent is right about 9 in 10 times. Many of its calls are news alerts that open with \u201cBreaking News\u201d; on pushes without that opening it is right a little under 9 in 10 times."],
                ] : []),
              ]}
            />
          </Section>
        </div>
      ) : null}

      <Section title="Statistics">
        <List
          items={[
            ["Each app counts once.", "We take each app's own value, then the median across apps, with the 25th-75th percentile range."],
            ["Small cells suppressed.", "A cell with too few apps to report is withheld, not estimated."],
            ["Dominance rule.", "A pooled figure is withheld when one app supplies more than half of its values."],
            ["No totals.", "Volumes are per-app rates, changes against a usual week or day, or shares."],
            ["Uncertainty.", "Comparisons resample apps (cluster bootstrap, 95% intervals); differences whose interval includes zero are labelled not significant."],
          ]}
        />
      </Section>

      <Section title="Personal details">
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
      </Section>

      <Section title="How often it updates">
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
      </Section>
      </div>

      {/* Persona re-run 2026-12-29 (item 13, growth 1.4): citation wording and a non-commercial research line. No price. */}
      <section aria-labelledby="cite-h" id="cite" className="pt-4">
        <h2 id="cite-h" className={h2}>How to cite</h2>
        <p className="text-slate-700">
          If you use NotiFlow figures in a paper, report or thesis, please cite the methodology version at the top of this
          page:
        </p>
        <p className="mt-3 text-slate-800">
          EmPushy (2026). <em>NotiFlow: push and email notification intelligence. Methodology, version {VERSION_NO}.</em>{" "}
          https://notiflow.empushy.com/methodology (accessed &lt;date&gt;).
        </p>
        <pre className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-4 text-[13px] text-slate-800">
          <code>{BIBTEX}</code>
        </pre>
        {/* Run 3 (Dr Byrne, ACADEMIC_FORM): a request form instead of a bare mailto. With ACADEMIC_PRICES on the form lives on /academic and this section links there. */}
        {ACADEMIC_FORM && !ACADEMIC_PRICES ? (
          <details className="mt-3" id="academic">
            <summary className="min-h-[44px] cursor-pointer py-3 text-slate-700">
              Non-commercial research or teaching? <span className={btn.link}>Ask us</span>: tell us the project and what you need.
            </summary>
            <AcademicForm />
          </details>
        ) : null}
        <p className="mt-3 text-slate-700">
          {ACADEMIC_FORM && !ACADEMIC_PRICES ? null : (
            <>
              Non-commercial research or teaching?{" "}
              <a href={ACADEMIC_PRICES ? "/academic" : NONCOMMERCIAL_MAILTO} className={btn.link}>
                {ACADEMIC_PRICES ? "See academic plans" : "Ask us"}
              </a>
              {ACADEMIC_PRICES ? ": free for a thesis, research and teaching plans, data cuts for a paper." : ": tell us the project and what you need."}
            </>
          )}
          {DATA_LICENCE ? (
            <>
              {" "}
              Use of NotiFlow figures is covered by our{" "}
              <a href="/terms/use" className={btn.link}>
                terms of use
              </a>{" "}
              and{" "}
              <a href="/terms/data" className={btn.link}>
                data licence
              </a>
              .
            </>
          ) : null}
        </p>
      </section>

      <section aria-labelledby="cta-h" className="pt-4">
        <h2 id="cta-h" className={h2}>See it applied</h2>
        <p className="text-slate-700">Every Watchlist figure carries one of these labels.</p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <a href={TRACKER_BUY_URL} className={`${btn.primary} w-full sm:w-auto`}>
            Start your watchlist
          </a>
          <a href="/check" className={btn.cta}>
            Check a push for free&nbsp;→
          </a>
        </div>
      </section>
    </ToolShell>
  );
}
