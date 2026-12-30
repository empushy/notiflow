import React, { Suspense, lazy, useEffect } from "react";
import { Routes, Route, useLocation, useParams, Navigate, Outlet } from "react-router-dom";
import { movedTarget } from "./nav.js";

import "./css/style.css";

import PageViews from "./analytics/PageViews";
import CookieConsent from "./analytics/CookieConsent";
import ProtectedRoute from "./components/ProtectedRoute";
import CommandPalette from "./components/layout/CommandPalette";
import { RouteFallback } from "./components/ui/States";
import { COOKIE_CONSENT, IS_DEV } from "./flags.js";
import { MOVED_ROUTES, PARAM_REDIRECTS, REDIRECTS, ROUTES, SETTINGS_ROUTES } from "./routes.jsx";

const PageNotFound = lazy(() => import("./pages/utility/PageNotFound"));

// Dev-only: ?preview=1 opens a `preview` route signed out with synthetic data. Production builds always sign in.
function Guard({ route, children }) {
  if (!route.auth) return children;
  if (route.preview && IS_DEV && new URLSearchParams(window.location.search).get("preview")) return children;
  return <ProtectedRoute>{children}</ProtectedRoute>;
}

// Decision 33: an old URL lands on its new home, keeping its query (and /watchlist/:slug -> /watch/:slug).
function Moved() {
  const { pathname, search, hash } = useLocation();
  return <Navigate to={(movedTarget(pathname.replace(/\/+$/, "") || "/", search) || "/watch") + hash} replace />;
}

// A redirect that keeps its path parameters (routes.jsx PARAM_REDIRECTS), plus the query and hash.
function ParamRedirect({ to }) {
  const params = useParams();
  const { search, hash } = useLocation();
  return <Navigate to={to(params) + search + hash} replace />;
}

function App() {
  const location = useLocation();

  useEffect(() => {
    document.querySelector("html").style.scrollBehavior = "auto";
    window.scroll({ top: 0 });
    document.querySelector("html").style.scrollBehavior = "";
  }, [location.pathname]); // triggered on route change

  return (
    <div className="empushy-shell">
      {/* The animated background lives in the landing hero only (MINIMAL.md rule 7); every other page is plain. */}
      <div className="empushy-content">
        <PageViews />
        {COOKIE_CONSENT ? <CookieConsent /> : null}
        <CommandPalette />
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            {ROUTES.map((r) => (
              <Route
                key={r.path + (r.flag === undefined ? "" : String(r.flag))}
                path={r.path}
                element={
                  <Guard route={r}>
                    <r.Page />
                  </Guard>
                }
              />
            ))}

            {/* Settings: one sign-in guard for every /settings/* page */}
            <Route
              path="/settings"
              element={
                <ProtectedRoute>
                  <Outlet />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="account" replace />} />
              {SETTINGS_ROUTES.map((r) => (
                <Route key={r.path} path={r.path} element={<r.Page />} />
              ))}
              <Route path="*" element={<Navigate to="/settings/account" replace />} />
            </Route>

            {MOVED_ROUTES.map((path) => (
              <Route key={path} path={path} element={<Moved />} />
            ))}
            {PARAM_REDIRECTS.map((r) => (
              <Route key={r.from} path={r.from} element={<ParamRedirect to={r.to} />} />
            ))}
            {REDIRECTS.map((r) => (
              <Route key={r.from} path={r.from} element={<Navigate to={r.to} replace />} />
            ))}

            <Route path="*" element={<PageNotFound />} />
          </Routes>
        </Suspense>
      </div>
    </div>
  );
}

export default App;
