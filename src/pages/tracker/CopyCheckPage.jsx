import React from "react";
import { useAuth0 } from "@auth0/auth0-react";
import AppShell from "../../components/layout/AppShell";
import { LoadingState } from "../../components/ui/States";
import { btn } from "../../components/ui/tokens";
import CopyCheck from "../../components/tracker/CopyCheck";
import { TOOLS_PREVIEW } from "../../utils/trackerTools";
import { Link } from "react-router-dom";
import { TRACKER_BUY_URL } from "../../constants.js";

// /tracker/copy-check (VITE_FEATURE_COPY_CHECK): a tracker tool for signed-in tracker users.
export default function CopyCheckPage() {
  const { isAuthenticated, isLoading, loginWithRedirect, getAccessTokenSilently } = useAuth0();
  const signedIn = TOOLS_PREVIEW || isAuthenticated;

  return (
    <AppShell title="Copy check" path="/tracker/copy-check" width="max-w-4xl" className="space-y-6">
          <header className="space-y-2">
            {signedIn && (
              <Link to="/tracker" className={`${btn.link} text-sm`}>
                ← Back to your tracker
              </Link>
            )}
            <p className="text-sm font-semibold text-pink-700">Tracker</p>
            <h1 className="font-extrabold text-3xl sm:text-4xl text-slate-950">Copy check</h1>
            <p className="text-slate-700">
              Paste a draft push and pick a market. See how its length, offer, emoji and timing compare with what that
              market sends.
              {TOOLS_PREVIEW && <span className="ml-2 font-semibold text-amber-700">Local preview: sample numbers, no sign-in.</span>}
            </p>
          </header>
          {!TOOLS_PREVIEW && isLoading ? (
            <LoadingState />
          ) : signedIn ? (
            <CopyCheck getToken={getAccessTokenSilently} />
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white/90 p-4">
              <p className="text-sm text-slate-700">Copy check is part of the tracker. Sign in to check your own draft.</p>
              <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
                <button type="button"
                  onClick={() => loginWithRedirect({ appState: { returnTo: "/tracker/copy-check" } })}
                  className={btn.primary}>
                  Sign in
                </button>
                <a href={TRACKER_BUY_URL} className={btn.link}>
                  See the €99 market tracker →
                </a>
              </div>
            </div>
          )}
    </AppShell>
  );
}
