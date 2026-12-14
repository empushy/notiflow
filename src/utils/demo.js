// Sales demo dashboard (/demo, M5). The route exists only when VITE_FEATURE_DEMO=1 at build time (see App.jsx).
// No data in this file or the page: everything comes from the API's /demo/v1 routes (DEMO_ENABLED on the API), which
// need a demo key made by POST /admin/demo-key. The key lives in this tab's sessionStorage only. A link may carry it
// in the fragment (/demo#key=...), which browsers never send to a server; the page moves it to sessionStorage and
// removes it from the address bar. Pure helpers below are unit-tested with `node --test src/utils/demo.test.mjs`.
import { API_URL as ENV_API_URL } from "../flags.js";
export const API_URL = ENV_API_URL || "https://api.notiflow.empushy.com";
const STORE = "notiflow-demo-key";

export const SCREENS = [
  { n: 1, key: "pulse", title: "Market pulse" },
  { n: 2, key: "offers", title: "Offers" },
  { n: 3, key: "patterns", title: "Templates and campaigns" },
  { n: 4, key: "alerts", title: "Alerts" },
  { n: 5, key: "language", title: "Language and examples" },
];

export const METRIC_LABELS = {
  cadence: { title: "Pushes per app a day", fmt: (v) => num(v, 1) },
  send_hour: { title: "Median send hour", fmt: (v) => hour(v) },
  length: { title: "Push length", fmt: (v) => `${num(v, 0)} characters` },
  emoji_share: { title: "Pushes with an emoji", fmt: (v) => pct(v) },
  templated_share: { title: "Pushes from a template", fmt: (v) => pct(v) },
  quiet_share: { title: "Pushes landing 23:00-06:59", fmt: (v) => pct(v) },
};

export const OFFER_TYPES = {
  percent_off: "% off",
  money_off: "Money off",
  free_delivery: "Free delivery",
  bogo: "Multi-buy",
  gift: "Free gift",
};

// ------------------------------------------------------------------ formatting
export function num(v, digits = 1) {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return "-";
  return Number(v).toFixed(digits);
}

export function pct(v, digits = 0) {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return "-";
  const p = Number(v) * 100;
  if (p > 0 && p < 1 && digits === 0) return "under 1%";
  return `${p.toFixed(digits)}%`;
}

// 15 -> "15:00", 19.5 -> "19:30" (Dublin time)
export function hour(v) {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return "-";
  const h = Math.floor(Number(v));
  const m = Math.round((Number(v) - h) * 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

// The index is printed as a change against a normal day, never as a number (decision 47: "index 100" read like a
// count of pushes).
export function indexText(v) {
  if (v === null || v === undefined) return "-";
  const d = Math.round(Number(v) - 100);
  return d === 0 ? "a normal day" : `${d > 0 ? "+" : "−"}${Math.abs(d)}% vs a normal day`;
}

export function times(v) {
  if (v === null || v === undefined) return "-";
  return `${(Number(v) / 100).toFixed(2)}x a normal day`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// "2026-11-27" -> "Fri 27 Nov 2026"
export function day(iso, withYear = true) {
  if (!iso) return "-";
  const [y, m, d] = iso.split("-").map(Number);
  const wd = DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${wd} ${d} ${MONTHS[m - 1]}${withYear ? ` ${y}` : ""}`;
}

// "2026-11-02", "2026-11-29" -> "2-29 Nov 2026"
export function range(a, b) {
  if (!a || !b) return "-";
  const [ya, ma, da] = a.split("-").map(Number);
  const [yb, mb, db] = b.split("-").map(Number);
  if (ya === yb && ma === mb) return `${da}-${db} ${MONTHS[mb - 1]} ${yb}`;
  if (ya === yb) return `${da} ${MONTHS[ma - 1]}-${db} ${MONTHS[mb - 1]} ${yb}`;
  return `${da} ${MONTHS[ma - 1]} ${ya}-${db} ${MONTHS[mb - 1]} ${yb}`;
}

export function coverageText(cov) {
  if (!cov || !cov.label) return "coverage: not graded";
  return `coverage: ${cov.label}${cov.skewed ? ", skewed" : ""}`;
}

export function middleHalf(cell, fmt) {
  if (!cell || cell.suppressed || cell.p25 === null || cell.p25 === undefined) return null;
  return `middle half ${fmt(cell.p25)} to ${fmt(cell.p75)}`;
}

const REASONS = {
  min_apps: "withheld: too few apps in this market and window",
  dominance: "withheld: one sender dominates",
  time_unreliable: "withheld: send times are not reliable in this period",
};
export function withheld(reason) {
  return REASONS[reason] || "withheld for this market and window";
}

// ------------------------------------------------------------------ key + API
export function keyFromHash(hash) {
  const m = /(?:^#|&)key=([A-Za-z0-9_-]{8,100})/.exec(hash || "");
  return m ? m[1] : null;
}

export function loadKey() {
  try {
    if (typeof window !== "undefined") {
      const fromHash = keyFromHash(window.location.hash);
      if (fromHash) {
        window.sessionStorage.setItem(STORE, fromHash);
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
        return fromHash;
      }
      return window.sessionStorage.getItem(STORE);
    }
  } catch {
    return null;
  }
  return null;
}

export function saveKey(key) {
  try {
    if (key) window.sessionStorage.setItem(STORE, key);
    else window.sessionStorage.removeItem(STORE);
  } catch {
    /* private mode: the key lasts for this page view only */
  }
}

export class DemoError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function get(path, key) {
  const res = await fetch(`${API_URL}/demo/v1${path}`, { headers: { "X-Demo-Key": key } });
  let body = {};
  try {
    body = await res.json();
  } catch {
    body = {};
  }
  if (!res.ok) throw new DemoError(res.status, body.error || `HTTP ${res.status}`);
  return body;
}

// -> { session, snapshot, examples }
export async function fetchDemo(key) {
  const [session, snapshot, examples] = await Promise.all([get("/session", key), get("/snapshot", key), get("/examples", key)]);
  return { session, snapshot, examples };
}

export function errorText(err) {
  if (!err) return null;
  if (err.status === 401) return err.message === "demo key expired" ? "This demo key has expired. Ask for a new one." : "That demo key was not recognised.";
  if (err.status === 429) return "Too many requests. Wait a minute and try again.";
  if (err.status === 404) return "The demo is switched off right now.";
  if (err.status === 503) return "The demo data is being refreshed. Try again shortly.";
  return "Could not load the demo. Check the connection and try again.";
}
