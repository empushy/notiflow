import React, { useEffect } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import logo from "../images/empushy_logo_3.png";
import usePageMeta from "../components/layout/usePageMeta";
import { LoadingState } from "../components/ui/States";
import SampleLink from "../components/ui/SampleLink";
import { btn, small } from "../components/ui/tokens";
import { DEFAULT_NEXT, gateCopy, safeNext } from "../utils/next.js";
import { DATA_LICENCE } from "../flags.js";

// /auth?next=/watchlist/acme : sign in (or sign up free: Auth0's sign-up screen) and come back to `next`.
// Wording everywhere (UX round 2, 2026-12-19): Sign in, Sign up free, Sign out (the older log-in words are gone).
const Auth = () => {
  const { loginWithRedirect, isAuthenticated, isLoading } = useAuth0();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const copy = gateCopy(next);
  usePageMeta({ title: "Sign in", path: "/auth", noindex: true });

  useEffect(() => {
    if (isAuthenticated) navigate(next || DEFAULT_NEXT, { replace: true });
  }, [isAuthenticated, next, navigate]);

  if (isLoading || isAuthenticated) return <LoadingState full label={isAuthenticated ? "Opening NotiFlow…" : "Loading…"} />;

  return (
    <main id="main" className="min-h-[100dvh] flex items-center justify-center px-6 py-10">
      <div className="nf-auth-card nf-panel-strong rounded-2xl border border-pink-100 p-8 max-w-md w-full">
        <div className="mb-8 sm:text-center">
          <img src={logo} alt="" className="mb-4 h-12 w-12 sm:mx-auto sm:h-14 sm:w-14" width="56" height="56" />
          <h1 className="mb-2 text-[2rem] font-bold leading-[1.15] tracking-tight text-slate-950 sm:text-3xl">{copy.title}</h1>
          <p className="text-slate-700">{copy.body}</p>
        </div>

        <div className="space-y-4">
          <button
            type="button"
            onClick={() => loginWithRedirect({ appState: { returnTo: next || DEFAULT_NEXT } })}
            className={`${btn.primary} w-full text-lg py-4`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => loginWithRedirect({ appState: { returnTo: next || DEFAULT_NEXT }, authorizationParams: { screen_hint: "signup" } })}
            className={`${btn.secondary} w-full`}
          >
            New here? Sign up free
          </button>
          <p className={`${small} text-slate-600 sm:text-center`}>
            {/* Run 3 item 21: link only documents that exist. The terms of use go live with DATA_LICENCE (Kieran
                approves the legal text first); until then the privacy policy and the Watchlist terms of sale. */}
            {DATA_LICENCE ? (
              <>
                By signing in you agree to our{" "}
                <a href="/terms/use" className={btn.link}>
                  terms of use
                </a>{" "}
                and{" "}
                <a href="/privacy" className={btn.link}>
                  privacy policy
                </a>
                .
              </>
            ) : (
              <>
                By signing in you accept our{" "}
                <a href="/privacy" className={btn.link}>
                  privacy policy
                </a>
                . Buying Watchlist adds our{" "}
                <a href="/terms/watchlist" className={btn.link}>
                  terms of sale
                </a>
                .
              </>
            )}
          </p>
          <p className="sm:text-center">
            <SampleLink />
          </p>
          <p className="sm:text-center">
            <Link to="/" className={btn.cta}>
              ← Back to NotiFlow
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
};

export default Auth;
