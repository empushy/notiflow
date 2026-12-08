import React, { useEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import logo from "../images/empushy_logo_3.png";
import { METHODOLOGY, TRACKER, TRACKER_COPY_CHECK, WATCHLIST } from "../flags.js";

// Signed-in navigation (rendered by AppShell). Each flagged item is hidden when its flag is off.
// Icons: 24 px outline, stroke 2, `shrink-0` so the collapsed rail (lg, < 2xl) never squeezes them to 0 px.
const icon = (d) => (
  <svg className="w-6 h-6 shrink-0" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" viewBox="0 0 24 24">
    <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={d} />
  </svg>
);

const ICONS = {
  home: icon("m3 11 9-8 9 8M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"),
  search: icon("m21 21-3.5-3.5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z"),
  brand: icon("M4 7h16M4 12h16M4 17h10"),
  campaign: icon("M4 11.5 8.5 7l4 4 5-5.5M4 19h16"),
  tracker: icon("M4 20V10m6 10V4m6 16v-7m4 7H2"),
  watchlist: icon("M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"),
  copy: icon("M16.9 3.6a2.1 2.1 0 0 1 3 3L9 17.5l-4 1 1-4L16.9 3.6ZM4 21h16"),
  methodology: icon("M12 6.5C10.5 5 8 4.5 4 4.5v14c4 0 6.5.5 8 2m0-14c1.5-1.5 4-2 8-2v14c-4 0-6.5.5-8 2m0-14v14"),
  billing: icon("M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Zm0 3h18M7 15h3"),
  account: icon("M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9a7 7 0 0 1 14 0"),
  key: icon("M15 7a4 4 0 1 1-3.9 4.9L4 19v2h3v-2h2v-2h2l1.1-1.1A4 4 0 0 1 15 7Zm1.5 1.5h.01"),
};

// Groups in display order. `show: false` hides an item; a group with no visible items is not rendered.
export const NAV_GROUPS = [
  {
    label: "Insights",
    items: [
      { to: "/home", label: "Home", icon: "home", end: true },
      { to: "/search", label: "Search", icon: "search" },
      { to: "/brand-insights", label: "Brand Insights", icon: "brand" },
      { to: "/campaign-insights", label: "Campaign Insights", icon: "campaign" },
    ],
  },
  {
    label: "Tracker",
    items: [
      { to: "/tracker", label: "Tracker", icon: "tracker", show: TRACKER, exclude: "/tracker/copy-check" },
      { to: "/watchlist", label: "Watchlist", icon: "watchlist", show: WATCHLIST },
      { to: "/tracker/copy-check", label: "Copy check", icon: "copy", show: TRACKER_COPY_CHECK },
    ],
  },
  {
    label: "Account",
    items: [
      { to: "/methodology", label: "Methodology", icon: "methodology", show: METHODOLOGY },
      { to: "/settings/billing", label: "Plan & billing", icon: "billing" },
      { to: "/settings/account", label: "Account", icon: "account" },
      { to: "/settings/api-keys", label: "API keys", icon: "key" },
    ],
  },
];

function Sidebar({ sidebarOpen, setSidebarOpen, variant = "default" }) {
  const { pathname } = useLocation();
  const sidebar = useRef(null);
  const closeBtn = useRef(null);

  // Expanded by default on desktop when nothing is stored (first-time users see labels).
  const stored = typeof localStorage !== "undefined" ? localStorage.getItem("sidebar-expanded") : null;
  const [sidebarExpanded, setSidebarExpanded] = useState(stored === null ? true : stored === "true");

  // Close on click outside (mobile).
  useEffect(() => {
    const clickHandler = ({ target }) => {
      if (!sidebar.current || !sidebarOpen || sidebar.current.contains(target)) return;
      setSidebarOpen(false);
    };
    document.addEventListener("click", clickHandler);
    return () => document.removeEventListener("click", clickHandler);
  });

  // Close on Escape; move focus into the drawer when it opens on mobile.
  useEffect(() => {
    if (!sidebarOpen) return undefined;
    closeBtn.current && closeBtn.current.offsetParent && closeBtn.current.focus();
    const keyHandler = (e) => e.key === "Escape" && setSidebarOpen(false);
    document.addEventListener("keydown", keyHandler);
    return () => document.removeEventListener("keydown", keyHandler);
  }, [sidebarOpen, setSidebarOpen]);

  useEffect(() => {
    localStorage.setItem("sidebar-expanded", sidebarExpanded);
    document.body.classList.toggle("sidebar-expanded", sidebarExpanded);
  }, [sidebarExpanded]);

  const label = "text-sm font-medium ml-3 lg:opacity-0 lg:sidebar-expanded:opacity-100 2xl:opacity-100 duration-200";
  const groupTitle = "text-xs uppercase text-slate-500 font-semibold pl-3";

  return (
    <div className="min-w-fit">
      {/* Backdrop (mobile only) */}
      <div
        className={`fixed inset-0 bg-slate-900/30 z-40 lg:hidden transition-opacity duration-200 ${
          sidebarOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
        aria-hidden="true"
      />

      <nav
        id="sidebar"
        ref={sidebar}
        aria-label="App"
        className={`nf-panel flex lg:!flex flex-col fixed z-40 left-0 top-0 lg:sticky lg:translate-x-0 h-[100dvh] overflow-y-auto no-scrollbar w-64 lg:w-20 lg:sidebar-expanded:!w-64 2xl:!w-64 shrink-0 bg-white/90 p-4 transition-all duration-200 ease-in-out shadow-[6px_0_18px_-14px_rgba(15,23,42,0.2)] ${
          sidebarOpen ? "translate-x-0" : "-translate-x-64"
        } ${variant === "v2" ? "border-r border-slate-200" : "rounded-r-2xl border-r border-pink-100/70"}`}
      >
        {/* Header: close (mobile) + lockup */}
        <div className="flex items-center justify-between mb-8 pr-3 sm:px-2">
          <button
            ref={closeBtn}
            type="button"
            className="lg:hidden text-slate-500 hover:text-slate-700"
            onClick={() => setSidebarOpen(false)}
            aria-controls="sidebar"
            aria-expanded={sidebarOpen}
          >
            <span className="sr-only">Close menu</span>
            <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <path d="M10.7 18.7l1.4-1.4L7.8 13H20v-2H7.8l4.3-4.3-1.4-1.4L4 12z" />
            </svg>
          </button>
          <NavLink end to="/home" className="inline-flex items-center gap-2 text-slate-900" title="NotiFlow home">
            <img src={logo} alt="" className="w-10 h-10 shrink-0" width="40" height="40" />
            <span className="text-lg font-bold tracking-tight lg:hidden lg:sidebar-expanded:inline 2xl:inline">NotiFlow</span>
          </NavLink>
        </div>

        <div className="space-y-6">
          {NAV_GROUPS.map((g) => {
            const items = g.items.filter((it) => it.show !== false);
            if (!items.length) return null;
            return (
              <div key={g.label}>
                <h3 className={groupTitle}>
                  <span className="hidden lg:block lg:sidebar-expanded:hidden 2xl:hidden text-center w-6" aria-hidden="true">
                    •••
                  </span>
                  <span className="lg:hidden lg:sidebar-expanded:block 2xl:block">{g.label}</span>
                </h3>
                <ul className="mt-2">
                  {items.map((it) => (
                    <li key={it.to} className="mb-0.5 last:mb-0">
                      <NavLink
                        end={!!it.end}
                        to={it.to}
                        title={it.label}
                        onClick={() => setSidebarOpen(false)}
                        className={({ isActive }) => {
                          const active = isActive && !(it.exclude && pathname.startsWith(it.exclude));
                          return `flex items-center pl-4 pr-3 py-2 rounded-lg truncate transition-colors duration-150 ${
                            active ? "bg-pink-50 text-pink-700" : "text-slate-800 hover:bg-pink-50/60 hover:text-slate-950"
                          }`;
                        }}
                      >
                        {ICONS[it.icon]}
                        <span className={label}>{it.label}</span>
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        {/* Expand / collapse (lg only; 2xl is always expanded) */}
        <div className="pt-3 hidden lg:inline-flex 2xl:hidden justify-end mt-auto">
          <div className="w-12 pl-4 pr-3 py-2">
            <button
              type="button"
              className="text-slate-500 hover:text-slate-700"
              onClick={() => setSidebarExpanded(!sidebarExpanded)}
              aria-pressed={sidebarExpanded}
            >
              <span className="sr-only">Expand or collapse the menu</span>
              <svg className="shrink-0 fill-current sidebar-expanded:rotate-180" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M15 16a1 1 0 0 1-1-1V1a1 1 0 1 1 2 0v14a1 1 0 0 1-1 1ZM8.586 7H1a1 1 0 1 0 0 2h7.586l-2.793 2.793a1 1 0 1 0 1.414 1.414l4.5-4.5A.997.997 0 0 0 12 8.01M11.924 7.617a.997.997 0 0 0-.217-.324l-4.5-4.5a1 1 0 0 0-1.414 1.414L8.586 7M12 7.99a.996.996 0 0 0-.076-.373Z" />
              </svg>
            </button>
          </div>
        </div>
      </nav>
    </div>
  );
}

export default Sidebar;
