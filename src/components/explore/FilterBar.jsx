// Explore's persistent filter bar (insights spec 2026-12-10, frames E1/E2/M2): Market, When (date presets) and
// Compare (same weeks last year). Every section reads it; it lives in the URL. Each choice opens a bottom sheet on
// phones and a popover from sm up, never taller than the viewport (K3). No brand filter and no "Copy as slide" yet.
import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { WINDOW_LABEL, marketLabel } from "../../utils/explore";

const isWide = () => typeof window === "undefined" || !window.matchMedia || window.matchMedia("(min-width: 640px)").matches;

function ChoiceMenu({ label, value, options, onPick }) {
  const [open, setOpen] = useState(false);
  // phones: a bottom sheet portalled to <body> (inside the sticky, blurred bar a fixed sheet would be trapped)
  const [wide, setWide] = useState(true);
  const id = useId();
  const box = useRef(null);
  const sheet = useRef(null);
  const current = options.find((o) => o.value === value)?.label || value;

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    const inside = (e) => box.current?.contains(e.target) || sheet.current?.contains(e.target);
    const onDown = (e) => !inside(e) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open]);

  const panel = (
    <>
      {!wide && <div className="fixed inset-0 z-[60] bg-slate-900/40" aria-hidden="true" onClick={() => setOpen(false)} />}
      <div
        ref={sheet}
        className={
          wide
            ? "absolute left-0 top-full z-50 mt-2 max-h-[min(24rem,calc(100dvh-10rem))] w-64 overflow-y-auto rounded-xl bg-white p-2 shadow-lg ring-1 ring-slate-200"
            : "fixed inset-x-0 bottom-0 z-[61] max-h-[70dvh] overflow-y-auto rounded-t-2xl bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl"
        }
      >
        {!wide && <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-slate-300" aria-hidden="true" />}
        <p className={wide ? "sr-only" : "px-2 pb-1 text-sm font-semibold text-slate-900"}>{label}</p>
        <ul id={id} role="listbox" aria-label={label}>
          {options.map((o) => (
            <li key={o.value} role="option" aria-selected={o.value === value}>
              <button
                type="button"
                onClick={() => {
                  onPick(o.value);
                  setOpen(false);
                }}
                className={`flex min-h-[44px] w-full items-center justify-between rounded-lg px-3 text-left text-sm ${
                  o.value === value ? "bg-pink-50 font-semibold text-pink-800" : "text-slate-800 hover:bg-slate-50"
                }`}
              >
                {o.label}
                {o.value === value && <span aria-hidden="true">✓</span>}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </>
  );

  return (
    <div ref={box} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          setWide(isWide());
          setOpen((o) => !o);
        }}
        className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition ${
          value && value !== "all" && label === "Market" ? "bg-pink-700 text-white" : "border border-slate-300 bg-white text-slate-900 hover:border-slate-900"
        }`}
      >
        <span className="sr-only">{label}: </span>
        {current}
        <svg viewBox="0 0 12 12" className="h-3 w-3" aria-hidden="true">
          <path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
      {open && (wide ? panel : createPortal(panel, document.body))}
    </div>
  );
}

export default function FilterBar({ meta, filters, onChange }) {
  const windows = Object.keys(meta?.windows || {}).sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
  const markets = meta?.windows?.[filters.window]?.markets || [];
  const marketOpts = [{ value: "all", label: "All markets" }, ...markets.map((m) => ({ value: m.key, label: m.label }))];
  const windowOpts = windows.map((w) => ({ value: w, label: WINDOW_LABEL[w] || w }));
  const set = (patch) => onChange({ ...filters, ...patch });
  return (
    <div className="sticky top-16 z-20 -mx-4 border-y border-slate-200 bg-white/95 px-4 py-2 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border sm:px-3 sm:shadow-sm">
      {/* phones: one row of three chips that scrolls sideways; sm+: wraps, with labels */}
      <div role="group" aria-label="Filters" className="flex items-center gap-2 max-sm:overflow-x-auto max-sm:[scrollbar-width:none] sm:flex-wrap">
        <span className="hidden text-sm text-slate-600 sm:inline">Market</span>
        <ChoiceMenu label="Market" value={filters.market} options={marketOpts} onPick={(v) => set({ market: v })} />
        <span className="ml-1 hidden text-sm text-slate-600 sm:inline">When</span>
        <ChoiceMenu
          label="When"
          value={filters.window}
          options={windowOpts}
          onPick={(v) => {
            const ok = (meta?.windows?.[v]?.markets || []).some((m) => m.key === filters.market);
            set({ window: v, market: ok ? filters.market : "all" });
          }}
        />
        <span className="ml-1 hidden text-sm text-slate-600 sm:inline">Compare</span>
        <button
          type="button"
          aria-pressed={filters.compare}
          onClick={() => set({ compare: !filters.compare })}
          className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition ${
            filters.compare ? "border border-slate-900 bg-slate-900 text-white" : "border border-slate-300 bg-white text-slate-900 hover:border-slate-900"
          }`}
        >
          <span className="sm:hidden">vs last year</span>
          <span className="hidden sm:inline">Same weeks last year</span>
        </button>
      </div>
      <p className="sr-only" aria-live="polite">
        Showing {marketLabel(meta, filters.window, filters.market)}, {WINDOW_LABEL[filters.window] || filters.window}
        {filters.compare ? ", compared with the same weeks last year" : ""}.
      </p>
    </div>
  );
}
