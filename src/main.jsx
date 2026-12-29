import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter as Router } from "react-router-dom";
import ThemeProvider from "./utils/ThemeContext";
import Auth0ProviderWrapper from "./Auth0Provider";
import App from "./App";
import { COOKIE_CONSENT } from "./flags.js";
import { initConsent } from "./analytics/consent.js";

// Cookie consent flag on: GA4 loads here, before the first page view, only for a stored "granted". Off: no-op.
initConsent(COOKIE_CONSENT, window, document);

// After a redeploy an open tab may ask for a page chunk that no longer exists (vercel.json now 404s missing
// /assets/*). Reload once to pick up the new build instead of showing a broken page.
window.addEventListener("vite:preloadError", () => {
  if (!sessionStorage.getItem("nf-chunk-reload")) {
    sessionStorage.setItem("nf-chunk-reload", "1");
    window.location.reload();
  }
});
window.addEventListener("load", () => sessionStorage.removeItem("nf-chunk-reload"));

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Router>
      <Auth0ProviderWrapper>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </Auth0ProviderWrapper>
    </Router>
  </React.StrictMode>
);
