import React from "react";
import { Auth0Provider } from "@auth0/auth0-react";
import { useNavigate } from "react-router-dom";
import { DEFAULT_NEXT, safeNext } from "./utils/next.js";

export const auth0Config = {
  domain: import.meta.env.VITE_AUTH0_DOMAIN || "your-domain.auth0.com",
  clientId: import.meta.env.VITE_AUTH0_CLIENT_ID || "your-client-id",
  authorizationParams: {
    redirect_uri: window.location.origin,
    audience:
      import.meta.env.VITE_AUTH0_AUDIENCE || "https://your-api-identifier",
      scope: "openid profile email",
  },
};

const Auth0ProviderWrapper = ({ children }) => {
  const navigate = useNavigate();
  // Back to where the user was going (appState.returnTo from /auth?next=, the tracker gates or /pricing).
  // navigate() (not history.replaceState) so the router sees the new location.
  const onRedirectCallback = (appState) => {
    navigate(safeNext(appState?.returnTo) || DEFAULT_NEXT, { replace: true });
  };

  return (
    <Auth0Provider
      domain={auth0Config.domain}
      clientId={auth0Config.clientId}
      authorizationParams={auth0Config.authorizationParams}
      onRedirectCallback={onRedirectCallback}
    >
      {children}
    </Auth0Provider>
  );
};

export default Auth0ProviderWrapper;
