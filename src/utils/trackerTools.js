// Tracker tools: report export and copy check. On with the tracker since 2026-12-19 ("0" turns one off at build time):
//   VITE_FEATURE_TRACKER_EXPORT  -> export buttons on tracker views (POST /web/tracker/export)
//   VITE_FEATURE_COPY_CHECK      -> /tracker/copy-check (POST /web/tracker/copy-check)
// The API has its own flags too (TRACKER_EXPORT_ENABLED, TRACKER_COPYCHECK_ENABLED; on by default, "0" = 404).
// Copy check privacy: the draft is sent once, in the request body, and is never kept in this app (no storage,
// no URL, no analytics event carries it).

import { API_URL, IS_DEV, TRACKER_EXPORT as FEATURE_TRACKER_EXPORT, TRACKER_COPY_CHECK as FEATURE_COPY_CHECK } from "../flags.js";

export { FEATURE_TRACKER_EXPORT, FEATURE_COPY_CHECK };

// `npm run dev` only: ?preview=1 shows a sample result without sign-in or the API (stripped from builds).
export const TOOLS_PREVIEW =
  IS_DEV && typeof window !== "undefined" && new URLSearchParams(window.location.search).has("preview");

async function authed(getToken, path, init = {}) {
  const token = await getToken();
  return fetch(`${API_URL}/web/tracker${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers || {}) },
  });
}

async function jsonOf(res) {
  try {
    return await res.json();
  } catch {
    return {};
  }
}

// Downloads the export; resolves {remaining, limit} or throws an Error with a user-facing message.
export async function downloadExport(getToken, doc, format) {
  const res = await authed(getToken, "/export", { method: "POST", body: JSON.stringify({ ...doc, format }) });
  if (!res.ok) {
    const body = await jsonOf(res);
    if (res.status === 429) {
      throw new Error(`You have used today's ${body.limit ?? ""} exports on your plan. The count resets at midnight UTC.`);
    }
    if (res.status === 403) throw new Error("Exports come with the paid plan.");
    throw new Error("The export did not work. Please try again.");
  }
  const blob = await res.blob();
  const cd = res.headers.get("Content-Disposition") || "";
  const name = (cd.match(/filename="([^"]+)"/) || [])[1] || `notiflow-export.${format}`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { remaining: Number(res.headers.get("X-Export-Remaining")), limit: Number(res.headers.get("X-Export-Limit")) };
}

export async function fetchCopyCheckMarkets(getToken) {
  const res = await authed(getToken, "/copy-check/markets");
  const body = await jsonOf(res);
  return { status: res.status, markets: body.markets || [], caveat: body.caveat };
}

export async function runCopyCheck(getToken, { title, body, market }) {
  const res = await authed(getToken, "/copy-check", {
    method: "POST",
    body: JSON.stringify({ title, body, market }),
    cache: "no-store",
  });
  const out = await jsonOf(res);
  if (!res.ok) {
    if (res.status === 429) throw new Error("Too many checks in the last hour. Please try again later.");
    if (res.status === 403) throw new Error("Copy check comes with the paid plan.");
    throw new Error(out.error && res.status === 400 ? out.error : "The check did not work. Please try again.");
  }
  return out;
}

export const OFFER_LABELS = {
  pct_off: "% off",
  amount_off: "Money off",
  price_named: "Price named",
  free_delivery: "Free delivery (beta)",
  bogo: "Multi-buy (beta)",
  none: "No offer found",
};

export const fmtHour = (h) => `${String(h).padStart(2, "0")}:00`;
export const pct = (v, dp = 0) => (v == null ? "–" : `${(v * 100).toFixed(dp)}%`);
