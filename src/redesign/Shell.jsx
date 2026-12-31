// The signed-in app shell of the redesign (artboard DashHome): left sidebar (logo, industry switcher, nav, reports,
// Ask NotiFlow), top bar (global search, account) and a page header (title, subtitle, filters, one primary action).
// Live theme only: white sidebar, slate-50 page, pink-700 for the active item.
import React, { useEffect, useMemo } from "react";
import { Link, NavLink, useLocation, useSearchParams } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

import { openPalette } from "../components/layout/CommandPalette";
import usePageMeta from "../components/layout/usePageMeta";
import { btn } from "../components/ui/tokens";
import { useGet } from "./ui.jsx";

export const NAV = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/notifications", label: "Notifications" },
  { to: "/brands", label: "Brands" },
  { to: "/industries", label: "Industries" },
  { to: "/trends", label: "Trends" },
  { to: "/moments", label: "Moments" },
  { to: "/explore/compare", label: "Compare" },
];
// Reports open the existing Explore views until each has its own page.
export const REPORTS = [
  { to: "/explore", label: "Sending behaviour" },
  { to: "/explore/when", label: "Timing" },
  { to: "/explore/email", label: "Promotions" },
  { to: "/explore/tone", label: "Tone & triggers" },
  { to: "/tools/calendar", label: "Calendars" },
  { to: "/explore/rankings", label: "Benchmarks" },
];

const STORE = "nf.industry";
const DEFAULT_INDUSTRY = "retail";

// The industry in view: ?industry= first, then the last one picked, then Shopping & beauty. Live industries come from
// GET /web/explore/markets (push live). -> {key, label, list, set}
export function useIndustry() {
  const [params, setParams] = useSearchParams();
  const markets = useGet("/web/explore/markets");
  const list = useMemo(
    () => (markets.data?.markets || []).filter((m) => m.push?.live_data !== false && m.status === "live").map((m) => ({ key: m.key, label: m.label })),
    [markets.data],
  );
  // every market on the one list (also those with no live push figures yet: travel, finance), for "still building"
  const all = useMemo(() => (markets.data?.markets || []).map((m) => ({ key: m.key, label: m.label, status: m.status })), [markets.data]);
  let saved = "";
  try {
    saved = localStorage.getItem(STORE) || "";
  } catch {
    saved = "";
  }
  const asked = (params.get("industry") || saved || DEFAULT_INDUSTRY).toLowerCase();
  const hit = list.find((m) => m.key === asked) || list.find((m) => m.key === DEFAULT_INDUSTRY) || list[0];
  const key = hit?.key || asked;
  const set = (k) => {
    try {
      localStorage.setItem(STORE, k);
    } catch {
      /* private mode */
    }
    const next = new URLSearchParams(params);
    next.set("industry", k);
    setParams(next, { replace: true });
  };
  return { key, label: hit?.label || "", list, all, set, loading: markets.loading };
}

function SideLink({ to, children, small = false }) {
  return (
    <NavLink
      to={to}
      end={to === "/dashboard"}
      className={({ isActive }) =>
        `flex min-h-[40px] items-center rounded-lg px-3 text-sm ${small ? "text-slate-600" : "text-slate-700"} ${
          isActive ? "bg-pink-50 font-semibold text-pink-800" : "font-medium hover:bg-slate-50 hover:text-slate-950"
        }`
      }
    >
      {children}
    </NavLink>
  );
}

function IndustrySwitch({ industry }) {
  if (!industry.list.length) return <div className="h-10 rounded-lg bg-slate-100" aria-hidden="true" />;
  return (
    <label className="block">
      <span className="sr-only">Industry</span>
      <select
        value={industry.key}
        onChange={(e) => industry.set(e.target.value)}
        className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-3 pr-8 text-sm font-semibold text-slate-900 focus:border-pink-700 focus:ring-pink-700"
      >
        {industry.list.map((m) => (
          <option key={m.key} value={m.key}>{m.label}</option>
        ))}
      </select>
    </label>
  );
}

function Account() {
  const { isAuthenticated, user } = useAuth0();
  const { pathname, search } = useLocation();
  if (!isAuthenticated)
    return (
      <Link to={`/auth?next=${encodeURIComponent(pathname + search)}`} className={btn.nav}>Sign in</Link>
    );
  const initials = (user?.name || user?.email || "?").split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((s) => s[0].toUpperCase()).join("");
  return (
    <Link to="/settings/account" aria-label="Your account" className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-pink-100 text-sm font-bold text-pink-800">
      {initials}
    </Link>
  );
}

export default function Shell({ title, subtitle, actions, filters, industry: industryProp, children, meta }) {
  const own = useIndustry();
  const industry = industryProp || own;
  usePageMeta({ title: meta?.title || title, description: meta?.description || subtitle, path: meta?.path, noindex: meta?.noindex });
  useEffect(() => {
    document.documentElement.classList.add("nf-app");
    return () => document.documentElement.classList.remove("nf-app");
  }, []);
  const q = industry.key ? `?industry=${industry.key}` : "";
  return (
    <div className="min-h-screen bg-slate-50 font-inter text-slate-900">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[232px] flex-col border-r border-slate-200 bg-white px-4 py-5 lg:flex" aria-label="App">
        <Link to={`/dashboard${q}`} className="mb-5 flex items-center gap-2 px-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-pink-700 text-sm font-extrabold text-white">N</span>
          <span className="text-lg font-extrabold tracking-tight text-slate-950">NotiFlow</span>
        </Link>
        <IndustrySwitch industry={industry} />
        <nav className="mt-4 space-y-0.5" aria-label="Main">
          {NAV.map((n) => (
            <SideLink key={n.to} to={n.to.startsWith("/explore") || n.to.startsWith("/tools") ? n.to : `${n.to}${q}`}>{n.label}</SideLink>
          ))}
        </nav>
        <p className="mt-6 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-500">Reports</p>
        <nav className="mt-1 space-y-0.5" aria-label="Reports">
          {REPORTS.map((r) => (
            <SideLink key={r.label} to={r.to} small>{r.label}</SideLink>
          ))}
        </nav>
        <button type="button" onClick={openPalette} className="mt-auto flex min-h-[44px] items-center gap-2 rounded-xl border border-pink-200 bg-pink-50 px-3 text-sm font-semibold text-pink-800 hover:border-pink-700">
          <span aria-hidden="true">{"\u2726"}</span> Ask NotiFlow
        </button>
      </aside>

      <div className="lg:pl-[232px]">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
          <Link to={`/dashboard${q}`} className="inline-flex h-9 w-9 flex-none items-center justify-center rounded-lg bg-pink-700 text-sm font-extrabold text-white lg:hidden" aria-label="NotiFlow dashboard">N</Link>
          <button
            type="button"
            onClick={openPalette}
            className="flex min-h-[44px] flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-sm text-slate-600 hover:border-slate-400 sm:max-w-lg"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <span className="truncate">Search brands, notifications, terms…</span>
            <kbd className="ml-auto hidden rounded border border-slate-300 bg-white px-1.5 text-[11px] text-slate-500 sm:inline">Ctrl K</kbd>
          </button>
          <div className="ml-auto"><Account /></div>
        </header>
        <nav className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-white px-3 lg:hidden" aria-label="Main (mobile)">
          {NAV.slice(0, 5).map((n) => (
            <NavLink key={n.to} to={`${n.to}${q}`} className={({ isActive }) => `inline-flex min-h-[44px] items-center whitespace-nowrap border-b-2 px-3 text-sm font-semibold ${isActive ? "border-pink-700 text-pink-800" : "border-transparent text-slate-700"}`}>
              {n.label}
            </NavLink>
          ))}
        </nav>

        <main className="mx-auto max-w-[1200px] px-4 pb-16 pt-6 sm:px-6">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{title}</h1>
              {subtitle ? <p className="mt-1 text-sm text-slate-600 max-sm:text-base">{subtitle}</p> : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {filters}
              {actions}
            </div>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}

// A quiet filter pill (date range / channel) that states what the page shows; real controls where the API filters.
export function FilterPill({ children }) {
  return <span className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700">{children}</span>;
}
