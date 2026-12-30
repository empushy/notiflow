// /sample/brief (persona re-run 2026-12-29, SAMPLE_PAGES_V2): what the Watchlist weekly brief looks like, from two real
// briefs the brief rules computed for sample rival sets (src/data/sampleBrief.json). Same line types and wording as
// /watch/brief (new offers; coming up); fixed rules, never AI-written. No counts.
import React from "react";
import { Link, useSearchParams } from "react-router-dom";

import AppShell from "../../components/layout/AppShell";
import { NextStep, PageHead } from "../../components/ui/PageHead";
import { btn } from "../../components/ui/tokens";
import DATA from "../../data/sampleBrief.json";
import { FOOTNOTE, QUIET_COMING, QUIET_LINE, briefSections, confidenceText, weekRange } from "../../utils/comingUp";
import { SAMPLE_PATH } from "../../utils/sampleBrand";
import { RUN5_WEB, RUN6_WEB, SAMPLES_RUN3 } from "../../flags.js";
import { WHITE_LABEL_PDF } from "../../utils/pricingPlans.js";
import GuideLink from "../../components/ui/GuideLink";

function Row({ label, line, conf }) {
  return (
    <li className="flex flex-col gap-1 py-3 sm:flex-row sm:items-start sm:gap-4">
      <span className="w-28 shrink-0 text-xs font-semibold uppercase tracking-wide text-pink-800">{label}</span>
      <span className="min-w-0 flex-1 text-base text-slate-800">
        {line}
        {conf ? <span className="mt-1 block text-sm text-slate-600">{conf}</span> : null}
      </span>
    </li>
  );
}

// Run 5 (Aoife): an Irish fashion brief only from real brief lines. Until the brief job has a week of them for these
// brands, the page says so and points to the market view; no lines are made up.
export const IRISH_FASHION_LINE =
  "An Irish fashion brief (Zara, ASOS, Penneys/Primark, Brown Thomas, Arnotts) comes once the weekly brief has a full week of their lines. Zara and ASOS are tracked today; Primark, Brown Thomas and Arnotts are tracked since December 2026, and their full brand pages start 23 Feb 2027.";

// Run 6 (Aoife): brands tracked since December 2026 are named as previews next to a real brief, never given lines.
export function previewsLine(names) {
  const list = (names || []).filter(Boolean);
  if (!list.length) return "";
  const who = list.length === 1 ? list[0] : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
  return `${who} are being added to this brief: tracked since December 2026, their own brand pages are previews until 23 Feb 2027.`;
}

function Section({ title, children }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-slate-950">{title}</h2>
      <ul className="mt-2 divide-y divide-slate-100">{children}</ul>
    </section>
  );
}

export default function SampleBrief() {
  const [params] = useSearchParams();
  // run 6 (Aoife, RUN6_WEB): the Irish fashion set is the brief job's real week for Zara and ASOS (quiet that week)
  const briefs = (DATA.briefs || []).filter((x) => RUN6_WEB || x.key !== "irish-fashion");
  const b = briefs.find((x) => x.key === params.get("set")) || briefs[0];
  if (!b) return null;
  const s = briefSections(b);
  return (
    <AppShell
      title="Sample weekly brief"
      description="What the NotiFlow Watchlist weekly brief looks like: new offers from the brands you watch, and what they did at this point last year."
      path="/sample/brief"
      width="max-w-3xl"
      className="space-y-6"
      index
    >
      <PageHead
        kicker="Sample weekly brief"
        title={`Weekly brief, ${weekRange(b)}`}
        purpose={`${SAMPLES_RUN3 ? "Sample: week of 21 Dec 2026. " : ""}Rivals: ${b.brands.join(", ")}. Every Monday, for the brands you watch.`}
      />
      <GuideLink id="sample-brief" />
      {briefs.length > 1 ? (
        <nav aria-label="Rival set" className="flex flex-wrap gap-2">
          {briefs.map((x) => (
            <Link
              key={x.key}
              to={`/sample/brief?set=${x.key}`}
              aria-current={x.key === b.key ? "page" : undefined}
              className={`inline-flex min-h-[44px] items-center rounded-full border px-4 text-base font-semibold sm:min-h-[40px] sm:text-sm ${
                x.key === b.key ? "border-pink-700 bg-pink-50 text-pink-800" : "border-slate-300 bg-white text-slate-800 hover:border-slate-600"
              }`}
            >
              {x.title}
            </Link>
          ))}
        </nav>
      ) : null}
      {RUN6_WEB && (b.previews || []).length ? (
        <section className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-700 max-sm:text-base" data-irish-previews>
          <p>{previewsLine(b.previews)}</p>
        </section>
      ) : null}
      {RUN5_WEB && !RUN6_WEB ? (
        <section className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-700 max-sm:text-base" data-irish-fashion>
          <p>{IRISH_FASHION_LINE}</p>
          <p className="mt-2">
            <Link to="/explore?market=retail" className={btn.link}>
              Until then, see the Shopping &amp; beauty market view&nbsp;→
            </Link>
          </p>
        </section>
      ) : null}
      <Section title="This week">
        {s.lines.length ? s.lines.map((x, i) => <Row key={`l${i}`} label={x.label} line={x.line} />) : <Row label="This week" line={QUIET_LINE} />}
      </Section>
      <Section title="Coming up">
        {s.coming.length ? (
          s.coming.map((x, i) => <Row key={`c${i}`} label="Coming up" line={x.line} conf={confidenceText(x)} />)
        ) : (
          <Row label="Coming up" line={QUIET_COMING} />
        )}
      </Section>
      <p className="text-xs text-slate-600">{FOOTNOTE} A dated sample: weeks run Monday to Sunday (UTC).</p>
      {SAMPLES_RUN3 ? (
        <p className="text-sm text-slate-700 max-sm:text-base">
          <a href={WHITE_LABEL_PDF} className={btn.link}>
            See a sample white-label brief (PDF)
          </a>
          {" "}Anonymised: rivals shown as Rival A to E. Agency briefs carry your logo and your client's rivals.
        </p>
      ) : null}
      <section className="flex flex-col gap-4 rounded-2xl border border-pink-200 bg-pink-50 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <p className="text-base font-semibold text-slate-900">Get this brief for your own five rivals, every week.</p>
        <Link to="/pricing" className={btn.primary}>
          See Watchlist
        </Link>
      </section>
      <NextStep to={SAMPLE_PATH}>See a sample brand page</NextStep>
    </AppShell>
  );
}
