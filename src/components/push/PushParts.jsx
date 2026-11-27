// Shared pieces for the public push pages. Charts are single-series CSS bars (no chart library):
// one hue, baseline-anchored, rounded data ends, a native tooltip per bar, and a text summary for screen readers.
import React, { useState } from "react";
import Header from "../../partials/Header";
import Footer from "../../partials/Footer";
import { STANDARD_LINE } from "../../utils/siteNumbers";

export function PushPageShell({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  return (
    <div className="flex h-[100dvh] overflow-hidden">
      <div className="relative flex flex-col flex-1 overflow-y-auto overflow-x-hidden">
        <Header sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />
        <main className="grow">
          <div className="px-4 sm:px-6 lg:px-8 py-8 w-full max-w-5xl mx-auto space-y-8">{children}</div>
        </main>
        <Footer />
      </div>
    </div>
  );
}

export function Panel({ title, kicker, children, className = "" }) {
  return (
    <section className={`rounded-2xl border border-white/85 bg-white/90 backdrop-blur-sm p-5 sm:p-6 shadow-sm ${className}`}>
      {kicker && <p className="text-sm font-semibold text-pink-600">{kicker}</p>}
      {title && <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 mb-4">{title}</h2>}
      {children}
    </section>
  );
}

// values: numbers; labels: same length (shown in tooltips); tick(i) -> axis label or "" to skip.
export function Bars({ values, labels, tick, unit = "pushes", height = 140, summary }) {
  const max = Math.max(1, ...values);
  return (
    <figure className="w-full">
      <div className="flex items-end gap-[2px] border-b border-slate-300" style={{ height }} role="img" aria-label={summary}>
        {values.map((v, i) => (
          <div key={i} className="flex-1 h-full flex items-end group" title={`${labels[i]}: ${v} ${unit}`}>
            <div
              className="w-full rounded-t-[4px] bg-pink-500 group-hover:bg-pink-700 transition-colors"
              style={{ height: v ? `${Math.max(2, (v / max) * 100)}%` : 0 }}
            />
          </div>
        ))}
      </div>
      <div className="flex gap-[2px] mt-1 text-[11px] text-slate-500">
        {values.map((_, i) => (
          <div key={i} className="flex-1 text-center whitespace-nowrap overflow-visible">
            {tick(i)}
          </div>
        ))}
      </div>
    </figure>
  );
}

export function PushQuote({ q, showBrand = true }) {
  return (
    <li className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-xs text-slate-500 mb-1">
        {showBrand && q.brand ? <span className="font-semibold text-slate-700">{q.brand} · </span> : null}
        {q.when} (Dublin)
      </p>
      {q.title && <p className="font-semibold text-slate-900">{q.title}</p>}
      {q.body && <p className="text-slate-700 text-sm">{q.body}</p>}
    </li>
  );
}

export function RecapCta() {
  return (
    <section className="rounded-2xl border-2 border-pink-400 bg-pink-50/80 p-5 sm:p-6">
      <h2 className="text-xl font-semibold text-slate-900">Get the free Black Friday recap, or track your own competitors</h2>
      <p className="text-slate-700 mt-1">
        SHEIN vs Temu, push by push, free. Or we track up to 4 competitor apps you choose until the end of January, with a
        report each month.
      </p>
      <a
        href="https://www.empushy.com/recap"
        className="inline-block mt-4 px-5 py-3 rounded-xl font-semibold bg-pink-500 text-white hover:bg-pink-600 transition"
      >
        empushy.com/recap
      </a>
    </section>
  );
}

export function DataNote({ snap }) {
  return (
    <div className="text-xs text-slate-500 space-y-1">
      <p>{STANDARD_LINE}</p>
      <p>{snap.caveat}</p>
      <p>
        Data to {snap.data_to}. Updated daily. Pushes picked for an individual shopper are counted but never quoted;
        identical pushes from one app within an hour count once.
      </p>
      {snap.demo && (
        <p className="font-semibold text-amber-700">Demo data: the brands and pushes on this page are invented for layout review.</p>
      )}
    </div>
  );
}

export function Loading({ error }) {
  return (
    <p className="text-slate-600 text-sm">{error ? "This page's data couldn't be loaded. Please try again later." : "Loading…"}</p>
  );
}
