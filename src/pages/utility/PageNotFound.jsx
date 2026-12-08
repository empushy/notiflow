import React from "react";
import { Link } from "react-router-dom";
import PublicShell from "../../components/layout/PublicShell";
import { btn, type } from "../../components/ui/tokens";

// Catch-all 404 (also catches the removed template URLs). Public layout, noindex.
function PageNotFound() {
  return (
    <PublicShell title="Page not found" noindex innerClassName="px-4 sm:px-6 lg:px-8 py-16 sm:py-24 text-center space-y-6">
      <h1 className={type.pageH1}>This page doesn't exist.</h1>
      <p className={type.lead}>It may have moved when we tidied up the dashboard.</p>
      <div className="flex flex-col sm:flex-row gap-3 justify-center">
        <Link to="/pricing" className={btn.primary}>
          Market tracker
        </Link>
        <Link to="/tools" className={btn.secondary}>
          Free tools
        </Link>
        <Link to="/" className={btn.secondary}>
          Go to the NotiFlow home
        </Link>
      </div>
    </PublicShell>
  );
}

export default PageNotFound;
