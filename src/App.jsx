import React, { Suspense, lazy, useEffect } from "react";
import { Routes, Route, useLocation, Navigate, Outlet } from "react-router-dom";

import "./css/style.css";

import PageViews from "./analytics/PageViews";
import ProtectedRoute from "./components/ProtectedRoute";
import EmpushyBackground from "./components/EmpushyBackground";
import { RouteFallback } from "./components/ui/States";
import { IS_DEV } from "./flags.js";
import { MUTED_PREFIXES, REDIRECTS, ROUTES, SETTINGS_ROUTES } from "./routes.jsx";

const PageNotFound = lazy(() => import("./pages/utility/PageNotFound"));

// Dev-only: ?preview=1 opens a `preview` route signed out with synthetic data. Production builds always sign in.
function Guard({ route, children }) {
  if (!route.auth) return children;
  if (route.preview && IS_DEV && new URLSearchParams(window.location.search).get("preview")) return children;
  return <ProtectedRoute>{children}</ProtectedRoute>;
}

function App() {
  const location = useLocation();
  const muteBackground = MUTED_PREFIXES.some((prefix) => location.pathname.startsWith(prefix));

  useEffect(() => {
    document.querySelector("html").style.scrollBehavior = "auto";
    window.scroll({ top: 0 });
    document.querySelector("html").style.scrollBehavior = "";
  }, [location.pathname]); // triggered on route change

  return (
    <div className="empushy-shell">
      <EmpushyBackground muted={muteBackground} />
      <div className="empushy-content">
        <PageViews />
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
