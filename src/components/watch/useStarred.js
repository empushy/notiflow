// The signed-in user's starred brands (decision 37), shared by every star button, the Watch rows and the account
// page: one GET per page load, saved with POST (optimistic, rolled back on error). Free accounts follow up to
// `limit` brands; paid has no limit. toggle() answers "signup" (signed out), "upgrade" (over the limit) or "ok".
import { useCallback, useEffect, useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";

import { fetchStarredInfo, overLimit, saveStarred, toggleStar } from "../../utils/starred";

const store = { state: { loading: true, brands: [], limit: 3, tier: "free" }, promise: null, subs: new Set() };
const publish = (patch) => {
  store.state = { ...store.state, ...patch };
  store.subs.forEach((f) => f(store.state));
};

export function useStarred() {
  const { isAuthenticated, isLoading, getAccessTokenSilently } = useAuth0();
  const [state, setState] = useState(store.state);

  useEffect(() => {
    store.subs.add(setState);
    return () => store.subs.delete(setState);
  }, []);

  useEffect(() => {
    if (isLoading || !isAuthenticated || store.promise) return;
    store.promise = fetchStarredInfo(() => getAccessTokenSilently())
      .then((info) => publish({ ...info, loading: false, error: null }))
      .catch(() => {
        store.promise = null;
        publish({ loading: false, error: "load" });
      });
  }, [isAuthenticated, isLoading, getAccessTokenSilently]);

  const save = useCallback(
    async (brands) => {
      const before = store.state.brands;
      publish({ brands, error: null });
      try {
        await saveStarred(() => getAccessTokenSilently(), brands);
        return "ok";
      } catch (e) {
        publish({ brands: before, error: e.code === "star_limit" ? null : "save" });
        return e.code === "star_limit" ? "upgrade" : "error";
      }
    },
    [getAccessTokenSilently],
  );

  const toggle = useCallback(
    async (name) => {
      if (!isAuthenticated) return "signup";
      const { brands, limit } = store.state;
      if (overLimit(brands, name, limit)) return "upgrade";
      return save(toggleStar(brands, name));
    },
    [isAuthenticated, save],
  );

  return { ...state, signedIn: isAuthenticated, toggle, save };
}
