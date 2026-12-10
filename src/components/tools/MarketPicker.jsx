// "Compared with: <Market> ▾" on the Check page (2026-12-10). A button that opens a list of markets (a listbox:
// arrow keys, Enter, Escape). Thin markets stay in the list, marked: picking one compares with all markets.
import React, { useEffect, useRef, useState } from "react";
import { ALL, ALL_LABEL } from "../../utils/tools/checkMarket";

const WHY = {
  guess: "guessed from your push",
  choice: "your choice",
};

export default function MarketPicker({ markets, value, why, onChange }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrap = useRef(null);
  const btn = useRef(null);
  const list = useRef(null);
  const options = [{ key: ALL, label: ALL_LABEL, thin: false }, ...markets];
  const current = options.find((o) => o.key === value) || options[0];

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (wrap.current && !wrap.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("touchstart", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("touchstart", close);
    };
  }, [open]);

  useEffect(() => {
    if (open && list.current) list.current.focus();
  }, [open]);

  const pick = (key) => {
    setOpen(false);
    if (btn.current) btn.current.focus();
    if (key !== value) onChange(key);
  };

  const onKey = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      if (btn.current) btn.current.focus();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(options.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Home") {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActive(options.length - 1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pick(options[active].key);
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  return (
    <div ref={wrap} className="relative">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span id="ck-mkt-label" className="text-sm font-semibold text-slate-700">
          Compared with:
        </span>
        <button
          ref={btn}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-labelledby="ck-mkt-label ck-mkt-value"
          onClick={() => {
            setActive(Math.max(0, options.findIndex((o) => o.key === current.key)));
            setOpen((o) => !o);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-400 bg-white px-3 py-1.5 text-[15px] font-bold text-slate-950 hover:border-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-600"
        >
          <span id="ck-mkt-value">{current.label}</span>
          <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" className={`transition-transform ${open ? "rotate-180" : ""}`}>
            <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {WHY[why] && <span className="text-xs text-slate-600">({WHY[why]})</span>}
      </div>
      {open && (
        <ul
          ref={list}
          role="listbox"
          tabIndex={-1}
          aria-labelledby="ck-mkt-label"
          aria-activedescendant={`ck-mkt-opt-${options[active].key}`}
          onKeyDown={onKey}
          className="absolute left-0 z-30 mt-2 max-h-[22rem] w-[min(20rem,calc(100vw-3rem))] overflow-auto rounded-xl border border-slate-200 bg-white py-1 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.25)] focus:outline-none"
        >
          {options.map((o, i) => (
            <li
              key={o.key}
              id={`ck-mkt-opt-${o.key}`}
              role="option"
              aria-selected={o.key === current.key}
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(o.key)}
              className={`flex cursor-pointer items-baseline justify-between gap-3 px-3.5 py-2 text-[15px] ${
                i === active ? "bg-pink-50" : ""
              } ${o.key === current.key ? "font-bold text-slate-950" : "text-slate-800"}`}
            >
              <span>{o.label}</span>
              {o.thin && <span className="shrink-0 text-xs font-normal text-slate-500">uses all markets</span>}
              {o.key === current.key && !o.thin && (
                <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" className="shrink-0 text-pink-700">
                  <path d="M2.5 7.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
