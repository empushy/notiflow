// Account menu (signed in): Plan & billing, API keys, settings, Pricing, free tools, log out (decision 33).
// A disclosure button + list of links. It opens below the header, right-aligned, and never grows past the viewport
// (max-height from the dynamic viewport, scrolls inside). Escape or a click outside closes it.
import React, { useEffect, useRef, useState } from "react";
import { NavLink } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";
import { accountNav } from "../../nav.js";
import { METHODOLOGY } from "../../flags.js";

export default function AccountMenu() {
  const { logout, user } = useAuth0();
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  const button = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current && button.current.focus();
      }
    };
    const onClick = (e) => wrap.current && !wrap.current.contains(e.target) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  const items = accountNav({ METHODOLOGY });
  const row = ({ isActive } = {}) =>
    `flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium ${
      isActive ? "bg-pink-50 text-pink-700" : "text-slate-800 hover:bg-pink-50 hover:text-pink-700"
    }`;

  return (
    <div ref={wrap} className="relative">
      <button
        ref={button}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls="account-menu"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 font-medium text-slate-800 hover:bg-pink-50 hover:text-pink-700"
      >
        Account
        <svg className={`h-4 w-4 transition ${open ? "rotate-180" : ""}`} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path fillRule="evenodd" d="M5.2 7.2a.75.75 0 0 1 1.06 0L10 10.94l3.74-3.74a.75.75 0 1 1 1.06 1.06l-4.27 4.27a.75.75 0 0 1-1.06 0L5.2 8.26a.75.75 0 0 1 0-1.06Z" clipRule="evenodd" />
        </svg>
      </button>
      {open && (
        <div
          id="account-menu"
          className="absolute right-0 top-full z-50 mt-2 w-64 max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-lg"
        >
          {user?.email ? <p className="truncate px-3 pb-2 pt-1 text-xs text-slate-600">{user.email}</p> : null}
          <ul>
            {items.map((it) => (
              <li key={it.to + it.label}>
                <NavLink to={it.to} end className={row} onClick={() => setOpen(false)}>
                  {it.label}
                </NavLink>
              </li>
            ))}
            <li className="mt-1 border-t border-slate-100 pt-1">
              <button
                type="button"
                className={`${row()} w-full text-left`}
                onClick={() => logout({ logoutParams: { returnTo: window.location.origin } })}
              >
                Log out
              </button>
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}
