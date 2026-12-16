import React from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { Link, useLocation } from "react-router-dom";
import logo from "../images/empushy_logo_3.png";
import { activeNavItem, navGroups } from "../nav.js";
import { NAV_ICONS } from "../components/layout/navIcons.jsx";
import { LockIcon } from "../components/explore/SignUpGate";
import { CAMPAIGN_INSIGHTS, EMAIL_INSIGHTS, EMAIL_SENDERS, METHODOLOGY } from "../flags.js";

// Desktop navigation (rendered by AppShell, lg and up). Kieran 2026-12-14: the old three icons plus Explore's pill
// row did not say where anything was. Now every page is listed once, grouped by job (Watch, Explore, Tools,
// Account), each row with a one-line hint and one clear current row (pink bar + aria-current). Always expanded:
// the labels are the point. Plain Links: the current row is ours (activeNavItem), not NavLink's own match.
// On mobile the bottom tab bar keeps the three sections and Explore shows its own tabs.
function Sidebar() {
  const { pathname } = useLocation();
  const { isAuthenticated } = useAuth0();
  const groups = navGroups({ CAMPAIGN_INSIGHTS, EMAIL_INSIGHTS, EMAIL_SENDERS, METHODOLOGY }).filter((g) => isAuthenticated || g.label !== "Account");
  const current = activeNavItem(groups, pathname);

  return (
    <div className="hidden lg:block min-w-fit">
      <nav
        id="sidebar"
        aria-label="Main"
        className="nf-panel sticky top-0 flex h-[100dvh] w-64 shrink-0 flex-col overflow-y-auto no-scrollbar rounded-r-2xl border-r border-pink-100/70 bg-white/95 px-3 py-4 shadow-[6px_0_18px_-14px_rgba(15,23,42,0.2)]"
      >
        <Link to="/watch" className="mb-5 inline-flex items-center gap-2 px-2 text-slate-900" title="NotiFlow">
          <img src={logo} alt="" className="h-9 w-9 shrink-0" width="36" height="36" />
          <span className="text-lg font-bold tracking-tight">NotiFlow</span>
        </Link>

        {groups.map((g) => (
          <div key={g.label} className="mb-4">
            <p className="flex items-center gap-2 px-2 pb-1 text-xs font-bold uppercase tracking-wider text-slate-600">
              {NAV_ICONS[g.label] ? <span className="[&>svg]:h-4 [&>svg]:w-4">{NAV_ICONS[g.label]}</span> : null}
              {g.label}
            </p>
            <ul className="space-y-0.5">
              {g.items.map((it) => {
                const on = current === it.to;
                const locked = it.account && !isAuthenticated;
                return (
                  <li key={it.to}>
                    <Link
                      to={it.to}
                      aria-current={on ? "page" : undefined}
                      className={`block rounded-lg border-l-[3px] py-1.5 pl-3 pr-2 transition-colors ${
                        on ? "border-pink-700 bg-pink-50" : "border-transparent hover:bg-slate-50"
                      }`}
                    >
                      <span className={`flex items-center gap-1.5 text-sm font-semibold ${on ? "text-pink-800" : "text-slate-900"}`}>
                        {it.label}
                        {locked ? <LockIcon className="h-3.5 w-3.5 text-slate-600" /> : null}
                      </span>
                      {it.hint ? <span className="block text-xs leading-snug text-slate-600">{it.hint}</span> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );
}

export default Sidebar;
