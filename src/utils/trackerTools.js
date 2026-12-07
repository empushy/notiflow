// Tracker tools: report export and copy check. Both are off unless their build flag is "1":
//   VITE_FEATURE_TRACKER_EXPORT  -> export buttons on tracker views (POST /web/tracker/export)
//   VITE_FEATURE_COPY_CHECK      -> /tracker/copy-check (POST /web/tracker/copy-check)
// The API has its own flags too (off by default) and answers 404 until they are set.
// Copy check privacy: the draft is sent once, in the request body, and is never kept in this app (no storage,
// no URL, no analytics event carries it).

export const FEATURE_TRACKER_EXPORT = import.meta.env.VITE_FEATURE_TRACKER_EXPORT === "1";
export const FEATURE_COPY_CHECK = import.meta.env.VITE_FEATURE_COPY_CHECK === "1";
const API_URL = import.meta.env.VITE_NOTIFLOW_API_URL;

// `npm run dev` only: ?preview=1 shows a sample result without sign-in or the API (stripped from builds).
export const TOOLS_PREVIEW =
  import.meta.env.DEV && typeof window !== "undefined" && new URLSearchParams(window.location.search).has("preview");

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
    if (res.status === 403) throw new Error("Exports are part of the tracker plan.");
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
    if (res.status === 403) throw new Error("Copy check is part of the tracker plan.");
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
