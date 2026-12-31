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
import GuideLink from "../components/ui/GuideLink";
import { LoadingState } from "../components/ui/States";
import { btn } from "../components/ui/tokens";
import { API_URL, RUN4_WEB, RUN5_WEB } from "../flags.js";
import { CONTACT_EMAIL } from "../constants.js";
import { archiveLines, checkBrand, fetchArchive, slugQuery } from "../utils/coverage.js";
import { planMailto } from "../utils/pricingPlans.js";
import { buyOr } from "../utils/checkout.js";
import { marketName, sameMarket } from "../utils/marketList.js";
import { TRACKED_FITNESS, possessive, slugName } from "../utils/marketView.js";
import { fetchSimilar } from "../utils/cohort.js";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ym = (s) => {
  const [y, m] = String(s || "").split("-").map(Number);
  return y && m ? `${MONTHS[m - 1]} ${y}` : "";
};

const possessiveName = (n) => (/s$/i.test(String(n)) ? `${n}'` : `${n}'s`);

// Run 5 item 19: the archive answer is kept in the browser for 12 hours, so a return visit draws at once.
const KEEP_MS = 12 * 60 * 60 * 1000;
const keptKey = (slug) => `nf-archive:${slug}`;
export function readKeptArchive(slug, now = Date.now(), store = globalThis.localStorage) {
  try {
    const v = JSON.parse(store?.getItem(keptKey(slug)) || "null");
    return v && v.view && now - v.at < KEEP_MS ? v.view : null;
  } catch {
    return null;
  }
}
function keepArchive(slug, view) {
  try {
    if (view) globalThis.localStorage?.setItem(keptKey(slug), JSON.stringify({ at: Date.now(), view }));
  } catch {
    // storage full or blocked
  }
}

// Run 5 item 17: where "similar brands we track now" leads. The cohort's tracked members when it has any; a fitness
// archive brand with an empty cohort gets the tracked fitness apps; otherwise the market view. Never an empty list.
export function similarTargets(members, marketKey) {
  const live = (members || [])
    .map((m) => (m && m.name && (m.slug || m.key) ? { name: m.name, slug: m.slug || m.key } : null))
    .filter(Boolean)
    .slice(0, 5);
  if (live.length) return { kind: "members", brands: live };
  if (sameMarket(marketKey, "lifestyle")) return { kind: "members", brands: TRACKED_FITNESS };
  return { kind: "market" };
}

export function reportHref(name) {
  return buyOr("report", planMailto("report", CONTACT_EMAIL, name ? `: ${name} (archive)` : ""));
}

export default function ArchiveView() {
  const { slug = "" } = useParams();
  const [state, setState] = useState({ loading: true });
  const [similar, setSimilar] = useState(null);
  useEffect(() => {
    let live = true;
    if (!RUN5_WEB) {
      setState({ loading: true });
      Promise.all([fetchArchive(API_URL, slug), checkBrand(API_URL, slugQuery(slug)).catch(() => null)]).then(([view, answer]) => {
        if (live) setState({ view, answer });
      });
      return () => {
        live = false;
      };
    }
    // Run 5 item 19: no waterfall on the slow coverage check. The archive answer (kept 12 h in the browser) draws
    // the page as soon as it lands; the check is only waited for when there is no archive answer (its month lines).
    const kept = readKeptArchive(slug);
    setState(kept ? { view: kept, answer: null } : { loading: true });
    let view = kept;
    let viewDone = !!kept;
    let answer = null;
    let answerDone = false;
    const settle = () => {
      if (!live) return;
      if (viewDone && (view || answerDone)) setState({ view, answer });
    };
    fetchArchive(API_URL, slug).then((v) => {
      if (v) {
        view = v;
        keepArchive(slug, v);
      }
      viewDone = true;
      settle();
    });
    checkBrand(API_URL, slugQuery(slug))
      .catch(() => null)
      .then((a) => {
        answer = a;
        answerDone = true;
        settle();
      });
    return () => {
      live = false;
    };
  }, [slug]);
  const { view, answer } = state;
  const name = view?.name || view?.brand?.name || answer?.brand?.name || (RUN5_WEB ? slugName(slug) : slugQuery(slug));
  const lines = archiveLines(answer);
  const span = view?.from && view?.to ? `${ym(view.from)} to ${ym(view.to)}` : "";
  const marketOnly = view?.source === "market" || view?.detail === false;
  const marketKey = view?.brand?.market?.key || view?.market || "";
  const marketLabel = marketKey ? marketName(marketKey) : "Its market";
  // Run 5 item 17: the cohort for this brand, asked once the name is known.
  useEffect(() => {
    let live = true;
    setSimilar(null);
    if (!RUN5_WEB || !view?.name) return undefined;
    fetchSimilar(API_URL, view.name)
      .then((b) => live && setSimilar(b?.members || []))
      .catch(() => live && setSimilar([]));
    return () => {
      live = false;
    };
  }, [view?.name]);
  const targets = RUN5_WEB && similar ? similarTargets(similar, marketKey) : null;

  return (
    <AppShell title={`${name}: archive view`} path={`/archive/${slug}`} width="max-w-4xl" className="space-y-6">
      <PageHead
        kicker="Archive view"
        title={name}
        purpose={span ? `${marketOnly ? `${name} in our archive` : `How ${name} pushed`}, ${span}${view?.market ? ` · ${marketName(view.market)}` : ""}.` : "How this brand pushed when we last had it."}
      />
      <GuideLink id="archive-view" />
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
                      These are {RUN5_WEB ? possessive(marketLabel) : `${marketLabel}'s`} archive figures, not {possessiveName(name)} own. Every brand we show at market level in{" "}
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
          {!RUN5_WEB ? (
            <p className="text-base sm:text-sm">
              <Link to={`/coverage?q=${encodeURIComponent(name)}`} className={btn.link}>
                Similar brands we track now&nbsp;→
              </Link>
            </p>
          ) : targets?.kind === "members" ? (
            <section className="space-y-2" data-similar-tracked>
              <h2 className="text-base font-semibold text-slate-900">Similar brands we track now</h2>
              <ul className="flex flex-wrap gap-2">
                {targets.brands.map((b) => (
                  <li key={b.slug}>
                    <Link to={`/watch/${b.slug}`} className="inline-flex min-h-[44px] items-center rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 hover:border-pink-300">
                      {b.name}
                    </Link>
                  </li>
                ))}
              </ul>
              {marketKey ? (
                <Link to={`/explore?market=${encodeURIComponent(marketKey)}`} className={btn.link}>
                  See {marketLabel} now&nbsp;→
                </Link>
              ) : null}
            </section>
          ) : targets?.kind === "market" && marketKey ? (
            <p className="text-base sm:text-sm" data-similar-market>
              We don&apos;t track brands like {name} live yet.{" "}
              <Link to={`/explore?market=${encodeURIComponent(marketKey)}`} className={btn.link}>
                See how {marketLabel} pushes now&nbsp;→
              </Link>
            </p>
          ) : null}
          <p className="text-xs text-slate-600">From the NotiFlow archive, Irish time. Read every figure as directional.</p>
        </>
      )}
    </AppShell>
  );
}
