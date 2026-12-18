// Mobile bottom tab bar: Watch · Explore · Check (decision 33). Below lg only; every page pads its bottom by the
// bar's height (shells add pb-16 lg:pb-0), so the bar never covers content. 3 tabs fit any phone width.
import React from "react";
import { Link, useLocation } from "react-router-dom";
import { MAIN_NAV, sectionOf } from "../../nav.js";
import { NAV_ICONS } from "./navIcons.jsx";

export default function TabBar() {
  const { pathname } = useLocation();
  const current = sectionOf(pathname);
  return (
    <nav
      aria-label="Sections"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="mx-auto grid h-16 max-w-md grid-cols-3">
        {MAIN_NAV.map((s) => {
          const active = current?.to === s.to;
          return (
            <li key={s.to}>
              {/* Link, not NavLink: NavLink drops aria-current on /tools/* (Check) */}
              <Link
                to={s.to}
                aria-current={active ? "page" : undefined}
                className={`flex h-full flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
                  active ? "text-pink-700" : "text-slate-700 hover:text-slate-950"
                }`}
              >
                {NAV_ICONS[s.label]}
                {s.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
