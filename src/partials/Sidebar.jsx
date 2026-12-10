import React, { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import logo from "../images/empushy_logo_3.png";
import { MAIN_NAV, sectionOf } from "../nav.js";
import { NAV_ICONS } from "../components/layout/navIcons.jsx";

// Signed-in desktop navigation (rendered by AppShell, lg and up only): Watch · Explore · Check (decision 33).
// Account pages live in the header's Account menu; on mobile the bottom tab bar replaces this sidebar.
function Sidebar() {
  const { pathname } = useLocation();
  const current = sectionOf(pathname);

  // Expanded by default (first-time users see labels); the lg rail collapses to icons, 2xl is always expanded.
  const stored = typeof localStorage !== "undefined" ? localStorage.getItem("sidebar-expanded") : null;
  const [sidebarExpanded, setSidebarExpanded] = useState(stored === null ? true : stored === "true");

  useEffect(() => {
    localStorage.setItem("sidebar-expanded", sidebarExpanded);
    document.body.classList.toggle("sidebar-expanded", sidebarExpanded);
  }, [sidebarExpanded]);

  const label = "text-base font-medium ml-3 lg:hidden lg:sidebar-expanded:inline 2xl:!inline";

  return (
    <div className="hidden lg:block min-w-fit">
      <nav
        id="sidebar"
        aria-label="Main"
        className="nf-panel flex flex-col sticky top-0 h-[100dvh] overflow-y-auto no-scrollbar w-20 sidebar-expanded:!w-56 2xl:!w-56 shrink-0 bg-white/90 p-4 transition-all duration-200 ease-in-out shadow-[6px_0_18px_-14px_rgba(15,23,42,0.2)] rounded-r-2xl border-r border-pink-100/70"
      >
        <div className="flex items-center mb-8 px-2">
          <NavLink end to="/watch" className="inline-flex items-center gap-2 text-slate-900" title="NotiFlow">
            <img src={logo} alt="" className="w-10 h-10 shrink-0" width="40" height="40" />
            <span className="text-lg font-bold tracking-tight hidden sidebar-expanded:inline 2xl:!inline">NotiFlow</span>
          </NavLink>
        </div>

        <ul className="space-y-1">
          {MAIN_NAV.map((it) => {
            const active = current?.to === it.to;
            const cls = active ? "bg-pink-50 text-pink-700" : "text-slate-800 hover:bg-pink-50/60 hover:text-slate-950";
            return (
              <li key={it.to}>
                <NavLink
                  to={it.to}
                  title={it.label}
                  aria-current={active ? "page" : undefined}
                  className={"flex items-center px-3 py-2.5 rounded-lg truncate transition-colors duration-150 " + cls}
                >
                  {NAV_ICONS[it.label]}
                  <span className={label}>{it.label}</span>
                </NavLink>
              </li>
            );
          })}
        </ul>

        {/* Expand / collapse (lg only; 2xl is always expanded) */}
        <div className="pt-3 inline-flex 2xl:hidden justify-end mt-auto">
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
