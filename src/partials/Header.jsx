import React from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { Link, NavLink, useLocation } from "react-router-dom";
import BrandLockup from "../components/ui/BrandLockup";
import AccountMenu from "../components/layout/AccountMenu";
import SignUpFree from "../components/layout/SignUpFree";
import TabBar from "../components/layout/TabBar";
import { openPalette } from "../components/layout/CommandPalette";
import { Search } from "lucide-react";
import { btn } from "../components/ui/tokens";
import { MAIN_NAV, sectionOf } from "../nav.js";

// Site header for every page (decision 33, structure B).
// - Main nav = Watch · Explore · Check. Desktop: a row in this header, unless the page has the sidebar (`inApp`):
//   then the sidebar carries the nav, the lockup and the account menu, and this header is phones-only (2026-12-15:
//   a desktop bar holding just "Account" read as broken). Mobile: the bottom tab bar (TabBar), no drawer.
// - Right side: signed out, Pricing + Sign in + Sign up free (audit 2026-12-29 row 17; phones drop Pricing to fit,
//   it stays one tap away from the landing and every gate); signed in, the Account menu (plan, keys, Pricing, free tools, sign out).
function Header({ variant = "default", extraContent = null, inApp = false }) {
  const { isAuthenticated } = useAuth0();
  const { pathname } = useLocation();
  const current = sectionOf(pathname);

  const linkClass = (active) =>
    `inline-flex min-h-[44px] items-center font-medium rounded-lg px-3 py-2 transition-colors ${active ? "text-pink-700 bg-pink-50" : "text-slate-800 hover:bg-pink-50 hover:text-pink-700"}`;

  return (
    <>
      <header
        className={`sticky top-0 z-30 ${inApp ? "lg:hidden " : ""}before:absolute before:inset-0 before:-z-10 before:backdrop-blur-xl max-lg:before:bg-white/90 shadow-[0_8px_28px_-24px_rgba(15,23,42,0.45)] ${
          variant === "v2" || variant === "v3"
            ? "before:bg-white/86 after:absolute after:h-px after:inset-x-0 after:top-full after:bg-pink-200/80 after:-z-10"
            : "max-lg:shadow-sm lg:before:bg-white/72"
        }`}
      >
        <div className="px-4 sm:px-6 lg:px-10">
          <div className={`flex items-center justify-between h-16 gap-2 sm:gap-3 ${variant === "v2" || variant === "v3" ? "" : "lg:border-b border-pink-100"}`}>
            <BrandLockup to={isAuthenticated ? "/watch" : "/"} />

            <div className="flex items-center sm:gap-1">
              {extraContent ? <div className="hidden lg:flex items-center pr-3">{extraContent}</div> : null}
              {!inApp && (
                <nav aria-label="Main" className="hidden lg:flex items-center gap-1">
                  {MAIN_NAV.map((s) => (
                    // Link, not NavLink: NavLink drops aria-current unless the URL is under `to`, so /tools/* lost it on Check.
                    <Link key={s.to} to={s.to} className={linkClass(current?.to === s.to)} aria-current={current?.to === s.to ? "page" : undefined}>
                      {s.label}
                    </Link>
                  ))}
                </nav>
              )}
              <button
                type="button"
                onClick={openPalette}
                aria-haspopup="dialog"
                title="Search brands and pages (Ctrl K)"
                className="inline-flex h-11 w-10 sm:w-11 items-center justify-center rounded-lg text-slate-700 hover:bg-pink-50 hover:text-pink-700"
              >
                <Search className="h-5 w-5" aria-hidden="true" />
                <span className="sr-only">Search brands and pages</span>
              </button>
              {isAuthenticated ? (
                <div className="lg:pl-2">
                  <AccountMenu />
                </div>
              ) : (
                <>
                  <NavLink end to="/pricing" className={({ isActive }) => `${linkClass(isActive)} max-sm:hidden`}>
                    Pricing
                  </NavLink>
                  <NavLink end to="/auth" className={({ isActive }) => `${linkClass(isActive)} max-sm:px-2 max-sm:text-sm whitespace-nowrap`}>
                    Sign in
                  </NavLink>
                  <SignUpFree className={`${btn.nav} ml-1 whitespace-nowrap max-sm:px-2.5`}>
                    Sign up<span className="max-[379px]:hidden">&nbsp;free</span>
                  </SignUpFree>
                </>
              )}
            </div>
          </div>
        </div>
      </header>
      <TabBar />
    </>
  );
}

export default Header;
