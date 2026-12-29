// "Sign up free" (audit 2026-12-29 row 17): opens Auth0's sign-up screen (screen_hint signup, as /auth's "New here?
// Sign up free") and comes back to the page the visitor was on (utils/next.js signUpReturnTo). Used by the signed-out
// header, the sidebar and the landing hero.
import React from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { useLocation } from "react-router-dom";

import { signUpReturnTo } from "../../utils/next.js";

export default function SignUpFree({ className = "", children = "Sign up free", returnTo = "", title }) {
  const { loginWithRedirect } = useAuth0();
  const { pathname, search } = useLocation();
  const back = signUpReturnTo(returnTo || `${pathname}${search}`);
  return (
    <button
      type="button"
      title={title}
      className={className}
      onClick={() => loginWithRedirect({ appState: { returnTo: back }, authorizationParams: { screen_hint: "signup" } })}
    >
      {children}
    </button>
  );
}
