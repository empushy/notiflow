import React, { useEffect } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import logo from "../images/empushy_logo_3.png";
import usePageMeta from "../components/layout/usePageMeta";
import { LoadingState } from "../components/ui/States";
import { btn } from "../components/ui/tokens";
import { DEFAULT_NEXT, gateCopy, safeNext } from "../utils/next.js";

// /auth?next=/watchlist/acme : sign in (or sign up, same Auth0 button) and come back to `next`.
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
    <main id="main" className="min-h-[100dvh] flex items-center justify-center px-4 py-10">
      <div className="nf-panel-strong rounded-2xl border border-pink-100 p-8 max-w-md w-full">
        <div className="text-center mb-8">
          <img src={logo} alt="" className="w-14 h-14 mx-auto mb-4" width="56" height="56" />
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 mb-2">{copy.title}</h1>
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
          <p className="text-center text-sm text-slate-600">New here? The same button creates your account.</p>
          <p className="text-center text-sm text-slate-600">
            By signing in, you agree to our{" "}
            <a href="https://www.empushy.com/terms/tracker" className={btn.link}>
              Terms
            </a>{" "}
            and{" "}
            <a href="https://www.empushy.com/privacy-policy" className={btn.link}>
              Privacy Policy
            </a>
            .
          </p>
          <p className="text-center text-sm">
            <Link to="/" className={btn.link}>
              ← Back to NotiFlow
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
};

export default Auth;
