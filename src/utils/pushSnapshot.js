// Data for the public push pages (/this-week, /brand/:slug, /alerts). All off unless set at build time:
//   VITE_FEATURE_PUSH_PAGES=1   -> /this-week and /brand/:slug
//   VITE_FEATURE_PUSH_ALERTS=1  -> /alerts (the sign-up function also needs PUSH_ALERTS_ENABLED=1 on the server)
// Real data (2026-12-28): the API serves the nightly outward snapshot in pieces, GET <API>/web/push-snapshot/week and
// /web/push-snapshot/brand/<slug> (shares, activity levels, bands, masked quotes, UTC; never counts or a brand list).
// The synthetic sample (/data/push-snapshot.sample.json, demo: true) is used ONLY when VITE_PUSH_SNAPSHOT_URL=sample
// (local layout review); production never falls back to it, and pages show a "Demo data" line on any demo snapshot.
import { useEffect, useState } from "react";

export { PUSH_PAGES as FEATURE_PUSH_PAGES, PUSH_ALERTS as FEATURE_PUSH_ALERTS } from "../flags.js";

const API_BASE = (import.meta.env.VITE_NOTIFLOW_API_URL || "").replace(/\/+$/, "");
export const USE_SAMPLE = import.meta.env.VITE_PUSH_SNAPSHOT_URL === "sample";
export const SAMPLE_URL = "/data/push-snapshot.sample.json";
export const SNAPSHOT_API = `${API_BASE}/web/push-snapshot`;
const HEADER_KEYS = ["schema", "generated_utc", "data_to", "timezone", "caveat", "demo"];

const cache = new Map();

function header(doc) {
  return Object.fromEntries(HEADER_KEYS.map((k) => [k, doc[k]]));
}

async function getJson(url) {
  const r = await fetch(url, { cache: "no-cache" });
  if (r.status === 404) return { notFound: true };
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

// key: "week" or "brand/<slug>" -> { ...header, week } | { ...header, page } | { notFound: true }
export async function loadPiece(key) {
  if (cache.has(key)) return cache.get(key);
  let out;
  if (USE_SAMPLE) {
    const doc = await getJson(SAMPLE_URL);
    if (key === "week") out = { ...header(doc), week: doc.week };
    else {
      const page = (doc.brand_pages || {})[key.slice("brand/".length)];
      out = page ? { ...header(doc), page } : { notFound: true };
    }
  } else {
    out = await getJson(`${SNAPSHOT_API}/${key}`);
  }
  if (out && out.schema !== undefined && out.schema !== 4) throw new Error("unsupported snapshot");
  cache.set(key, out);
  return out;
}

function usePiece(key) {
  const [state, setState] = useState(() => ({ data: cache.get(key) || null, error: null }));
  useEffect(() => {
    if (cache.has(key)) {
      setState({ data: cache.get(key), error: null });
      return undefined;
    }
    let alive = true;
    setState({ data: null, error: null });
    loadPiece(key)
      .then((data) => alive && setState({ data, error: null }))
      .catch((error) => alive && setState({ data: null, error }));
    return () => {
      alive = false;
    };
  }, [key]);
  return state;
}

export function useWeek() {
  return usePiece("week");
}

export function useBrandPage(slug) {
  return usePiece(`brand/${String(slug || "").toLowerCase()}`);
}

export function slugify(name) {
  return String(name || "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function fmtDay(iso, opts = { weekday: "short", day: "numeric", month: "short" }) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { ...opts, timeZone: "UTC" });
}

export function fmtHour(h) {
  return `${String(h).padStart(2, "0")}:00`;
}
