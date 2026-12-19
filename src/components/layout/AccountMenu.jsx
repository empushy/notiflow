// Account menu (signed in): Plan & billing, API keys, settings, Pricing, free tools, sign out (decision 33). Wording: Sign in / Sign up free / Sign out everywhere (UX round 2).
// A disclosure button + list of links that never grows past the viewport (max-height from the dynamic viewport,
// scrolls inside). Escape or a click outside closes it.
// variant "header" (mobile header): an "Account" button, the list opens below, right-aligned.
// variant "sidebar" (foot of the desktop sidebar, 2026-12-15): the signed-in email as the button, the list opens
// upwards (or to the right of the collapsed rail), rows with icons; the button reads as current on account pages.
import React, { useEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { ChevronsUpDown, LogOut } from "lucide-react";
import { useAuth0 } from "@auth0/auth0-react";
import { accountNav, isAccountPath } from "../../nav.js";
import { SIDEBAR_ICONS } from "./navIcons.jsx";
import { METHODOLOGY } from "../../flags.js";

export default function AccountMenu({ variant = "header", collapsed = false }) {
  const { logout, user } = useAuth0();
  const { pathname } = useLocation();
  const inSidebar = variant === "sidebar";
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

  // The sidebar lists Check a push itself, so its menu drops the "Free tools" row.
  const items = accountNav({ METHODOLOGY }).filter((it) => !inSidebar || it.to !== "/check");
  const email = user?.email || "";
  const initial = (user?.name || email || "?").trim().charAt(0).toUpperCase();
  const here = inSidebar && isAccountPath(pathname);
  const row = ({ isActive } = {}) =>
    `flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium ${
      isActive ? "bg-pink-50 text-pink-700" : "text-slate-800 hover:bg-pink-50 hover:text-pink-700"
    }`;

  return (
    <div ref={wrap} className="relative">
      {inSidebar ? (
        <button
          ref={button}
          type="button"
          aria-haspopup="true"
          aria-expanded={open}
          aria-controls="account-menu"
          onClick={() => setOpen((v) => !v)}
          title={collapsed ? `Account${email ? `: ${email}` : ""}` : undefined}
          className={`flex w-full items-center gap-2.5 rounded-md text-left transition-colors ${collapsed ? "h-10 justify-center" : "h-11 px-2"} ${
            here || open ? "bg-slate-100" : "hover:bg-slate-100"
          }`}
        >
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white" aria-hidden="true">
            {initial}
          </span>
          <span className={collapsed ? "sr-only" : "min-w-0 flex-1"}>
            <span className="block text-sm font-medium leading-tight text-slate-900">Account</span>
            {email ? <span className="block truncate text-xs leading-tight text-slate-600">{email}</span> : null}
          </span>
          {!collapsed && <ChevronsUpDown className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />}
        </button>
      ) : (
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
      )}
      {open && (
        <div
          id="account-menu"
          className={`absolute z-50 w-64 max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-lg ${
            !inSidebar ? "right-0 top-full mt-2" : collapsed ? "bottom-0 left-full ml-3" : "bottom-full left-0 mb-2 w-full"
          }`}
        >
          {email && !inSidebar ? <p className="truncate px-3 pb-2 pt-1 text-xs text-slate-600">{email}</p> : null}
          <ul>
            {items.map((it) => (
              <li key={it.to + it.label}>
                <NavLink to={it.to} end className={row} onClick={() => setOpen(false)}>
                  {inSidebar && SIDEBAR_ICONS[it.to] ? <span className="mr-2.5 text-slate-500">{SIDEBAR_ICONS[it.to]}</span> : null}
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
                {inSidebar ? <LogOut className="mr-2.5 h-[18px] w-[18px] text-slate-500" aria-hidden="true" /> : null}
                Sign out
              </button>
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}
