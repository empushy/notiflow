// Where to send a user after sign-in (ux.md change 2). Only same-site paths are accepted, so ?next= can never
// redirect off NotiFlow (no "//host", no "/\host", no scheme). Pure helpers: `node --test src/utils/next.test.mjs`.

export const DEFAULT_NEXT = "/watch";

export function safeNext(value) {
  if (typeof value !== "string" || !value) return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return null;
  if (/[\u0000-\u001f]/.test(value)) return null;
  if (value === "/auth" || value.startsWith("/auth?") || value.startsWith("/auth/")) return null;
  return value;
}

// "/auth?next=..." for a path; plain "/auth" when the path is the default or not safe.
export function authPath(path) {
  const next = safeNext(path);
  return next && next !== DEFAULT_NEXT ? `/auth?next=${encodeURIComponent(next)}` : "/auth";
}

// Where "Sign up free" (header, sidebar, landing) returns to after Auth0: the page the visitor was on, except the
// landing page (it forwards signed-in users anyway), which goes to the default.
export function signUpReturnTo(path) {
  const p = safeNext(path);
  return !p || p === "/" || p.startsWith("/?") || p.startsWith("/#") ? DEFAULT_NEXT : p;
}

// Gate copy for /auth, keyed by where the user is going.
export function gateCopy(next) {
  const n = next || "";
  if (n === "/watch/brands" || n.startsWith("/watch/brands?"))
    return { title: "Sign in to see every brand", body: "Any brand's rhythm and pushes. Free with an account." };
  // Audit 2026-12-29: /watch/brief is the Watchlist weekly brief, not a brand page.
  if (n === "/watch/brief" || n.startsWith("/watch/brief?") || n.startsWith("/watch/brief#"))
    return { title: "Sign in to read your weekly brief", body: "Your brands' week on one page. Part of Watchlist." };
  if (n.startsWith("/watch/"))
    return { title: "Sign in to open this brand", body: "How often it pushes, when, and what about. Free with an account." };
  if (n.startsWith("/explore/search"))
    return { title: "Sign in to search pushes", body: "The pushes brands sent in the last 90 days, word for word. Free with an account." };
  if (n.startsWith("/watchlist") || n.startsWith("/watch"))
    return {
      title: "Sign in to see your watchlist",
      body: "Your watched brands, what changed this week and your alert settings.",
    };
  if (n.startsWith("/tracker")) return { title: "Sign in to open your tracker", body: "Your market, your picks and the Monday digest." };
  if (n.startsWith("/settings")) return { title: "Sign in to manage your account", body: "Your plan, billing and API key." };
  return {
    title: "Sign in to NotiFlow",
    // Structure B words (UX audit 2026-12-18): "brand insights" was a retired page name.
    // Audit 2026-12-29 row 19: say what free actually gets (rankings top 3, compare 2 brands; utils/explore RANK_CAP).
    body: "Brand pages, the top 3 in every ranking, compare 2 brands and 90 days of push search. Free with an account.",
  };
}
