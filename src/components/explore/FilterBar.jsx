// Explore's persistent filter bar (insights spec 2026-12-10, frames E1/E2/M2; step 3 adds Brand): Market, Brand,
// When (date presets) and Compare (same weeks last year). Every section reads it; it lives in the URL. Each choice
// opens a bottom sheet on phones and a popover from sm up, never taller than the viewport (K3). On phones the chips
// wrap onto a second row rather than scroll off the screen.
import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

import BrandCombobox from "../ui/BrandCombobox";
import { LockIcon } from "./SignUpGate";
import { WINDOW_LABEL, marketLabel } from "../../utils/explore";

const isWide = () => typeof window === "undefined" || !window.matchMedia || window.matchMedia("(min-width: 640px)").matches;
const chip = (on) =>
  `inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition ${
    on ? "bg-pink-700 text-white" : "border border-slate-300 bg-white text-slate-900 hover:border-slate-900"
  }`;
const Caret = () => (
  <svg viewBox="0 0 12 12" className="h-3 w-3" aria-hidden="true">
    <path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

// A chip that opens a popover (sm+) or a bottom sheet portalled to <body> (phones: inside the sticky, blurred bar a
// fixed sheet would be trapped). `render(close)` draws the panel's content.
function Menu({ label, text, on = false, render, panelClass = "w-64", tall = false }) {
  const [open, setOpen] = useState(false);
  const [wide, setWide] = useState(true);
  const id = useId();
  const box = useRef(null);
  const sheet = useRef(null);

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

  const close = () => setOpen(false);
  const panel = (
    <>
      {!wide && <div className="fixed inset-0 z-[60] bg-slate-900/40" aria-hidden="true" onClick={close} />}
      <div
        ref={sheet}
        id={id}
        className={
          wide
            ? `absolute left-0 top-full z-50 mt-2 max-h-[min(26rem,calc(100dvh-10rem))] overflow-y-auto rounded-xl bg-white p-2 shadow-lg ring-1 ring-slate-200 ${panelClass}`
            : `fixed inset-x-0 bottom-0 z-[61] max-h-[80dvh] overflow-y-auto rounded-t-2xl bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl ${tall ? "h-[70dvh]" : ""}`
        }
      >
        {!wide && <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-slate-300" aria-hidden="true" />}
        <p className={wide ? "sr-only" : "px-2 pb-1 text-sm font-semibold text-slate-900"}>{label}</p>
        {render(close)}
      </div>
    </>
  );

  return (
    <div ref={box} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          setWide(isWide());
          setOpen((o) => !o);
        }}
        className={chip(on)}
      >
        <span className="sr-only">{label}: </span>
        {text}
        <Caret />
      </button>
      {open && (wide ? panel : createPortal(panel, document.body))}
    </div>
  );
}

function ChoiceMenu({ label, value, options, onPick, on = false }) {
  const current = options.find((o) => o.value === value)?.label || value;
  return (
    <Menu
      label={label}
      text={current}
      on={on}
      render={(close) => (
        <ul role="listbox" aria-label={label}>
          {options.map((o) => (
            <li key={o.value} role="option" aria-selected={o.value === value}>
              <button
                type="button"
                onClick={() => {
                  onPick(o.value);
                  close();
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
      )}
    />
  );
}

export default function FilterBar({
  meta, filters, onChange, brands = [], showMarket = true, showCompare = true, showBrand = true, brandLocked = false, onLockedBrand,
}) {
  const windows = Object.keys(meta?.windows || {}).sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
  const markets = meta?.windows?.[filters.window]?.markets || [];
  const marketOpts = [{ value: "all", label: "All markets" }, ...markets.map((m) => ({ value: m.key, label: m.label }))];
  const windowOpts = windows.map((w) => ({ value: w, label: WINDOW_LABEL[w] || w }));
  const set = (patch) => onChange({ ...filters, ...patch });
  const brand = brandLocked ? null : brands.find((b) => b.slug === filters.brand);
  const pickBrand = (b) => {
    // the brand's market becomes the market, when that market passes in this window
    const ok = markets.some((m) => m.key === b.marketKey);
    set({ brand: b.slug, market: ok ? b.marketKey : "all" });
  };
  return (
    <div className="sticky top-16 z-20 -mx-4 border-y border-slate-200 bg-white/95 px-4 py-2 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border sm:px-3 sm:shadow-sm">
      <div role="group" aria-label="Filters" className="flex flex-wrap items-center gap-2">
        {showMarket && (
          <>
            <span className="hidden text-sm text-slate-600 sm:inline">Market</span>
            <ChoiceMenu
              label="Market"
              value={filters.market}
              options={marketOpts}
              on={filters.market !== "all"}
              onPick={(v) => set({ market: v, brand: brand && brand.marketKey !== v ? "" : filters.brand })}
            />
          </>
        )}
        {showBrand && <span className="ml-1 hidden text-sm text-slate-600 sm:inline">Brand</span>}
        {!showBrand ? null : brandLocked ? (
          <button type="button" onClick={onLockedBrand} className={chip(false)} aria-label="Brand (free account)">
            <LockIcon />
            Any brand
          </button>
        ) : brand ? (
          <span className={`${chip(true)} pr-1`}>
            {brand.name}
            <button
              type="button"
              onClick={() => set({ brand: "" })}
              aria-label={`Remove ${brand.name}`}
              className="ml-1 inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-pink-800"
            >
              ×
            </button>
          </span>
        ) : (
          <Menu
            label="Brand"
            text="Any brand"
            panelClass="w-80 h-[26rem]"
            tall
            render={(close) => (
              <BrandCombobox
                label="Brand"
                hideLabel
                brands={brands}
                loading={!brands.length}
                placeholder="Type a brand name"
                onPick={(b) => {
                  pickBrand(b);
                  close();
                }}
              />
            )}
          />
        )}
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
        {showCompare && (
          <>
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
          </>
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        Showing {brand ? `${brand.name}, ` : ""}
        {marketLabel(meta, filters.window, filters.market)}, {WINDOW_LABEL[filters.window] || filters.window}
        {filters.compare ? ", compared with the same weeks last year" : ""}.
      </p>
    </div>
  );
}
