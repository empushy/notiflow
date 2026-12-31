// Brand pages for every tracked brand, and the signed-out brand page preview (persona run 3 item 6, Sinead, Aoife;
// flag BRAND_PREVIEW). From the /coverage source (GET /web/coverage/check): the channels and the month each starts, the
// thin-history line and the market view; for a brand with push figures the daily chart (public /web/brands/breakdown,
// BrandRhythm); for a thin brand its market's chart (MarketFallback); for the sample brands their own email figures
// (GET /web/email/sample-brand). Shares, bands and indices only; never counts.
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { box } from "../explore/parts";
import { MarketFallback } from "../explore/MarketTeaser";
import BrandRhythm from "./BrandRhythm";
import SignUpFree from "../layout/SignUpFree";
import { btn } from "../ui/tokens";
import { API_URL, ARCHIVE_VIEW, EMAIL_LIVE } from "../../flags.js";
import { channelLines, checkBrand, emailAddingLine, emailExpectedText, emailStatus, fetchCoverageBrand, fetchSampleEmail, pageEmailBlock, pushArchive, slugQuery } from "../../utils/coverage.js";
import { ArchiveFigures, ArchiveLight } from "../coverage/ArchiveFigures";
import { coverageHistoryLine, possessive } from "../../utils/marketView.js";
import { marketEntry } from "../../utils/marketList.js";

const pct = (v) => (Number.isFinite(v) ? `${Math.round(v * 100)}%` : "–");
const hh = (h) => (Number.isFinite(h) ? `${String(h).padStart(2, "0")}:00` : "–");

// The coverage row for a brand page slug: undefined while looking, null when not a tracked brand (or the check failed).
export function useCoverageBrand(slug, { skip = false } = {}) {
  const [brand, setBrand] = useState(undefined);
  useEffect(() => {
    if (skip || !slug) {
      setBrand(null);
      return undefined;
    }
    let live = true;
    setBrand(undefined);
    // The brand page payload first (GET /web/coverage/brand); the coverage check while that route is not deployed.
    fetchCoverageBrand(API_URL, slug)
      .then((b) => b || checkBrand(API_URL, slugQuery(slug)).then((a) => (a && a.found && a.brand ? a.brand : null)))
      .then(
        (b) => live && setBrand(b),
        () => live && setBrand(null),
      );
    return () => {
      live = false;
    };
  }, [slug, skip]);
  return brand;
}

// The push market key of a coverage row (a market the push explore lists), else "".
const pushMarket = (b) => {
  const k = b?.market_view?.market || b?.market?.key || "";
  return marketEntry(k) ? marketEntry(k).key : "";
};
const isThin = (b) => !!(b?.history?.thin_history || b?.thin_history);

export function CoverageSummary({ brand }) {
  const lines = channelLines(brand);
  const thin = coverageHistoryLine(brand);
  return (
    <section className={`${box} space-y-2`} data-coverage-summary>
      <ul className="space-y-1 text-base text-slate-900">
        {lines.map((l) => (
          <li key={l} className="flex items-center gap-2">
            <span aria-hidden="true" className="text-green-800">✓</span>
            {l}
          </li>
        ))}
      </ul>
      {thin ? <p className="text-sm text-slate-700">{thin}</p> : null}
      {brand?.market?.label ? <p className="text-sm text-slate-600">Market: {brand.market.label}</p> : null}
    </section>
  );
}

// The brand's own email figures (sample brands only, when the API has enough of its emails); else nothing.
export function EmailSampleBlock({ slug, name, block = null }) {
  const [d, setD] = useState(block);
  useEffect(() => {
    if (block) {
      setD(block);
      return undefined;
    }
    let live = true;
    fetchSampleEmail(API_URL, slug).then((x) => live && setD(x));
    return () => {
      live = false;
    };
  }, [slug, block]);
  if (!d) return null;
  const parts = (d.dayparts || []).filter((p) => p && p.label && Number.isFinite(p.share));
  const traits = (d.traits || []).filter((t) => t && t.label && Number.isFinite(t.share)).slice(0, 3);
  return (
    <section className={`${box} space-y-3`} data-brand-email>
      <h2 className="text-base font-semibold text-slate-900">{name} by email</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div>
          <p className="text-xl font-bold text-slate-950">{hh(d.busiest_hour)}</p>
          <p className="text-sm text-slate-600">{EMAIL_LIVE ? `busiest hour (${d.timezone_label || "local time"})` : "busiest hour (Irish time)"}</p>
        </div>
        <div>
          <p className="text-xl font-bold text-slate-950">{pct(d.offer_share)}</p>
          <p className="text-sm text-slate-600">of emails with an offer</p>
        </div>
        {d.offer_depth ? (
          <div>
            <p className="text-xl font-bold text-slate-950">{d.offer_depth}</p>
            <p className="text-sm text-slate-600">typical offer depth</p>
          </div>
        ) : null}
        {d.cadence ? (
          <div>
            <p className="text-xl font-bold text-slate-950">{d.cadence}</p>
            <p className="text-sm text-slate-600">how often</p>
          </div>
        ) : null}
      </div>
      {parts.length ? <p className="text-sm text-slate-700">{parts.map((p) => `${p.label}: ${pct(p.share)}`).join(" · ")}</p> : null}
      {traits.length ? <p className="text-sm text-slate-700">Subject lines: {traits.map((t) => `${t.label} ${pct(t.share)}`).join(" · ")}</p> : null}
    </section>
  );
}

// The page body for a tracked brand from its coverage row: one chart (its own daily chart, or its market's when its
// Run 5 (EMAIL_LIVE; Kieran "email live in the web app"): the signed-in brand page shows email next to push. The brand's
// own email figures when the API has them; else one status line (being added, with the API's expected date; not
// tracked yet) and its market by email. From the coverage row (GET /web/coverage/brand).
export function BrandEmailCard({ slug, name }) {
  const brand = useCoverageBrand(slug, { skip: !EMAIL_LIVE });
  if (!brand) return null;
  const block = pageEmailBlock(brand);
  const st = emailStatus(brand);
  const mk = brand?.market?.key;
  const market = mk ? (
    <Link to={`/explore/email?sector=${encodeURIComponent(mk)}`} className={btn.link}>
      {brand.market.label || "This market"} by email&nbsp;→
    </Link>
  ) : null;
  if (block || st === "live")
    return (
      <>
        <EmailSampleBlock slug={slug} name={name} block={block} />
        {!block && market ? <p className="text-sm text-slate-700" data-brand-email-market>Email in its market: {market}</p> : null}
      </>
    );
  const line = st === "collecting" ? `Email: being added. ${emailAddingLine(name)} ${emailExpectedText(brand)}`.trim() : `Email: not tracked yet for ${name}.`;
  return (
    <section className={`${box} space-y-2`} data-brand-email-status={st}>
      <p className="text-sm text-slate-800">{line}</p>
      {market ? <p className="text-sm text-slate-700">Meanwhile: {market}</p> : null}
    </section>
  );
}

// history is thin), its own email when ready, and the market view line. `preview`: signed out (then the gate follows).
export function CoverageBrandBody({ brand, slug, preview = false }) {
  const market = pushMarket(brand);
  const thin = isThin(brand);
  const arch = pushArchive(brand);
  return (
    <div className="space-y-6">
      <CoverageSummary brand={brand} />
      {brand?.market_view?.line && !brand?.key && !(thin && market) ? <p className="text-sm font-semibold text-pink-800">{brand.market_view.line}</p> : null}
      {/* a push page: its own window (BrandRhythm adds the market chart itself when the window is thin) */}
      {brand?.key ? (
        <BrandRhythm brand={brand.name} market={brand.market?.label || ""} />
      ) : thin && market ? (
        <MarketFallback market={market} brand={brand.name} since={brand.history?.since || brand.since || ""} />
      ) : null}
      {/* Run 4 item 1: a quiet brand with an archive entry shows how it pushed then, as on /archive/<slug> */}
      {arch ? (
        <section className={`${box} space-y-4`} data-push-archive>
          {arch.line ? <p className="text-sm font-semibold text-pink-800">{arch.line}</p> : null}
          {arch.figures ? <ArchiveFigures f={arch.figures} /> : <ArchiveLight light={arch.light} name={brand.name} />}
          {ARCHIVE_VIEW && slug ? (
            <p className="text-base sm:text-sm">
              <Link to={`/archive/${slug}`} className={btn.link}>
                See how {brand.name} pushed in our archive&nbsp;→
              </Link>
            </p>
          ) : null}
        </section>
      ) : null}
      <EmailSampleBlock slug={slug} name={brand.name} block={pageEmailBlock(brand)} />
      {brand?.page?.email?.source === "market" && brand.page.email.line ? (
        <p className="text-sm font-semibold text-pink-800">{brand.page.email.line}</p>
      ) : null}
      {ARCHIVE_VIEW && brand?.page?.archive && slug && !arch ? (
        <p className="text-base sm:text-sm">
          <Link to={`/archive/${slug}`} className={btn.link}>
            See how {brand.name} pushed in our archive&nbsp;→
          </Link>
        </p>
      ) : null}
      {!(brand?.channels || []).some((c) => c.channel !== "email") && brand?.market?.key ? (
        <p className="text-base sm:text-sm">
          <Link to={`/explore/email?sector=${encodeURIComponent(brand.market.key)}`} className={btn.link}>
            {brand.market.label || "This market"} by email&nbsp;→
          </Link>
        </p>
      ) : null}
      {preview ? <PreviewGate name={brand.name} /> : null}
    </div>
  );
}

export function PreviewGate({ name }) {
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-pink-200 bg-pink-50 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-1">
        <p className="text-base font-semibold text-slate-900">See all of {possessive(name)} page free</p>
        <p className="text-sm text-slate-700 max-sm:text-base">Busy days, send hours and top labels with a free account; changes and offers with Watchlist.</p>
      </div>
      <SignUpFree className={btn.primary} />
    </section>
  );
}
