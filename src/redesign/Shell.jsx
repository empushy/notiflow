// The signed-in app shell of the redesign (artboard DashHome): left sidebar (logo, industry switcher, nav, reports,
// Ask NotiFlow), top bar (global search, account) and a page header (title, subtitle, filters, one primary action).
// Live theme only: white sidebar, slate-50 page, pink-700 for the active item.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useLocation, useSearchParams } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

import { openPalette } from "../components/layout/CommandPalette";
import usePageMeta from "../components/layout/usePageMeta";
import { btn } from "../components/ui/tokens";
import { RUN7_WEB, STRONGYES_WEB, TONE_HELD } from "../flags.js";
import { useGet } from "./ui.jsx";
import { ClientSwitcher, SignedOutIntro, VerifyEmailLine } from "./syui.jsx";

export const NAV = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/notifications", label: "Notifications" },
  { to: "/brands", label: "Brands" },
  { to: "/industries", label: "Industries" },
  { to: "/trends", label: "Trends" },
  // Mom-test (run 7): "Moments" read as jargon; the page is the year's key dates (Black Friday, Christmas...).
  { to: "/moments", label: STRONGYES_WEB ? "Key dates" : "Moments" },
  { to: "/explore/compare", label: "Compare" },
];
// Reports open the existing Explore views until each has its own page.
const ALL_REPORTS = [
  { to: "/explore", label: "Sending behaviour" },
  { to: "/explore/when", label: "Timing" },
  { to: "/explore/email", label: "Promotions" },
  { to: "/explore/tone", label: "Tone & triggers", tone: true },
  { to: "/tools/calendar", label: "Calendars" },
  { to: "/explore/rankings", label: "Benchmarks" },
];
// While tone is held (run 7 bug 5) the tone report is not listed; /explore/tone then opens the industry report, where
// the validated triggers are.
export const REPORTS = ALL_REPORTS.filter((r) => !(TONE_HELD && r.tone));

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

function SideLink({ to, children, small = false, onClick }) {
  return (
    <NavLink
      to={to}
      onClick={onClick}
      end={to === "/dashboard"}
      className={({ isActive }) =>
        `flex ${STRONGYES_WEB ? "min-h-[44px]" : "min-h-[40px]"} items-center rounded-lg px-3 text-sm ${small ? "text-slate-600" : "text-slate-700"} ${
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
  const initials = initialsOf(user);
  if (RUN7_WEB) return <AccountMenu initials={initials} email={user?.email || ""} />;
  return (
    <Link to="/settings/account" aria-label="Your account" className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-pink-100 text-sm font-bold text-pink-800">
      {initials}
    </Link>
  );
}

// Run 7 (bug 8): the redesign had no Sign out. The avatar opens Account, Plans & billing, API keys and Sign out.
function AccountMenu({ initials, email }) {
  const { logout } = useAuth0();
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  const button = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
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
  const row = "flex min-h-[44px] w-full items-center rounded-lg px-3 text-left text-sm font-medium text-slate-800 hover:bg-pink-50 hover:text-pink-800";
  return (
    <div ref={wrap} className="relative">
      <button
        ref={button}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls="nf-account-menu"
        aria-label={`Account menu, ${initials}`}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-pink-100 text-sm font-bold text-pink-800 hover:ring-2 hover:ring-pink-300"
      >
        {initials}
      </button>
      {open ? (
        <div id="nf-account-menu" className="absolute right-0 top-full z-50 mt-2 w-64 max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
          {email ? <p className="truncate px-3 pb-2 pt-1 text-xs text-slate-600">{email}</p> : null}
          <ul>
            {ACCOUNT_LINKS.map((l) => (
              <li key={l.to}><Link to={l.to} className={row} onClick={() => setOpen(false)}>{l.label}</Link></li>
            ))}
            <li className="mt-1 border-t border-slate-100 pt-1">
              <button type="button" className={row} onClick={() => logout({ logoutParams: { returnTo: window.location.origin } })}>Sign out</button>
            </li>
          </ul>
        </div>
      ) : null}
    </div>
  );
}

export const ACCOUNT_LINKS = [
  { to: "/settings/account", label: "Account" },
  { to: "/settings/billing", label: "Plans & billing" },
  { to: "/settings/api-keys", label: "API keys" },
];

// "Eve Green" / "eve.green@x.ie" -> "EG"
export function initialsOf(user) {
  return (user?.name || user?.email || "?").split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((s) => s[0].toUpperCase()).join("");
}

function Brand({ q, onNavigate }) {
  const { isAuthenticated } = useAuth0();
  const home = STRONGYES_WEB && !isAuthenticated ? "/" : `/dashboard${q}`;
  return (
    <Link to={home} onClick={onNavigate} aria-label={STRONGYES_WEB ? (isAuthenticated ? "NotiFlow dashboard" : "NotiFlow home") : undefined} className="mb-5 flex items-center gap-2 px-2">
      <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-pink-700 text-sm font-extrabold text-white">N</span>
      <span className="text-lg font-extrabold tracking-tight text-slate-950">NotiFlow</span>
    </Link>
  );
}

// Sidebar contents, shared by the desktop sidebar and the phone / tablet drawer (run 7 bug 7: below 1024 px only five
// tabs were reachable; the industry switch, Moments, Compare, the reports and Ask NotiFlow were not).
function NavBody({ industry, q, onNavigate, suffix = "" }) {
  return (
    <>
      <IndustrySwitch industry={industry} />
      <nav className="mt-4 space-y-0.5" aria-label={`Main${suffix}`}>
        {NAV.map((n) => (
          <SideLink key={n.to} onClick={onNavigate} to={n.to.startsWith("/explore") || n.to.startsWith("/tools") ? n.to : `${n.to}${q}`}>{n.label}</SideLink>
        ))}
      </nav>
      <p className="mt-6 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-500">Reports</p>
      <nav className="mt-1 space-y-0.5" aria-label={`Reports${suffix}`}>
        {REPORTS.map((r) => (
          <SideLink key={r.label} onClick={onNavigate} to={r.to} small>{r.label}</SideLink>
        ))}
      </nav>
      <button
        type="button"
        onClick={() => {
          onNavigate?.();
          openPalette();
        }}
        className="mt-6 flex min-h-[44px] items-center gap-2 rounded-xl border border-pink-200 bg-pink-50 px-3 text-sm font-semibold text-pink-800 hover:border-pink-700 lg:mt-auto"
      >
        <span aria-hidden="true">{"\u2726"}</span> {STRONGYES_WEB ? "Search brands and pages" : RUN7_WEB ? "Search NotiFlow" : "Ask NotiFlow"}
      </button>
    </>
  );
}

function Drawer({ open, onClose, industry, q }) {
  const sheet = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    sheet.current?.querySelector("button, a, select")?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
      <button type="button" aria-label="Close menu" tabIndex={-1} className="absolute inset-0 h-full w-full cursor-default bg-slate-900/40" onClick={onClose} />
      <div ref={sheet} className="absolute inset-y-0 left-0 flex w-[min(300px,86vw)] flex-col overflow-y-auto bg-white px-4 py-5 shadow-xl">
        <div className="flex items-start justify-between">
          <Brand q={q} onNavigate={onClose} />
          <button type="button" onClick={onClose} aria-label="Close menu" className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <NavBody industry={industry} q={q} onNavigate={onClose} suffix=" (menu)" />
      </div>
    </div>
  );
}

// The app chrome (sidebar, top bar, phone drawer) around any page: the redesign pages (Shell) and, with RUN7_WEB, the
// older app pages that still use AppShell (Compare, the reports, Watch, Settings), so a link never drops out of it.
export function AppChrome({ industry: industryProp, children }) {
  const own = useIndustry();
  const industry = industryProp || own;
  const [menu, setMenu] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setMenu(false), [pathname]);
  useEffect(() => {
    document.documentElement.classList.add("nf-app");
    return () => document.documentElement.classList.remove("nf-app");
  }, []);
  const q = industry.key ? `?industry=${industry.key}` : "";
  const closeMenu = useCallback(() => setMenu(false), []);
  return (
    <div className="min-h-screen bg-slate-50 font-inter text-slate-900">
      {RUN7_WEB ? (
        <a href="#nf-main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[60] focus:rounded-lg focus:bg-slate-900 focus:px-3 focus:py-2 focus:font-semibold focus:text-white">Skip to content</a>
      ) : null}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[232px] flex-col overflow-y-auto border-r border-slate-200 bg-white px-4 py-5 lg:flex" aria-label="App">
        <Brand q={q} />
        <NavBody industry={industry} q={q} />
      </aside>
      {RUN7_WEB ? <Drawer open={menu} onClose={closeMenu} industry={industry} q={q} /> : null}

      <div className="lg:pl-[232px]">
        <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-slate-200 bg-white/95 px-3 py-3 backdrop-blur sm:gap-3 sm:px-6">
          {RUN7_WEB ? (
            <button type="button" onClick={() => setMenu(true)} aria-label="Open menu" aria-expanded={menu} className="inline-flex h-11 w-11 flex-none items-center justify-center rounded-lg border border-slate-200 text-slate-800 hover:bg-slate-50 lg:hidden">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
            </button>
          ) : null}
          <Link to={`/dashboard${q}`} className={`h-9 w-9 flex-none items-center justify-center rounded-lg bg-pink-700 text-sm font-extrabold text-white lg:hidden ${RUN7_WEB ? "hidden sm:inline-flex" : "inline-flex"}`} aria-label="NotiFlow dashboard">N</Link>
          <button
            type="button"
            onClick={openPalette}
            className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-sm text-slate-600 hover:border-slate-400 sm:max-w-lg"
          >
            <svg className="flex-none" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <span className="truncate">{RUN7_WEB ? "Search brands and terms" : "Search brands, notifications, terms\u2026"}</span>
            <kbd className="ml-auto hidden rounded border border-slate-300 bg-white px-1.5 text-[11px] text-slate-500 sm:inline">Ctrl K</kbd>
          </button>
          {STRONGYES_WEB ? <ClientSwitcher /> : null}
          <div className="ml-auto flex-none"><Account /></div>
        </header>
        <SignedOutIntro />
        <VerifyEmailLine />
        {!RUN7_WEB ? (
          <nav className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-white px-3 lg:hidden" aria-label="Main (mobile)">
            {NAV.slice(0, 5).map((n) => (
              <NavLink key={n.to} to={`${n.to}${q}`} className={({ isActive }) => `inline-flex min-h-[44px] items-center whitespace-nowrap border-b-2 px-3 text-sm font-semibold ${isActive ? "border-pink-700 text-pink-800" : "border-transparent text-slate-700"}`}>
                {n.label}
              </NavLink>
            ))}
          </nav>
        ) : null}
        {children}
      </div>
    </div>
  );
}

export default function Shell({ title, subtitle, subtitleTip, actions, filters, industry: industryProp, children, meta }) {
  const own = useIndustry();
  const industry = industryProp || own;
  usePageMeta({ title: meta?.title || title, description: meta?.description || subtitle, path: meta?.path, noindex: meta?.noindex });
  return (
    <AppChrome industry={industry}>
      <main id="nf-main" tabIndex={-1} className="mx-auto max-w-[1200px] px-4 pb-16 pt-6 focus:outline-none sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{title}</h1>
            {subtitle ? <p className="mt-1 flex flex-wrap items-center gap-x-1 text-sm text-slate-600 max-sm:text-base"><span>{subtitle}</span>{subtitleTip || null}</p> : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {filters}
            {actions}
          </div>
        </div>
        {children}
      </main>
    </AppChrome>
  );
}

// A quiet filter pill (date range / channel) that states what the page shows; real controls where the API filters.
export function FilterPill({ children }) {
  return <span className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700">{children}</span>;
}
