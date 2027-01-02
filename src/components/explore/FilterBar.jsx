// Explore's persistent filter bar (insights spec 2026-12-10, frames E1/E2/M2; step 3 adds Brand): Market, Brand,
// When (date presets) and Compare (same weeks last year). Every section reads it; it lives in the URL. Each choice
// opens a bottom sheet on phones and a popover from sm up, never taller than the viewport (K3). On phones the chips
// wrap onto a second row rather than scroll off the screen.
// Filter clarity (Kieran via coordinator, 2026-12-10): a filter the tab cannot use is shown disabled with its reason
// (utils/explore TAB_FILTERS), never live and ignored; one "Showing: ..." line sums up the view, with Reset. Signed
// out, only all markets and the default window are open: the other options show with a lock and open the sign-up
// sheet (onLocked gets the filters the visitor tried, so sign-up returns them there).
// Channel (channels, 2026-12-20) is the switch above this bar (ChannelSwitch): the market list follows it (Web push
// is one market, so its Market chip is off with the reason), and push has no country or language split yet, so that
// chip is off too, with one line of why. Email is a channel now, no longer a value in the market list. The brand
// picker shows the top 8 brands of the market and channel on focus (public brand size, never send volume) and searches
// the channel's whole list as you type.
import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

import BrandCombobox from "../ui/BrandCombobox";
import { LockIcon } from "./SignUpGate";
import { TAB_FILTERS, WINDOW_LABEL, defaultFilters, filterSummary, isDefaultFilters, lockedOption, marketLabel, pushCountries } from "../../utils/explore";
import { CHANNEL_WHY, channelMarkets } from "../../utils/channels.js";
import { MARKET_PICKERS, MARKET_TEASERS, RUN5_WEB, RUN6_WEB, RUN9_WEB, SIGNED_OUT_PREVIEWS } from "../../flags.js";
import useCanonMarkets from "./useCanonMarkets";
import { Link } from "react-router-dom";
import { COMING_SOON, pickerMarkets, withCanonSoon, withoutWebMarket } from "../../utils/marketList.js";

// Market pickers (audit 2026-12-29, C5): signed out, the market list is open on these tabs (Overview and When); the
// API answers or the section shows that market's gate (R9), never all markets under its name.
export const OPEN_MARKET_TABS = ["overview", "when"];
const isWide = () => typeof window === "undefined" || !window.matchMedia || window.matchMedia("(min-width: 640px)").matches;
const chip = (on) =>
  `inline-flex min-h-[44px] sm:min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-base sm:text-sm font-semibold transition ${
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

// Options may be locked (signed out): they show a lock and "Sign up free to unlock"; picking one calls onLocked.
function ChoiceMenu({ label, value, options, onPick, onLocked, on = false }) {
  const current = options.find((o) => o.value === value)?.label || value;
  return (
    <Menu
      label={label}
      text={current}
      on={on}
      panelClass="w-72"
      render={(close) => (
        <ul role="listbox" aria-label={label}>
          {options.map((o) => (
            <li key={o.value} role="option" aria-selected={o.value === value} aria-disabled={o.locked || o.soon || undefined}>
              <button
                type="button"
                disabled={o.soon || undefined}
                onClick={() => {
                  close();
                  if (o.locked) onLocked?.(o.value);
                  else onPick(o.value);
                }}
                className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-lg px-3 py-1.5 text-left text-sm ${
                  o.soon
                    ? "cursor-not-allowed text-slate-500"
                    : o.value === value ? "bg-pink-50 font-semibold text-pink-800" : o.locked ? "text-slate-600 hover:bg-slate-50" : "text-slate-800 hover:bg-slate-50"
                }`}
              >
                <span>
                  {o.label}
                  {o.tag && (
                    <span className="ml-2 inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-1.5 py-px text-xs font-medium text-slate-700">{o.tag}</span>
                  )}
                  {o.soon && <span className="block text-xs text-slate-500">{COMING_SOON}</span>}
                  {o.locked && !o.soon && <span className="block text-xs text-slate-600">Sign up free to unlock</span>}
                </span>
                {o.locked ? <LockIcon className="h-3.5 w-3.5 flex-none text-slate-600" /> : o.value === value && <span aria-hidden="true">✓</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    />
  );
}

// A filter this tab cannot use: visible, greyed, and says why (hover, focus or tap). Persona run 9 (R9-12, RUN9_WEB):
// such filters are left out of the bar instead ("Brand (not used here)" read as broken).
function Off({ label, text, why }) {
  const [tip, setTip] = useState(false);
  const id = useId();
  return (
    <span className="group relative shrink-0">
      <button
        type="button"
        aria-disabled="true"
        aria-describedby={id}
        title={why}
        onClick={() => setTip((t) => !t)}
        onBlur={() => setTip(false)}
        className="inline-flex min-h-[44px] sm:min-h-[40px] cursor-not-allowed items-center gap-1.5 whitespace-nowrap rounded-full border border-dashed border-slate-300 bg-slate-50 px-4 text-base sm:text-sm font-semibold text-slate-600"
      >
        <span className="sr-only">{label} (not used here): </span>
        {text}
      </button>
      <span
        id={id}
        role="tooltip"
        className={`${tip ? "block" : "hidden"} absolute left-0 top-full z-30 mt-1 w-44 rounded-lg sm:w-60 bg-slate-900 px-3 py-2 text-xs font-normal leading-snug text-white shadow-lg group-hover:block group-focus-within:block`}
      >
        {why}
      </span>
    </span>
  );
}

const Label = ({ children, first = false }) => <span className={`${first ? "" : "ml-1 "}hidden text-sm text-slate-600 sm:inline`}>{children}</span>;

export default function FilterBar({ meta, filters, onChange, brands = [], searchBrands, topBrands = null, tab = "overview", signedOut = false, onLocked }) {
  const applies = TAB_FILTERS[tab] || TAB_FILTERS.overview;
  const channel = filters.channel || "all";
  const windows = Object.keys(meta?.windows || {}).sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
  const markets = channelMarkets(meta?.windows?.[filters.window]?.markets || [], channel);
  // one market list (utils/marketList.js, audit 2026-12-29 C10): its names, order, short-drama tag and "coming soon"
  // run 5 item 4: plus every canonical market without push figures yet, listed "coming soon" (never dropped)
  const canon = useCanonMarkets(RUN5_WEB && MARKET_PICKERS);
  const listed0 = MARKET_PICKERS
    ? (RUN5_WEB && channel !== "web" ? withCanonSoon(pickerMarkets(markets), canon) : pickerMarkets(markets))
    : markets.map((m) => ({ key: m.key, label: m.label }));
  // run 6 item 5: web push is the channel switch, never an entry in the market list (unless the Web push channel is on)
  const listed = RUN6_WEB && channel !== "web" && filters.market !== "web" ? withoutWebMarket(listed0) : listed0;
  const openMarkets = MARKET_PICKERS && OPEN_MARKET_TABS.includes(tab);
  const marketOpts = [{ value: "all", label: "All markets" }, ...listed.map((m) => ({ value: m.key, label: m.label, tag: m.tag, soon: m.soon }))].map((o) => ({
    ...o,
    locked: !openMarkets && lockedOption("market", o.value, meta, signedOut),
  }));
  const windowOpts = windows.map((w) => ({ value: w, label: WINDOW_LABEL[w] || w, locked: lockedOption("window", w, meta, signedOut) }));
  // Country (MARKET_TEASERS): only once the API lists push countries (utils/explore pushCountries); signed out it is
  // open where the market list is open, the API gates the rest.
  // Run 3: a country view is web push sites of that country (API), so the chip also shows under Web push; listed per window.
  const countries = MARKET_TEASERS && (applies.market === true || channel === "web") ? pushCountries(meta, filters.window) : [];
  const countryOpts = [{ value: "all", label: "All countries" }, ...countries.map((c) => ({ value: c.key, label: c.label, locked: signedOut && !openMarkets }))];
  const set = (patch) => onChange({ ...filters, ...patch });
  const brandLocked = lockedOption("brand", null, meta, signedOut);
  const brand = brandLocked || applies.brand !== true ? null : brands.find((b) => b.slug === filters.brand);
  const pickBrand = (b) => {
    // the brand's market becomes the market, when that market passes in this window (Web push: always the web market)
    const ok = markets.some((m) => m.key === b.marketKey);
    set({ brand: b.slug, market: channel === "web" ? filters.market : ok ? b.marketKey : "all" });
  };
  const topLabel = channel === "web" ? "Top web push brands" : filters.market === "all" ? "Top brands" : `Top brands in ${marketLabel(meta, filters.window, filters.market)}`;
  const summary = filterSummary(tab, filters, meta, brand?.name || "");
  return (
    <div className="sticky top-16 z-20 -mx-4 border-y border-slate-200 bg-white/95 px-4 py-2 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border sm:px-3 sm:shadow-sm">
      <div role="group" aria-label="Filters" className="flex flex-wrap items-center gap-2">
        {RUN9_WEB && applies.market !== true ? null : <Label first>Market</Label>}
        {applies.market !== true ? (
          RUN9_WEB ? null : <Off label="Market" text="Each brand's market" why={applies.market} />
        ) : channel === "web" ? (
          <Off label="Market" text="All sites" why={CHANNEL_WHY.webMarket} />
        ) : (
          <ChoiceMenu
            label="Market"
            value={filters.market}
            options={marketOpts}
            on={filters.market !== "all"}
            onLocked={(v) => onLocked?.({ market: v })}
            onPick={(v) => set({ market: v, brand: brand && brand.marketKey !== v ? "" : filters.brand })}
          />
        )}
        {countries.length > 0 && (
          <>
            <Label>Country</Label>
            <ChoiceMenu
              label="Country"
              value={filters.country || "all"}
              options={countryOpts}
              on={(filters.country || "all") !== "all"}
              onLocked={(v) => onLocked?.({ country: v })}
              onPick={(v) => set({ country: v })}
            />
          </>
        )}
        {/* Run 3 item 10 (SIGNED_OUT_PREVIEWS): no push country listed yet: say where country views are today (email) */}
        {countries.length === 0 && SIGNED_OUT_PREVIEWS && (applies.market === true || channel === "web") && (
          <>
            <Label>Country</Label>
            <Link
              to="/explore/email"
              className="inline-flex min-h-[44px] sm:min-h-[40px] items-center whitespace-nowrap rounded-full border border-slate-300 bg-white px-4 text-base sm:text-sm font-semibold text-slate-800 hover:border-slate-900"
              data-country-teaser
            >
              By country: see Email&nbsp;→
            </Link>
          </>
        )}
        {RUN9_WEB && applies.brand !== true ? null : <Label>Brand</Label>}
        {applies.brand !== true ? (
          RUN9_WEB ? null : <Off label="Brand" text="Any brand" why={applies.brand} />
        ) : brandLocked ? (
          <button type="button" onClick={() => onLocked?.({ brand: "pick" })} className={chip(false)} aria-label="Brand (sign up free to unlock)">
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
                search={searchBrands}
                searchKey={channel}
                suggest={topBrands ? () => topBrands(filters.market) : null}
                suggestKey={`${channel}|${filters.market}|${filters.window}`}
                suggestLabel={topLabel}
                minChars={topBrands ? 1 : 2}
                autoFocus
                placeholder="Type a brand name"
                onPick={(b) => {
                  pickBrand(b);
                  close();
                }}
              />
            )}
          />
        )}
        <Label>When</Label>
        <ChoiceMenu
          label="When"
          value={filters.window}
          options={windowOpts}
          onLocked={(v) => onLocked?.({ window: v })}
          onPick={(v) => {
            const ok = (meta?.windows?.[v]?.markets || []).some((m) => m.key === filters.market);
            set({ window: v, market: ok ? filters.market : "all" });
          }}
        />
        {RUN9_WEB && applies.compare !== true ? null : <Label>Compare</Label>}
        {applies.compare !== true ? (
          RUN9_WEB ? null : <Off label="Compare" text={<><span className="sm:hidden">vs last year</span><span className="hidden sm:inline">Same weeks last year</span></>} why={applies.compare} />
        ) : (
          <button
            type="button"
            aria-pressed={filters.compare}
            onClick={() => set({ compare: !filters.compare })}
            className={`inline-flex min-h-[44px] sm:min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-base sm:text-sm font-semibold transition ${
              filters.compare ? "border border-slate-900 bg-slate-900 text-white" : "border border-slate-300 bg-white text-slate-900 hover:border-slate-900"
            }`}
          >
            <span className="sm:hidden">vs last year</span>
            <span className="hidden sm:inline">Same weeks last year</span>
          </button>
        )}
      </div>
      <p className="mt-1.5 flex flex-wrap items-baseline gap-x-3 text-sm text-slate-700" aria-live="polite">
        <span>{summary}</span>
        {!isDefaultFilters({ ...filters, brand: brand ? filters.brand : "" }, meta) && (
          <button type="button" onClick={() => onChange(defaultFilters(meta, channel))} className="min-h-[44px] font-semibold text-pink-700 underline-offset-2 hover:underline sm:min-h-[32px]">
            Reset
          </button>
        )}
        {signedOut && (
          <button type="button" onClick={() => onLocked?.({})} className="min-h-[44px] text-left font-semibold text-pink-700 underline-offset-2 hover:underline sm:min-h-[32px]">
            <span className="inline-flex items-center gap-1">
              <LockIcon />
              <span className="sm:hidden">Sign up free for more</span>
              <span className="hidden sm:inline">{openMarkets ? "More brands and look-backs: sign up free" : "More markets, brands and look-backs: sign up free"}</span>
            </span>
          </button>
        )}
      </p>
    </div>
  );
}
