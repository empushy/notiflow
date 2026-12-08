// Paid-plan responses (DECISIONS item 3). The API answers a trial or free key on a "Paid plan" route with
//   402 {"error":"paid_plan_required","message":"...","plan":"trial","upgrade_url":"https://www.empushy.com/tracker",
//        "available_from"?: "YYYY-MM-DD"}   (the API no longer sends it since decision 9, 2026-12-08)
// Any app code that calls an API route should pass the status and body through paywallFrom() and, when it returns
// an object, render <PaywallNotice> (components/ui/PaywallNotice.jsx) instead of a generic error.
// Today the app reaches only /web/*, /auth/* and /demo/* (none of them paid); the tracker helper still checks, so a
// future paid call gets the upgrade prompt for free.

export const PAID_PLAN_FALLBACK_URL = "https://www.empushy.com/tracker";

// Only https links on our own domains are followed; anything else falls back to the tracker page.
function safeUrl(u) {
  try {
    const url = new URL(u);
    if (url.protocol === "https:" && /(^|\.)empushy\.com$/.test(url.hostname)) return url.href;
  } catch {
    /* fall through */
  }
  return PAID_PLAN_FALLBACK_URL;
}

// -> null, or {message, upgradeUrl, availableFrom, plan} for a paid-plan refusal.
export function paywallFrom(status, body) {
  if (status !== 402) return null;
  const b = body && typeof body === "object" ? body : {};
  return {
    message: typeof b.message === "string" && b.message ? b.message : "This needs a paid NotiFlow plan.",
    upgradeUrl: safeUrl(b.upgrade_url),
    availableFrom: typeof b.available_from === "string" ? b.available_from : null,
    plan: typeof b.plan === "string" ? b.plan : null,
  };
}

// An Error that carries the paywall details, for code paths that throw.
export class PaidPlanError extends Error {
  constructor(info) {
    super(info.message);
    this.name = "PaidPlanError";
    this.paywall = info;
  }
}
