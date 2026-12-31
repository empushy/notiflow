// /coverage: "Do you track my rivals?" (REQUEST-2026-12-20 item 3). Behind VITE_FEATURE_COVERAGE_CHECK (default off).
// Type a brand or its website: yes or no, which channels, and since when. Never a total, a count or a list of
// everything (the hints are at most 8 names). Not tracked: "Ask us to add it" stores brand, market and an optional
// email with a consent tick; nothing e-mails anyone.
import React, { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import AppShell from "../components/layout/AppShell";
import { PageHead } from "../components/ui/PageHead";
import { btn } from "../components/ui/tokens";
import { API_URL, ARCHIVE_VIEW, BRAND_PREVIEW, BULK_COVERAGE, COHORT, EMAIL_LIVE, MARKET_FALLBACK, RUN5_WEB } from "../flags.js";
import { CONTACT_EMAIL } from "../constants.js";
import { planMailto } from "../utils/pricingPlans.js";
import { buyOr } from "../utils/checkout.js";
import { useAuth0 } from "@auth0/auth0-react";
import AskToAdd from "../components/coverage/AskToAdd";
import SimilarBrands from "../components/cohort/SimilarBrands";
import { cohortHref } from "../utils/cohort.js";
import { FreeAccountTag } from "../components/explore/SignUpGate";
import { EMAIL_NONE_LINE, archiveHref, emailExpectedText, archiveLines, archiveNote, channelLines, checkBrand, emailAddingLine, emailBeingAdded, emailStatus, fullPageLine, headline, suggestBrands } from "../utils/coverage.js";
import { canonicalName, dedupeBrands, isAlias } from "../utils/brandAliases.js";
import { coverageHistoryLine, possessive } from "../utils/marketView.js";

const input =
  "w-full text-base px-3.5 py-2.5 border border-slate-400 rounded-xl bg-white text-slate-900 placeholder:text-slate-500 focus:border-slate-900 focus:ring-0";
const label = "block font-semibold text-sm text-slate-900 mb-1";

export default function Coverage() {
  const { isAuthenticated, isLoading } = useAuth0();
  const signedOut = !isAuthenticated && !isLoading;
  const [q, setQ] = useState("");
  const [hints, setHints] = useState([]);
  const [focused, setFocused] = useState(false);
  const [state, setState] = useState({ status: "idle" }); // idle | loading | done | error
  const inputRef = useRef(null);
  const [params, setParams] = useSearchParams();

  // Hints: at most 8 names; with an empty box, the 8 biggest brands we track.
  useEffect(() => {
    if (!focused) return undefined;
    let live = true;
    const t = setTimeout(() => {
      suggestBrands(API_URL, q.trim()).then((h) => live && setHints(dedupeBrands(h)), () => live && setHints([]));
    }, 200);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q, focused]);

  const run = async (text) => {
    const v = (text ?? q).trim();
    if (!v) return inputRef.current?.focus();
    setQ(v);
    setFocused(false);
    setParams({ q: v }, { replace: true });
    setState({ status: "loading" });
    try {
      // Aliases (Penneys -> Primark) and duplicate spellings (Irish Times) are checked under the name we track.
      const answer = await checkBrand(API_URL, canonicalName(v) || v);
      setState({ status: "done", answer, alias: isAlias(v) ? v : "" });
    } catch (err) {
      setState({ status: "error", msg: err.status === 429 ? "Too many look-ups from here. Please try again later." : "Couldn't check right now. Please try again." });
    }
  };

  // A shared link (/coverage?q=zara.com) runs the check once on arrival.
  useEffect(() => {
    const first = (params.get("q") || "").slice(0, 80);
    if (first.trim()) run(first);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const a = state.answer;
  return (
    <AppShell
      title="Do you track my rivals?"
      description="Type a brand or its website: see whether NotiFlow tracks it, on which channels (mobile push, web push, email) and since when."
      path="/coverage"
      width="max-w-3xl"
      className="space-y-6"
      index
    >
      <PageHead kicker="Coverage" title="Do you track my rivals?" purpose="Type a brand or its website. We say which channels we have and since when." />
      {BULK_COVERAGE && (
        <p className="text-sm text-slate-700 max-sm:text-base">
          <Link to="/coverage/bulk" className={btn.link}>Checking many brands? Check up to 25 at once&nbsp;→</Link>
        </p>
      )}

      <form
        noValidate
        role="search"
        className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          run();
        }}
      >
        <label htmlFor="cov-q" className={label}>Brand or website</label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            id="cov-q"
            ref={inputRef}
            className={input}
            maxLength={80}
            autoComplete="off"
            placeholder="e.g. zara.com or Zara"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onFocus={() => setFocused(true)}
            aria-describedby="cov-hints"
          />
          <button type="submit" className={btn.primary} disabled={state.status === "loading"}>
            {state.status === "loading" ? "Checking…" : "Check"}
          </button>
        </div>
        <div id="cov-hints" className="mt-3 min-h-[2.75rem]">
          {focused && hints.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label={q.trim() ? "Matching brands" : "Popular brands"}>
              {hints.map((h) => (
                <li key={h.slug}>
                  <button
                    type="button"
                    onClick={() => run(h.name)}
                    className="inline-flex min-h-[40px] items-center rounded-full border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 hover:border-slate-900"
                  >
                    {h.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </form>

      <div aria-live="polite" className="space-y-4">
        {state.status === "error" && <p role="alert" className="text-base text-red-800">{state.msg}</p>}
        {state.status === "done" && a?.found && (
          <section className="rounded-2xl border border-green-200 bg-green-50 p-5 sm:p-6 space-y-3">
            <h2 className="text-xl font-semibold text-slate-900">{headline(a)}</h2>
            {state.alias && <p className="text-base text-slate-700">{state.alias} is {a.brand.name}.</p>}
            <ul className="space-y-1 text-base text-slate-900">
              {channelLines(a.brand).map((line) => (
                <li key={line} className="flex items-center gap-2">
                  <span aria-hidden="true" className="text-green-800">✓</span>
                  {line}
                </li>
              ))}
              {emailBeingAdded(a.brand) && (
                <li className="flex items-center gap-2" data-email-adding>
                  <span aria-hidden="true" className="text-slate-500">…</span>
                  <span>
                    <span className="font-semibold">Email: being added.</span> {emailAddingLine(a.brand.name)}
                    {EMAIL_LIVE && emailExpectedText(a.brand) ? ` ${emailExpectedText(a.brand)}` : ""}
                  </span>
                </li>
              )}
              {/* run 5 item 8: a tracked brand without email says so, the same words on every brand */}
              {EMAIL_LIVE && emailStatus(a.brand) === "none" && (
                <li className="flex items-center gap-2 text-slate-700" data-email-none>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span>{EMAIL_NONE_LINE}</span>
                </li>
              )}
            </ul>
            {RUN5_WEB && fullPageLine(a.brand) && <p className="text-base font-semibold text-slate-900" data-full-page>{fullPageLine(a.brand)}</p>}
            {/* every-persona A (MARKET_FALLBACK): thin history says so before purchase, and what fills the gap */}
            {MARKET_FALLBACK && coverageHistoryLine(a.brand) && (
              <p className="text-base text-slate-800" data-history-line>{coverageHistoryLine(a.brand)}</p>
            )}
            {MARKET_FALLBACK && a.brand.market_view?.line && <p className="text-sm text-slate-700">{a.brand.market_view.line}</p>}
            {archiveNote(a) && <p className="text-sm text-slate-600">{archiveNote(a)}</p>}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              <Link to="/pricing" className={btn.cta}>Watch {a.brand.name} with Watchlist&nbsp;→</Link>
              {/* The brand page needs a free account: signed out, the link says so (audit 2026-12-29, B). */}
              {/* key null (API contract 2026-12-29): no push page yet (email-only or thin), so no brand-page link */}
              {/* run 3 item 6 (BRAND_PREVIEW): every tracked brand has a page (email-only and thin brands too), open signed out as a preview */}
              {a.brand.slug && (BRAND_PREVIEW || a.brand.key !== null) && (
                <Link
                  to={`/watch/${a.brand.slug}`}
                  aria-label={signedOut && !BRAND_PREVIEW ? `Open ${possessive(a.brand.name)} page, free account needed` : undefined}
                  className="inline-flex min-h-[44px] flex-wrap items-center gap-2 font-semibold text-pink-700 underline-offset-4 hover:underline"
                >
                  Open {possessive(a.brand.name)} page
                  {signedOut && !BRAND_PREVIEW && <FreeAccountTag />}
                </Link>
              )}
              {/* run 4 item 4: a tracked brand links its similar-brands cohort too */}
              {COHORT && (
                <Link to={cohortHref(a.brand.name)} className="inline-flex min-h-[44px] items-center font-semibold text-pink-700 underline-offset-4 hover:underline">
                  See similar brands
                </Link>
              )}
            </div>
          </section>
        )}
        {state.status === "done" && a && !a.found && (
          <>
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-3">
              <h2 className="text-xl font-semibold text-slate-900">{headline(a)}</h2>
              {archiveLines(a).length > 0 && (
                <ul className="space-y-1 text-base text-slate-900">
                  {archiveLines(a).map((line) => <li key={line}>{line}</li>)}
                </ul>
              )}
              {/* run 3 item 16 (ARCHIVE_VIEW): an archive-only brand is no dead end: how it pushed then, and the report on it */}
              {ARCHIVE_VIEW && archiveHref(a) && (
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2" data-archive-links>
                  <Link to={archiveHref(a)} className={btn.cta}>See how {a.brand?.name || a.query} pushed then&nbsp;→</Link>
                  <a href={buyOr("report", planMailto("report", CONTACT_EMAIL, `: ${a.brand?.name || a.query} (archive)`))} className={btn.cta}>Order the €400 report on its archive&nbsp;→</a>
                </div>
              )}
              {/* Similar brands we track (API `similar`, never implying this brand is tracked). The similar-brands
                  cohort view (every-persona B, branch engineer/cohort-1229) plugs in here. */}
              {/* With the cohort card on, the names show once, in the card below (run 3 item 3: listed twice). */}
              {!COHORT && a.similar?.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-base text-slate-800" data-similar>
                  <span>Similar brands we track:</span>
                  {a.similar.slice(0, 8).map((h) => (
                    <button key={h.slug || h.name} type="button" onClick={() => run(h.name)} className={`${btn.link} min-h-[40px]`}>
                      {h.name}
                    </button>
                  ))}
                </div>
              )}
              {a.did_you_mean?.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-base text-slate-800">
                  <span>Did you mean</span>
                  {a.did_you_mean.map((h) => (
                    <button key={h.slug} type="button" onClick={() => run(h.name)} className={`${btn.link} min-h-[40px]`}>
                      {h.name}
                    </button>
                  ))}
                </div>
              )}
            </section>
            {/* A rival we don't track: similar brands we do track and their cohort charts (REQUEST-2026-12-29 B). */}
            {COHORT && <SimilarBrands query={a.query} showHeadline={false} />}
            <AskToAdd initial={a.query} />
          </>
        )}
      </div>
    </AppShell>
  );
}
