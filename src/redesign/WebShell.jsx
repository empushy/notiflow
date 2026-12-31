// The redesign's website frame (artboards WebHome, WebInsights, WebPricing): nav Product / Insights / Brands / Pricing,
// Sign in, Start free; the live white -> #FEF0F5 page gradient (App.jsx shell); one footer line.
import React from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

import usePageMeta from "../components/layout/usePageMeta";
import { btn } from "../components/ui/tokens";
import { STRONGYES_WEB } from "../flags.js";

const LINKS = [
  { to: "/#product", label: "Product" },
  { to: "/insights", label: "Insights" },
  { to: "/brands", label: "Brands" },
  { to: "/pricing", label: "Pricing" },
];

// The one website header (STRONGYES_WEB, run 7 bug 8: two headers with two logos). Also used by PublicShell and the
// signed-out AppShell pages, so /about, /academic, /methodology, /guide, /coverage... carry the same frame as /.
export function WebHeader() {
  const { isAuthenticated } = useAuth0();
  const { pathname } = useLocation();
  return (
      <header className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-pink-700 text-sm font-extrabold text-white">N</span>
          <span className="text-lg font-extrabold tracking-tight text-slate-950">NotiFlow</span>
        </Link>
        <nav aria-label="Main" className="order-3 flex w-full gap-1 overflow-x-auto sm:order-none sm:w-auto">
          {LINKS.map((l) =>
            l.to.startsWith("/#") ? (
              <a key={l.to} href={l.to} className="inline-flex min-h-[44px] items-center rounded-lg px-3 text-sm font-semibold text-slate-700 hover:text-slate-950">{l.label}</a>
            ) : (
              <NavLink key={l.to} to={l.to} className={({ isActive }) => `inline-flex min-h-[44px] items-center rounded-lg px-3 text-sm font-semibold ${isActive ? "text-pink-800" : "text-slate-700 hover:text-slate-950"}`}>{l.label}</NavLink>
            ),
          )}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {isAuthenticated ? (
            <Link to="/dashboard" className={btn.primary}>Open dashboard</Link>
          ) : (
            <>
              <Link to={`/auth?next=${encodeURIComponent(pathname === "/" ? "/dashboard" : pathname)}`} className={btn.nav}>Sign in</Link>
              <Link to="/auth?next=%2Fdashboard" className={btn.primary}>Start free</Link>
            </>
          )}
        </div>
      </header>
  );
}

export function WebFooter() {
  return (
      <footer className="mx-auto mt-16 flex w-full max-w-[1200px] flex-wrap gap-x-5 gap-y-2 border-t border-slate-200 px-4 py-8 text-sm text-slate-600 sm:px-6">
        <span>{"\u00a9"} NotiFlow</span>
        <Link to="/methodology" className={STRONGYES_WEB ? "inline-flex min-h-[44px] items-center hover:text-slate-950" : "hover:text-slate-950"}>Methodology</Link>
        <Link to="/guide" className={STRONGYES_WEB ? "inline-flex min-h-[44px] items-center hover:text-slate-950" : "hover:text-slate-950"}>Guide</Link>
        <Link to="/explore" className={STRONGYES_WEB ? "inline-flex min-h-[44px] items-center hover:text-slate-950" : "hover:text-slate-950"}>Explore</Link>
        <Link to="/partner/benchmark-api" className={STRONGYES_WEB ? "inline-flex min-h-[44px] items-center hover:text-slate-950" : "hover:text-slate-950"}>API</Link>
        <Link to="/terms" className={STRONGYES_WEB ? "inline-flex min-h-[44px] items-center hover:text-slate-950" : "hover:text-slate-950"}>Terms</Link>
        <Link to="/privacy" className={STRONGYES_WEB ? "inline-flex min-h-[44px] items-center hover:text-slate-950" : "hover:text-slate-950"}>Privacy</Link>
        {STRONGYES_WEB ? <Link to="/academic" className={STRONGYES_WEB ? "inline-flex min-h-[44px] items-center hover:text-slate-950" : "hover:text-slate-950"}>Universities</Link> : null}
        {STRONGYES_WEB ? <Link to="/about" className={STRONGYES_WEB ? "inline-flex min-h-[44px] items-center hover:text-slate-950" : "hover:text-slate-950"}>About</Link> : null}
      </footer>
  );
}

export default function WebShell({ children, meta }) {
  usePageMeta(meta || {});
  return (
    <div className="min-h-screen font-inter text-slate-900">
      {STRONGYES_WEB ? <a href="#nf-web-main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[60] focus:rounded-lg focus:bg-slate-900 focus:px-3 focus:py-2 focus:font-semibold focus:text-white">Skip to content</a> : null}
      <WebHeader />
      <main id="nf-web-main" tabIndex={-1} className="focus:outline-none">{children}</main>
      <WebFooter />
    </div>
  );
}

// "Is your rival tracked?": a brand box that opens the Brands directory on that name (similar brands on a miss).
export function RivalLookup({ dark = true }) {
  const [q, setQ] = React.useState("");
  const go = (e) => {
    e.preventDefault();
    if (q.trim()) window.location.assign(`/brands?q=${encodeURIComponent(q.trim())}`);
  };
  return (
    <section className={`mx-auto max-w-[1200px] rounded-3xl px-6 py-10 sm:px-10 ${dark ? "bg-slate-900 text-white" : "border border-slate-200 bg-white"}`} aria-labelledby="rival">
      <h2 id="rival" className={`text-2xl font-extrabold tracking-tight ${dark ? "text-white" : "text-slate-950"}`}>Is your rival tracked?</h2>
      <p className={`mt-1 ${dark ? "text-slate-200" : "text-slate-700"}`}>Type a brand. If we don{"\u2019"}t track it yet, we{"\u2019"}ll show similar brands we do.</p>
      <form onSubmit={go} className="mt-5 flex max-w-xl flex-col gap-2 sm:flex-row">
        <label className="flex-1">
          <span className="sr-only">Brand</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Zara, Sephora, Candy Crush" className="min-h-[48px] w-full rounded-xl border-slate-300 text-base text-slate-900 focus:border-pink-700 focus:ring-pink-700" />
        </label>
        <button type="submit" className={btn.primary}>Look up</button>
      </form>
    </section>
  );
}
