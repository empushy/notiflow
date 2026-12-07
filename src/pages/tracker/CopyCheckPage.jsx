import React, { useEffect } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import Header from "../../partials/Header";
import CopyCheck from "../../components/tracker/CopyCheck";
import { TOOLS_PREVIEW } from "../../utils/trackerTools";

// /tracker/copy-check (VITE_FEATURE_COPY_CHECK): a tracker tool for signed-in tracker users.
export default function CopyCheckPage() {
  const { isAuthenticated, isLoading, loginWithRedirect, getAccessTokenSilently } = useAuth0();
  useEffect(() => {
    document.title = "Copy check | NotiFlow";
  }, []);
  const signedIn = TOOLS_PREVIEW || isAuthenticated;

  return (
    <div className="min-h-screen bg-transparent flex flex-col">
      <Header />
      <main className="flex-1">
        <div className="mx-auto w-full max-w-4xl px-4 sm:px-6 py-8 space-y-6">
          <header className="space-y-2">
            <p className="text-sm font-semibold text-pink-700">Competitor tracker</p>
            <h1 className="font-extrabold text-3xl sm:text-4xl text-slate-950">Copy check</h1>
            <p className="text-slate-700">
              Paste a draft push and pick a market. See how its length, offer, emoji and timing compare with what that
              market sends.
              {TOOLS_PREVIEW && <span className="ml-2 font-semibold text-amber-700">Local preview: sample numbers, no sign-in.</span>}
            </p>
          </header>
          {!TOOLS_PREVIEW && isLoading ? (
            <p className="text-sm text-slate-600">Loading...</p>
          ) : signedIn ? (
            <CopyCheck getToken={getAccessTokenSilently} />
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white/90 p-4">
              <p className="text-sm text-slate-700">Sign in with your tracker account to check a draft.</p>
              <button type="button"
                onClick={() => loginWithRedirect({ appState: { returnTo: "/tracker/copy-check" } })}
                className="mt-3 rounded-xl bg-pink-600 px-4 py-2 text-sm font-semibold text-white hover:bg-pink-700">
                Sign in
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
