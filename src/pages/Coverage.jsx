// /coverage: "Do you track my rivals?" (REQUEST-2026-12-20 item 3). Behind VITE_FEATURE_COVERAGE_CHECK (default off).
// Type a brand or its website: yes or no, which channels, and since when. Never a total, a count or a list of
// everything (the hints are at most 8 names). Not tracked: "Ask us to add it" stores brand, market and an optional
// email with a consent tick; nothing e-mails anyone.
import React, { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import AppShell from "../components/layout/AppShell";
import { PageHead } from "../components/ui/PageHead";
import { btn } from "../components/ui/tokens";
import { API_URL } from "../flags.js";
import { CONSENT_TEXT, MARKETS, archiveLines, archiveNote, askToAdd, channelLines, checkBrand, headline, requestErrorText, suggestBrands } from "../utils/coverage.js";

const input =
  "w-full text-base px-3.5 py-2.5 border border-slate-400 rounded-xl bg-white text-slate-900 placeholder:text-slate-500 focus:border-slate-900 focus:ring-0";
const label = "block font-semibold text-sm text-slate-900 mb-1";

function AskToAdd({ initial }) {
  const [brand, setBrand] = useState(initial || "");
  const [market, setMarket] = useState("");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [hp, setHp] = useState("");
  const [state, setState] = useState({ status: "idle", msg: "" });
  useEffect(() => setBrand(initial || ""), [initial]);
  const submit = async (e) => {
    e.preventDefault();
    if (!brand.trim()) return setState({ status: "error", msg: "Please enter a brand name." });
    if (!market) return setState({ status: "error", msg: "Please pick a market." });
    if (email.trim() && !consent) return setState({ status: "error", msg: "Tick the box to leave your email, or clear the email field." });
    setState({ status: "sending", msg: "" });
    try {
      await askToAdd(API_URL, { brand: brand.trim(), market, email: email.trim(), consent, query: initial, honeypot: hp });
      setState({ status: "done", msg: `Thanks. We've noted ${brand.trim()}.` });
    } catch (err) {
      setState({ status: "error", msg: requestErrorText(err) });
    }
  };
  if (state.status === "done") {
    return (
      <p role="status" className="rounded-2xl border border-slate-200 bg-white p-5 text-base text-slate-900">
        {state.msg} Requests decide which brands we add next.
      </p>
    );
  }
  return (
    <form onSubmit={submit} noValidate className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Ask us to add it</h2>
        <p className="text-sm max-sm:text-base text-slate-600 mt-1">Requests decide which brands we add next.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="cov-brand" className={label}>Brand</label>
          <input id="cov-brand" className={input} maxLength={80} value={brand} onChange={(e) => setBrand(e.target.value)} />
        </div>
        <div>
          <label htmlFor="cov-market" className={label}>Market</label>
          <select id="cov-market" className={input} value={market} onChange={(e) => setMarket(e.target.value)}>
            <option value="">Pick a market</option>
            {MARKETS.map(([k, name]) => (
              <option key={k} value={k}>{name}</option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="cov-email" className={label}>
          Your email <span className="font-normal text-slate-500">(optional)</span>
        </label>
        <input id="cov-email" type="email" className={input} maxLength={254} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      {email.trim() && (
        <label className="flex items-start gap-3 text-sm max-sm:text-base text-slate-800">
          <input type="checkbox" className="mt-1 h-5 w-5 rounded border-slate-400" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>{CONSENT_TEXT}</span>
        </label>
      )}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="cov-site">Company site</label>
        <input id="cov-site" tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className={btn.primary} disabled={state.status === "sending"}>
          {state.status === "sending" ? "Sending…" : "Ask us to add it"}
        </button>
        {state.status === "error" && <span role="alert" className="text-sm text-red-700">{state.msg}</span>}
      </div>
    </form>
  );
}

export default function Coverage() {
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
      suggestBrands(API_URL, q.trim()).then((h) => live && setHints(h), () => live && setHints([]));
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
      setState({ status: "done", answer: await checkBrand(API_URL, v) });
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
        {state.status === "error" && <p role="alert" className="text-base text-red-700">{state.msg}</p>}
        {state.status === "done" && a?.found && (
          <section className="rounded-2xl border border-green-200 bg-green-50 p-5 sm:p-6 space-y-3">
            <h2 className="text-xl font-semibold text-slate-900">{headline(a)}</h2>
            <ul className="space-y-1 text-base text-slate-900">
              {channelLines(a.brand).map((line) => (
                <li key={line} className="flex items-center gap-2">
                  <span aria-hidden="true" className="text-green-700">✓</span>
                  {line}
                </li>
              ))}
            </ul>
            {archiveNote(a) && <p className="text-sm text-slate-600">{archiveNote(a)}</p>}
            <Link to="/pricing" className={btn.cta}>Watch {a.brand.name} with Watchlist&nbsp;→</Link>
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
            <AskToAdd initial={a.query} />
          </>
        )}
      </div>
    </AppShell>
  );
}
