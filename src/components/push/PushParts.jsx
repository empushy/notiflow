// Shared pieces for the public push pages. Charts are single-series CSS bars (no chart library):
// one hue, baseline-anchored, rounded data ends, a native tooltip per bar, and a text summary for screen readers.
import React, { useRef, useState } from "react";
import AppShell from "../layout/AppShell";
import PublicShell from "../layout/PublicShell";
import { STANDARD_LINE } from "../../utils/siteNumbers";

// Public push pages (this week, brand pages, alerts) and the pricing page: public layout, max-w-5xl.
// Signed-in tracker pages use AppShell instead (pass `app`), so they keep the sidebar.
export function PushPageShell({ app = false, title, description, path, children }) {
  if (app)
    return (
      <AppShell title={title} description={description} path={path} width="max-w-5xl" className="space-y-8">
        {children}
      </AppShell>
    );
  return (
    <PublicShell title={title} description={description} path={path} width="max-w-5xl" innerClassName="px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {children}
    </PublicShell>
  );
}

export function Panel({ title, kicker, children, className = "" }) {
  return (
    <section className={`rounded-2xl border border-white/85 bg-white/90 backdrop-blur-sm p-5 sm:p-6 shadow-sm ${className}`}>
      {kicker && <p className="text-sm font-semibold text-pink-700">{kicker}</p>}
      {title && <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 mb-4">{title}</h2>}
      {children}
    </section>
  );
}

// Single-series CSS bars (data-viz.md change 4).
//   values   numbers; labels: same length (used in the readout and each bar's accessible name)
//   tick(i)  axis label or "" to skip
//   max      optional shared scale (e.g. the max across every brand on the page, so heights compare)
//   format   value -> string for the readout (default "<v> <unit>")
//   highlight indexes drawn in pink-700 (e.g. the top 3 hours)
// Every bar is a button: tap, click or focus it (arrow keys move along) to show its value in the line above the
// chart, so values work on touch and keyboard, not only in a mouse tooltip. Zero values draw a 2 px stub.
export function Bars({ values, labels, tick, unit = "pushes", height = 140, summary, max, format, highlight = [], hint = "Tap a bar for its value." }) {
  const top = Math.max(Number.EPSILON, max ?? Math.max(0, ...values));
  const fmt = format || ((v) => `${v} ${unit}`);
  const hi = new Set(highlight);
  const [active, setActive] = useState(null);
  const refs = useRef([]);
  const move = (i, e) => {
    const next = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
    if (next == null || next < 0 || next >= values.length) return;
    e.preventDefault();
    refs.current[next]?.focus();
  };
  return (
    <figure className="w-full">
      <p className="mb-1 min-h-[1.25rem] text-xs text-slate-600" aria-live="polite">
        {active != null ? (
          <>
            <span className="font-semibold text-slate-900">{labels[active]}</span>: {fmt(values[active])}
          </>
        ) : (
          hint
        )}
      </p>
      <div className="flex items-end gap-[2px] border-b border-slate-300" style={{ height }} role="group" aria-label={summary}>
        {values.map((v, i) => (
          <button
            key={i}
            type="button"
            ref={(el) => (refs.current[i] = el)}
            aria-label={`${labels[i]}: ${fmt(v)}`}
            aria-pressed={active === i}
            onClick={() => setActive(i)}
            onFocus={() => setActive(i)}
            onMouseEnter={() => setActive(i)}
            onKeyDown={(e) => move(i, e)}
            className="group flex h-full min-w-0 flex-1 items-end focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900"
          >
            <span
              className={`block w-full rounded-t-[4px] transition-colors ${
                v ? (hi.has(i) || active === i ? "bg-pink-700" : "bg-pink-400 group-hover:bg-pink-700") : "bg-slate-200"
              }`}
              style={{ height: v ? `${Math.max(2, Math.min(100, (v / top) * 100))}%` : 2 }}
            />
          </button>
        ))}
      </div>
      <div className="flex gap-[2px] mt-1 text-[11px] text-slate-500" aria-hidden="true">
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
        className="inline-block mt-4 px-5 py-3 rounded-xl font-semibold bg-pink-700 text-white hover:bg-pink-800 transition"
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
