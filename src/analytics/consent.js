// Cookie consent (audit R7/R8, 2026-12-29; behind COOKIE_CONSENT, default OFF so Kieran decides).
// Flag OFF: nothing here runs; index.html loads GA4 exactly as before.
// Flag ON: vite.config.js strips the GA4 snippet from index.html at build time, and GA4 loads from here only after
// the visitor clicks Accept. Reject is the default: no choice stored = nothing loaded.
// The choice lives in localStorage under CONSENT_KEY with a version; bump CONSENT_VERSION to ask everyone again
// (e.g. when a new tag is added). Pure ESM with injected window/storage so `node --test` can run it.

export const CONSENT_KEY = "nf_consent";
export const CONSENT_VERSION = 1;
export const GA_ID = "G-T1QWX2CGDL";
export const GA_SRC = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
// Dispatched on window by the footer "Cookie settings" link; the banner listens and reopens.
export const OPEN_EVENT = "nf:cookie-settings";

// "granted" | "denied" | null (no valid choice for this version: ask).
export function readConsent(storage) {
  try {
    const raw = storage?.getItem(CONSENT_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    if (!v || v.v !== CONSENT_VERSION) return null;
    return v.choice === "granted" || v.choice === "denied" ? v.choice : null;
  } catch {
    return null;
  }
}

export function writeConsent(storage, choice, now = new Date()) {
  if (choice !== "granted" && choice !== "denied") throw new Error(`bad consent choice: ${choice}`);
  try {
    storage?.setItem(CONSENT_KEY, JSON.stringify({ v: CONSENT_VERSION, choice, at: now.toISOString() }));
  } catch {
    // Storage blocked (private mode): the choice holds for this page view only.
  }
  return choice;
}

// Same tag as the old index.html snippet, plus Consent Mode v2 signals (analytics granted, ads denied: no ad tags here).
export function loadAnalytics(win, doc) {
  if (!win || !doc) return false;
  win[`ga-disable-${GA_ID}`] = false;
  if (win.__nfGaLoaded) {
    win.gtag?.("consent", "update", { analytics_storage: "granted" });
    return false;
  }
  win.__nfGaLoaded = true;
  win.dataLayer = win.dataLayer || [];
  win.gtag = function gtag() {
    win.dataLayer.push(arguments);
  };
  win.gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "granted",
  });
  win.gtag("js", new Date());
  win.gtag("config", GA_ID, { send_page_view: false }); // SPA: analytics/PageViews.jsx sends page views
  const s = doc.createElement("script");
  s.async = true;
  s.src = GA_SRC;
  doc.head.appendChild(s);
  return true;
}

// Reject after an earlier Accept: stop sending and drop the GA cookies (best effort; the tag stays in memory until reload).
export function disableAnalytics(win, doc) {
  if (!win) return;
  win[`ga-disable-${GA_ID}`] = true;
  win.gtag?.("consent", "update", { analytics_storage: "denied" });
  if (!doc) return;
  const host = win.location?.hostname || "";
  const parts = host.split(".");
  const domains = ["", host, parts.length > 2 ? `.${parts.slice(-2).join(".")}` : ""].filter((d, i) => i === 0 || d);
  for (const c of String(doc.cookie || "").split(";")) {
    const name = c.split("=")[0].trim();
    if (name !== "_ga" && !name.startsWith("_ga_")) continue;
    for (const d of domains) {
      doc.cookie = `${name}=; Max-Age=0; path=/${d ? `; domain=${d}` : ""}`;
    }
  }
}

// Called once before the first render (main.jsx). Flag off: no-op. Flag on: load GA4 only for a stored "granted".
export function initConsent(enabled, win, doc) {
  if (!enabled) return "off";
  const choice = readConsent(win?.localStorage);
  if (choice === "granted") loadAnalytics(win, doc);
  return choice || "ask";
}

// Banner buttons. Returns the stored choice.
export function applyConsent(choice, win, doc) {
  writeConsent(win?.localStorage, choice);
  if (choice === "granted") {
    if (loadAnalytics(win, doc)) {
      // The page view for the page the visitor is on (PageViews only fires on route changes once gtag exists).
      win.gtag("event", "page_view", {
        page_location: win.location?.href,
        page_path: (win.location?.pathname || "") + (win.location?.search || "") + (win.location?.hash || ""),
        page_title: doc.title,
      });
    }
  } else {
    disableAnalytics(win, doc);
  }
  return choice;
}

export function openCookieSettings(win) {
  win?.dispatchEvent?.(new win.Event(OPEN_EVENT));
}
