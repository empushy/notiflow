// Feature flags and data source for the public push pages (/this-week, /brand/:slug, /alerts).
// All off unless set at build time:
//   VITE_FEATURE_PUSH_PAGES=1   -> /this-week and /brand/:slug
//   VITE_FEATURE_PUSH_ALERTS=1  -> /alerts (the sign-up function also needs PUSH_ALERTS_ENABLED=1 on the server)
//   VITE_PUSH_SNAPSHOT_URL      -> where the daily snapshot JSON lives (default: the synthetic demo sample)
import { useEffect, useState } from "react";

export const FEATURE_PUSH_PAGES = import.meta.env.VITE_FEATURE_PUSH_PAGES === "1";
export const FEATURE_PUSH_ALERTS = import.meta.env.VITE_FEATURE_PUSH_ALERTS === "1";
export const SNAPSHOT_URL = import.meta.env.VITE_PUSH_SNAPSHOT_URL || "/data/push-snapshot.sample.json";

let cached = null;

export function useSnapshot() {
  const [state, setState] = useState(cached ? { data: cached, error: null } : { data: null, error: null });
  useEffect(() => {
    if (cached) return undefined;
    let alive = true;
    fetch(SNAPSHOT_URL, { cache: "no-cache" })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((json) => {
        cached = json;
        if (alive) setState({ data: json, error: null });
      })
      .catch((error) => alive && setState({ data: null, error }));
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

export function fmtDay(iso, opts = { weekday: "short", day: "numeric", month: "short" }) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { ...opts, timeZone: "UTC" });
}

export function fmtHour(h) {
  return `${String(h).padStart(2, "0")}:00`;
}
