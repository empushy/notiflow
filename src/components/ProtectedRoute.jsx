import React from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { Navigate, useLocation } from "react-router-dom";
import { LoadingState } from "./ui/States";
import { authPath } from "../utils/next.js";

// Signed-in pages. A signed-out visitor goes to /auth?next=<where they were going>, and comes back there after
// Auth0 (Auth.jsx passes it on as appState.returnTo; Auth0Provider navigates to it).
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth0();
  const location = useLocation();

  if (isLoading) return <LoadingState full label="Checking your sign-in…" />;
  if (!isAuthenticated) return <Navigate to={authPath(location.pathname + location.search + location.hash)} replace />;
  return children;
};

export default ProtectedRoute;
