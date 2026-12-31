// App layout (decision 33): desktop sidebar (Watch · Explore · Check) + header (Account menu) + main; mobile: header +
// bottom tab bar (the header renders it), with the page padded by the bar's height.
//   <AppShell title="Watch" description="..." path="/watch">...</AppShell>
// width: a max-w-* class for the padded content column, or "none" to put children straight into <main>
// (mainClassName then styles <main>). With the sidebar (2026-12-15) every page sits in the same column (APP_COLUMN:
// max-w-6xl, same left edge and top padding) so headings never jump between pages; `width` then only caps the page
// inside it, left-aligned. Signed out, the column is centred as before.
// Page meta comes from usePageMeta (app pages are noindex unless `index` is set). A signed-out visitor gets the
// header nav instead of the sidebar, and the footer.
import React from "react";
import { useAuth0 } from "@auth0/auth0-react";
import Header from "../../partials/Header";
import Footer from "../../partials/Footer";
import Sidebar from "../../partials/Sidebar";
import usePageMeta from "./usePageMeta";
import { useLocation } from "react-router-dom";
import { IS_DEV, RUN7_WEB, STRONGYES_WEB } from "../../flags.js";
import { WebFooter, WebHeader } from "../../redesign/WebShell.jsx";
import { AppChrome } from "../../redesign/Shell.jsx";

// Run 7 (bug 8): with the redesign on, the app pages that still use this layout (Compare, the reports, Watch, Check,
// Search, Settings) render inside the redesign's chrome, so a sidebar link never drops into the old UI. Signed out,
// pages outside these app paths keep the public header and footer.
export const APP_PREFIXES = ["/explore", "/watch", "/check", "/settings", "/search", "/tracker", "/campaign-insights", "/email"];
export function inAppChrome(pathname, signedIn) {
  if (!RUN7_WEB) return false;
  return signedIn || APP_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

// The signed-in page column (pages that pass width="none" use it for their own wrapper).
export const APP_COLUMN = "mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-10 lg:py-10";

export default function AppShell({
  title,
  description,
  path,
  width = "max-w-9xl",
  className = "",
  mainClassName = "",
  footer = false,
  forceSidebar = false,
  index = false,
  children,
}) {
  const { isAuthenticated } = useAuth0();
  const { pathname } = useLocation();
  usePageMeta({ title, description, path, noindex: !index });
  if (inAppChrome(pathname, isAuthenticated)) {
    return (
      <AppChrome>
        <main id="nf-main" tabIndex={-1} className={`grow focus:outline-none ${mainClassName}`}>
          {width === "none" ? children : (
            <div className="mx-auto w-full max-w-[1200px] px-4 pb-16 pt-6 sm:px-6">
              <div className={`w-full ${width} ${className}`}>{children}</div>
            </div>
          )}
        </main>
      </AppChrome>
    );
  }

  // Dev-only previews (?preview=1) render signed-out; show the sidebar there too so the layout can be reviewed.
  const preview = IS_DEV && typeof window !== "undefined" && new URLSearchParams(window.location.search).has("preview");
  const withSidebar = isAuthenticated || forceSidebar || preview;
  const withFooter = footer || !withSidebar;

  return (
    <div className="flex min-h-[100dvh]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:px-3 focus:py-2 focus:rounded-lg focus:bg-slate-900 focus:text-white focus:font-semibold"
      >
        Skip to content
      </a>
      {withSidebar && <Sidebar />}
      <div className="relative flex flex-col flex-1 min-w-0">
        {STRONGYES_WEB && !withSidebar ? <WebHeader /> : <Header inApp={withSidebar} />}
        <main id="main" tabIndex={-1} className={`grow focus:outline-none ${withFooter ? "" : "pb-16 lg:pb-0"} ${mainClassName}`}>
          {width === "none" ? (
            children
          ) : withSidebar ? (
            <div className={APP_COLUMN}>
              <div className={`w-full ${width} ${className}`}>{children}</div>
            </div>
          ) : (
            <div className={`px-4 sm:px-6 lg:px-8 py-8 w-full ${width} mx-auto ${className}`}>{children}</div>
          )}
        </main>
        {withFooter ? (STRONGYES_WEB && !withSidebar ? <WebFooter /> : <Footer />) : null}
      </div>
    </div>
  );
}
