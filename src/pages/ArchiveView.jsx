// /archive/:slug (persona run 3 item 16, ARCHIVE_VIEW): an archive-only brand (Homescapes to Nov 2023, Strava, ...)
// was a dead end on /coverage. This page shows how it pushed then, from GET /web/coverage/archive?slug= (api
// engineer/run3-1229: weekday shares, a per-day band, a length band, traits, a year index), and offers the EUR 400
// report on its archive. While that route is missing it shows the archive months from /coverage and the offer.
// Shares, bands and indices only; never counts. Public.
import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import AppShell from "../components/layout/AppShell";
import { box } from "../components/explore/parts";
import { ArchiveFigures, ArchiveLight } from "../components/coverage/ArchiveFigures";
import { PageHead } from "../components/ui/PageHead";
import { LoadingState } from "../components/ui/States";
import { btn } from "../components/ui/tokens";
import { API_URL, RUN4_WEB } from "../flags.js";
import { CONTACT_EMAIL } from "../constants.js";
import { archiveLines, checkBrand, fetchArchive, slugQuery } from "../utils/coverage.js";
import { planMailto } from "../utils/pricingPlans.js";
import { marketName } from "../utils/marketList.js";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ym = (s) => {
  const [y, m] = String(s || "").split("-").map(Number);
  return y && m ? `${MONTHS[m - 1]} ${y}` : "";
};

const possessiveName = (n) => (/s$/i.test(String(n)) ? `${n}'` : `${n}'s`);

export function reportHref(name) {
  return planMailto("report", CONTACT_EMAIL, name ? `: ${name} (archive)` : "");
}

export default function ArchiveView() {
  const { slug = "" } = useParams();
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    let live = true;
    setState({ loading: true });
    Promise.all([fetchArchive(API_URL, slug), checkBrand(API_URL, slugQuery(slug)).catch(() => null)]).then(([view, answer]) => {
      if (live) setState({ view, answer });
    });
    return () => {
      live = false;
    };
  }, [slug]);
  const { view, answer } = state;
  const name = view?.name || answer?.brand?.name || slugQuery(slug);
  const lines = archiveLines(answer);
  const span = view?.from && view?.to ? `${ym(view.from)} to ${ym(view.to)}` : "";
  const marketOnly = view?.source === "market" || view?.detail === false;
  const marketKey = view?.brand?.market?.key || view?.market || "";
  const marketLabel = marketKey ? marketName(marketKey) : "Its market";

  return (
    <AppShell title={`${name}: archive view`} path={`/archive/${slug}`} width="max-w-4xl" className="space-y-6">
      <PageHead
        kicker="Archive view"
        title={name}
        purpose={span ? `${marketOnly ? `${name} in our archive` : `How ${name} pushed`}, ${span}${view?.market ? ` · ${marketName(view.market)}` : ""}.` : "How this brand pushed when we last had it."}
      />
      {state.loading ? (
        <LoadingState label="Loading the archive…" />
      ) : (
        <>
          {view ? (
            <section className={`${box} space-y-4`} data-archive-view>
              {marketOnly ? (
                <>
                  {view.line ? <p className="text-sm font-semibold text-pink-800">{view.line}</p> : null}
                  {/* Run 4 item 14: a brand with few archive pushes shows its own bands first */}
                  {RUN4_WEB && view.light ? <ArchiveLight light={view.light} name={name} /> : null}
                  {view.market_figures ? <ArchiveFigures f={view.market_figures} title={`Market view: ${marketLabel} in the archive`} market /> : null}
                  {RUN4_WEB && view.market_figures ? (
                    <p className="text-sm text-slate-600 max-sm:text-base">
                      These are {marketLabel}&apos;s archive figures, not {possessiveName(name)} own. Every brand we show at market level in{" "}
                      {marketLabel} has the same view.
                    </p>
                  ) : null}
                </>
              ) : (
                <ArchiveFigures f={view} />
              )}
            </section>
          ) : lines.length ? (
            <section className={`${box} space-y-1`}>
              <ul className="space-y-1 text-base text-slate-900">
                {lines.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </section>
          ) : null}
          <section className="flex flex-col gap-3 rounded-2xl border border-pink-200 bg-pink-50 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="text-base font-semibold text-slate-900">{RUN4_WEB && marketOnly ? `A report on ${marketLabel} from the archive` : `A report on ${name} from the archive`}</p>
              <p className="text-sm text-slate-700 max-sm:text-base">
                {RUN4_WEB && marketOnly
                  ? `€400 one-off, market-level: ${marketLabel} in the archive over ${span || "these months"} (days, offers and themes), as a PDF.`
                  : "€400 one-off: send times, offers and themes over its archive months, against its market then, as a PDF."}
              </p>
            </div>
            <a href={reportHref(name)} className={btn.secondary}>
              Order the €400 report
            </a>
          </section>
          <p className="text-base sm:text-sm">
            <Link to={`/coverage?q=${encodeURIComponent(name)}`} className={btn.link}>
              Similar brands we track now&nbsp;→
            </Link>
          </p>
          <p className="text-xs text-slate-600">From the NotiFlow archive, Irish time. Read every figure as directional.</p>
        </>
      )}
    </AppShell>
  );
}
