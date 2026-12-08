// Signed-in layout: sidebar (flag-gated nav) + header + main, normal document scroll.
//   <AppShell title="Brand Insights" description="..." path="/brand-insights">...</AppShell>
// width: a max-w-* class for the padded content column, or "none" to put children straight into <main>
// (mainClassName then styles <main>).
// Page meta comes from usePageMeta (signed-in pages are noindex). A signed-out visitor (for example a tracker gate)
// gets the header only, so they never see signed-in navigation.
import React, { useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import Header from "../../partials/Header";
import Footer from "../../partials/Footer";
import Sidebar from "../../partials/Sidebar";
import usePageMeta from "./usePageMeta";
import { IS_DEV } from "../../flags.js";

export default function AppShell({
  title,
  description,
  path,
  width = "max-w-9xl",
  className = "",
  mainClassName = "",
  footer = false,
  forceSidebar = false,
  children,
}) {
  const { isAuthenticated } = useAuth0();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  usePageMeta({ title, description, path, noindex: true });

  // Dev-only previews (?preview=1) render signed-out; show the sidebar there too so the layout can be reviewed.
  const preview = IS_DEV && typeof window !== "undefined" && new URLSearchParams(window.location.search).has("preview");
  const withSidebar = isAuthenticated || forceSidebar || preview;

  return (
    <div className="flex min-h-[100dvh]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:px-3 focus:py-2 focus:rounded-lg focus:bg-slate-900 focus:text-white focus:font-semibold"
      >
        Skip to content
      </a>
      {withSidebar && <Sidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />}
      <div className="relative flex flex-col flex-1 min-w-0">
        {withSidebar ? <Header sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} /> : <Header />}
        <main id="main" tabIndex={-1} className={`grow focus:outline-none ${mainClassName}`}>
          {width === "none" ? children : <div className={`px-4 sm:px-6 lg:px-8 py-8 w-full ${width} mx-auto ${className}`}>{children}</div>}
        </main>
        {footer || !withSidebar ? <Footer /> : null}
      </div>
    </div>
  );
}
