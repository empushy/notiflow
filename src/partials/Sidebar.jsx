import React, { useEffect, useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { Link, useLocation } from "react-router-dom";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import logo from "../images/empushy_logo_3.png";
import { activeNavItem, navGroups, withKeptFilters } from "../nav.js";
import { SIDEBAR_ICONS } from "../components/layout/navIcons.jsx";
import AccountMenu from "../components/layout/AccountMenu";
import SignUpFree from "../components/layout/SignUpFree";
import { PaletteButton } from "../components/layout/CommandPalette";
import { LockIcon } from "../components/explore/SignUpGate";
import { CAMPAIGN_INSIGHTS, EMAIL_INSIGHTS, TRACKER } from "../flags.js";
import useTrendLive from "../components/explore/useTrendLive";

// Desktop navigation (rendered by AppShell, lg and up). Kieran 2026-12-15: "the menu on the left is terrible".
// A plain app sidebar: fixed 240 px, flush to the edge, the product lockup at the top, one line per page with an icon
// under three quiet group labels, one current row, and the account (plan, keys, settings, sign out) at the foot.
// It collapses to a 64 px icon rail (remembered per browser); in the rail every row keeps its label as a tooltip and
// for screen readers. The row hints are tooltips, not a second line. Mobile keeps the bottom tab bar.
const KEY = "nf.sidebar.collapsed";

function useCollapsed() {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(KEY) === "1";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      window.localStorage.setItem(KEY, collapsed ? "1" : "0");
    } catch {
      /* private mode: not remembered */
    }
  }, [collapsed]);
  return [collapsed, setCollapsed];
}

function Sidebar() {
  const { pathname, search } = useLocation();
  const { isAuthenticated, isLoading } = useAuth0();
  const [collapsed, setCollapsed] = useCollapsed();
  const live = useTrendLive();   // Trending / Mentions only once the API serves a build
  // Email senders is an allowlist-only admin page (2026-12-28: on by default): reachable by URL, never in the nav.
  const groups = navGroups({ CAMPAIGN_INSIGHTS, EMAIL_INSIGHTS, EMAIL_SENDERS: false, TRACKER, TRENDING: live.trending, MENTIONS: live.mentions });
  const current = activeNavItem(groups, pathname);
  const Toggle = collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <div className="hidden lg:block shrink-0">
      <nav
        id="sidebar"
        aria-label="Main"
        className={`sticky top-0 flex h-[100dvh] flex-col border-r border-slate-200 bg-white transition-[width] duration-150 ${collapsed ? "w-16" : "w-60"}`}
      >
        <div className={`flex h-16 shrink-0 items-center ${collapsed ? "justify-center px-2" : "justify-between pl-5 pr-3"}`}>
          <Link to="/watch" className="inline-flex items-center gap-2.5 text-slate-900" title="NotiFlow">
            <img src={logo} alt="" className="h-7 w-7 shrink-0" width="28" height="28" />
            <span className={collapsed ? "sr-only" : "text-[17px] font-bold tracking-tight"}>NotiFlow</span>
          </Link>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-expanded="true"
              aria-controls="sidebar"
              title="Collapse sidebar"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <Toggle className="h-[18px] w-[18px]" aria-hidden="true" />
              <span className="sr-only">Collapse sidebar</span>
            </button>
          )}
        </div>

        <div className={`flex-1 overflow-y-auto no-scrollbar pb-4 ${collapsed ? "px-2" : "px-3"}`}>
          {collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-expanded="false"
              aria-controls="sidebar"
              title="Expand sidebar"
              className="mb-2 flex h-9 w-full items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <Toggle className="h-[18px] w-[18px]" aria-hidden="true" />
              <span className="sr-only">Expand sidebar</span>
            </button>
          )}
          <PaletteButton compact={collapsed} className="mb-3" />
          {groups.map((g, gi) => (
            <div key={g.label} className={gi ? "mt-5" : "mt-1"}>
              {collapsed ? (
                gi ? <div className="mx-2 mb-3 border-t border-slate-200" aria-hidden="true" /> : null
              ) : (
                <p className="px-2 pb-1.5 text-xs font-medium text-slate-500">{g.label}</p>
              )}
              <ul className="space-y-0.5">
                {g.items.map((it) => {
                  const on = current === it.to;
                  const locked = it.account && !isAuthenticated && !isLoading;
                  return (
                    <li key={it.to}>
                      <Link
                        to={withKeptFilters(it.to, search, it.filters)}
                        aria-current={on ? "page" : undefined}
                        title={collapsed ? `${it.label}: ${it.hint}` : it.hint}
                        className={`flex h-9 items-center gap-3 rounded-md text-sm font-medium transition-colors ${
                          collapsed ? "justify-center" : "px-2.5"
                        } ${on ? "bg-pink-50 text-pink-800" : "text-slate-700 hover:bg-slate-100 hover:text-slate-950"}`}
                      >
                        <span className={on ? "text-pink-700" : "text-slate-500"}>{SIDEBAR_ICONS[it.icon]}</span>
                        <span className={collapsed ? "sr-only" : "truncate"}>{it.label}</span>
                        {locked && !collapsed ? <LockIcon className="ml-auto h-3.5 w-3.5 text-slate-500" /> : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        <div className={`shrink-0 border-t border-slate-200 ${collapsed ? "p-2" : "p-3"}`}>
          {isAuthenticated ? (
            <AccountMenu variant="sidebar" collapsed={collapsed} />
          ) : (
            <div className="space-y-1.5">
              {/* audit 2026-12-29 row 17: the free account offered next to Sign in */}
              {!collapsed && (
                <SignUpFree className="flex h-9 w-full items-center justify-center rounded-md border border-slate-300 px-3 text-sm font-semibold text-slate-900 hover:bg-slate-50" />
              )}
              <Link
                to="/auth"
                title="Sign in"
                className={`flex h-9 items-center justify-center rounded-md text-sm font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-950 ${collapsed ? "border border-slate-300 px-0" : "px-3"}`}
              >
                {collapsed ? <span className="text-xs">In</span> : "Sign in"}
              </Link>
            </div>
          )}
        </div>
      </nav>
    </div>
  );
}

export default Sidebar;
