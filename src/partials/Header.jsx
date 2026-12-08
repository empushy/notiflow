import React, { useEffect, useRef, useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { NavLink } from "react-router-dom";
import BrandLockup from "../components/ui/BrandLockup";
import { btn } from "../components/ui/tokens";
import { METHODOLOGY, WATCHLIST } from "../flags.js";
import { BLOG_URL } from "../constants.js";

// Site header for every page.
// - Inside AppShell (signed in) it gets sidebarOpen/setSidebarOpen: the mobile menu button opens the sidebar.
// - Everywhere else the mobile button opens the header's own drawer with the same links as the desktop row.
function Header({ variant = "default", extraContent = null, sidebarOpen = false, setSidebarOpen }) {
  const { isAuthenticated, logout } = useAuth0();
  const [menuOpen, setMenuOpen] = useState(false);
  const usesSidebar = typeof setSidebarOpen === "function";
  const openBtn = useRef(null);
  const closeBtn = useRef(null);

  // Drawer: Escape closes it, focus moves into it on open and back to the menu button on close.
  useEffect(() => {
    if (!menuOpen) return undefined;
    closeBtn.current && closeBtn.current.focus();
    const onKey = (e) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      openBtn.current && openBtn.current.focus();
    };
  }, [menuOpen]);

  const close = () => setMenuOpen(false);
  const linkClass = ({ isActive } = {}) =>
    `font-medium rounded-lg px-3 py-2 transition-colors ${isActive ? "text-pink-700 bg-pink-50" : "text-slate-800 hover:bg-pink-50 hover:text-pink-700"}`;
  const drawerLinkClass = ({ isActive } = {}) => `${linkClass({ isActive })} w-full min-h-[48px] flex items-center`;

  const doLogout = () => logout({ logoutParams: { returnTo: window.location.origin } });

  const links = (cls) =>
    isAuthenticated ? (
      <>
        <NavLink end to="/home" className={cls} onClick={close}>
          Home
        </NavLink>
        {WATCHLIST && (
          <NavLink to="/watchlist" className={cls} onClick={close}>
            Watchlist
          </NavLink>
        )}
        <NavLink end to="/pricing" className={cls} onClick={close}>
          Pricing
        </NavLink>
        <NavLink to="/tools" className={cls} onClick={close}>
          Free tools
        </NavLink>
      </>
    ) : (
      <>
        <NavLink end to="/about" className={cls} onClick={close}>
          About
        </NavLink>
        <NavLink end to="/pricing" className={cls} onClick={close}>
          Pricing
        </NavLink>
        <NavLink to="/tools" className={cls} onClick={close}>
          Free tools
        </NavLink>
        {METHODOLOGY && (
          <NavLink end to="/methodology" className={cls} onClick={close}>
            Methodology
          </NavLink>
        )}
        <a target="_blank" rel="noopener noreferrer" href={BLOG_URL} className={cls()} onClick={close}>
          Blog
        </a>
      </>
    );

  const account = (extra = "") =>
    isAuthenticated ? (
      <button type="button" className={`${linkClass()} ${extra}`} onClick={doLogout}>
        Log out
      </button>
    ) : (
      <NavLink end to="/auth" className={`${btn.nav} ${extra}`} onClick={close}>
        Sign in
      </NavLink>
    );

  const onMenuButton = (e) => {
    if (usesSidebar) {
      e.stopPropagation(); // the sidebar closes on any click outside it, this one included
      setSidebarOpen(!sidebarOpen);
    } else {
      setMenuOpen(true);
    }
  };

  return (
    <header
      className={`sticky top-0 z-30 before:absolute before:inset-0 before:-z-10 before:backdrop-blur-xl max-lg:before:bg-white/90 shadow-[0_8px_28px_-24px_rgba(15,23,42,0.45)] ${
        variant === "v2" || variant === "v3"
          ? "before:bg-white/86 after:absolute after:h-px after:inset-x-0 after:top-full after:bg-pink-200/80 after:-z-10"
          : "max-lg:shadow-sm lg:before:bg-white/72"
      }`}
    >
      <div className="px-6 lg:px-10">
        <div className={`flex items-center justify-between h-16 gap-3 ${variant === "v2" || variant === "v3" ? "" : "lg:border-b border-pink-100"}`}>
          <div className="flex items-center gap-2">
            <button
              ref={openBtn}
              type="button"
              className="lg:hidden flex items-center justify-center w-11 h-11 -ml-2 rounded-lg text-slate-900 hover:bg-pink-50"
              aria-label={usesSidebar ? (sidebarOpen ? "Close menu" : "Open menu") : "Open menu"}
              aria-controls={usesSidebar ? "sidebar" : "site-menu"}
              aria-expanded={usesSidebar ? sidebarOpen : menuOpen}
              onClick={onMenuButton}
            >
              <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            {/* Inside AppShell the sidebar carries the lockup on desktop. */}
            <BrandLockup to={isAuthenticated ? "/home" : "/"} className={usesSidebar ? "lg:hidden" : ""} />
          </div>

          <div className="flex items-center gap-1">
            {extraContent ? <div className="hidden lg:flex items-center pr-3">{extraContent}</div> : null}
            <nav aria-label="Main" className="hidden lg:flex items-center gap-1">
              {links(linkClass)}
            </nav>
            <div className="hidden lg:flex items-center pl-2">{account()}</div>
            {/* Mobile: the account action stays visible next to the menu. */}
            <div className="lg:hidden">{account()}</div>
          </div>
        </div>
      </div>

      {!usesSidebar && (
        <>
          <div
            id="site-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className={`fixed inset-y-0 left-0 z-40 w-full max-w-xs bg-white shadow-xl transform transition-transform duration-200 ease-in-out lg:hidden ${
              menuOpen ? "translate-x-0" : "-translate-x-full invisible"
            }`}
          >
            <div className="flex items-center justify-between px-4 h-16 border-b border-pink-100">
              <BrandLockup to={isAuthenticated ? "/home" : "/"} onClick={close} />
              <button
                ref={closeBtn}
                type="button"
                className="flex items-center justify-center w-11 h-11 rounded-lg text-slate-700 hover:bg-pink-50"
                aria-label="Close menu"
                onClick={close}
              >
                <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <nav aria-label="Main" className="flex flex-col items-stretch px-3 py-4 gap-1">
              {links(drawerLinkClass)}
            </nav>
          </div>
          {menuOpen && <div className="fixed inset-0 z-30 bg-slate-900/30 lg:hidden" aria-hidden="true" onClick={close} />}
        </>
      )}
    </header>
  );
}

export default Header;
