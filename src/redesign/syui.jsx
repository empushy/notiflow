// Persona run 7 "strong yes" building blocks (STRONGYES_WEB, AGENCY_UI), live theme only (tokens.js).
import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

import { API_URL, AGENCY_UI, GAPS_WEB, RUN8_WEB, RUN9_WEB, STRONGYES_WEB } from "../flags.js";
import { resendText, verifyState } from "./run8.js";
import { btn } from "../components/ui/tokens";
import { COUNTRIES, TIPS, countryApplied, countryLine, isAgency, normCountry, normalizeClients, slugLabel } from "./strongyes.js";
import { useGet } from "./ui.jsx";
import { shortDate } from "./lib.js";

// (i) next to a jargon word: a 24 px button that shows one plain sentence on hover, focus or tap; Escape closes it.
export function InfoTip({ tip, label = "What this means", className = "" }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const text = TIPS[tip] || tip;
  if (!STRONGYES_WEB || !text) return null;
  return (
    <span className={`relative inline-flex align-middle ${className}`} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        aria-label={label}
        aria-describedby={open ? id : undefined}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 hover:text-slate-900"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.5" /></svg>
      </button>
      {open ? (
        <span id={id} role="tooltip" className="absolute left-1/2 top-full z-40 mt-1 w-64 -translate-x-1/2 rounded-lg border border-slate-200 bg-white p-2.5 text-left text-[13px] font-normal normal-case leading-snug tracking-normal text-slate-800 shadow-lg">
          {text}
        </span>
      ) : null}
    </span>
  );
}

// Mom-test MOM-1: a signed-out visitor on any app page learns in one line what NotiFlow is, with Start free.
export function SignedOutIntro() {
  const { isAuthenticated, isLoading } = useAuth0();
  const { pathname, search } = useLocation();
  if (!STRONGYES_WEB || isLoading || isAuthenticated) return null;
  const next = encodeURIComponent(pathname + search);
  return (
    <section aria-label="About NotiFlow" className="border-b border-pink-100 bg-pink-50">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
        <p className="min-w-0 basis-full text-[15px] text-slate-900 sm:basis-auto sm:flex-1">
          <b>NotiFlow shows the push notifications and emails brands send</b>: when they send, what they offer and the words they use, so you can see what your rivals do.
        </p>
        <div className="flex flex-none items-center gap-2">
          <Link to="/" className="inline-flex min-h-[44px] items-center px-2 text-sm font-semibold text-pink-800 underline-offset-4 hover:underline">How it works</Link>
          <Link to={`/auth?next=${next}`} className={btn.primary}>Start free</Link>
        </div>
      </div>
    </section>
  );
}

// --- Country filter ---------------------------------------------------------------------------------------------
const STORE = "nf.country";

// ?country= first, then the last pick. -> {cc, set}
export function useCountry() {
  const [params, setParams] = useSearchParams();
  let saved = "";
  try {
    saved = localStorage.getItem(STORE) || "";
  } catch {
    saved = "";
  }
  const fromUrl = params.has("country") ? normCountry(params.get("country")) : null;
  const cc = STRONGYES_WEB ? (fromUrl ?? normCountry(saved)) : "";
  const set = useCallback(
    (v) => {
      const k = normCountry(v);
      try {
        if (k) localStorage.setItem(STORE, k);
        else localStorage.removeItem(STORE);
      } catch {
        /* private mode */
      }
      const next = new URLSearchParams(params);
      if (k) next.set("country", k);
      else next.delete("country");
      setParams(next, { replace: true });
    },
    [params, setParams],
  );
  return { cc, set };
}

export function CountrySelect({ country }) {
  if (!STRONGYES_WEB) return null;
  return (
    <label className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-200 bg-white pl-3 text-sm font-medium text-slate-700">
      <span>Country</span>
      <select
        value={country.cc}
        onChange={(e) => country.set(e.target.value)}
        className="min-h-[42px] rounded-lg border-0 bg-transparent py-1 pl-1 pr-8 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-slate-900"
      >
        <option value="">All countries</option>
        {COUNTRIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
      </select>
    </label>
  );
}

// One line under the title: applied, starts on a date, or being added. `body`: the page's main answer (its echo).
export function CountryNote({ cc, body, meta }) {
  if (!STRONGYES_WEB || !cc || !body) return null;
  const applied = countryApplied(body, cc);
  return (
    <p role="status" className={`mb-4 rounded-xl border px-3 py-2 text-sm ${applied ? "border-pink-200 bg-pink-50 text-pink-900" : "border-slate-200 bg-white text-slate-700"}`}>
      {countryLine(cc, { applied, soon: meta?.countries_soon, fmtDate: (d) => `${shortDate(d)} ${String(d).slice(0, 4)}` })}
    </p>
  );
}

// --- Tier and agency client sets --------------------------------------------------------------------------------
async function tokenOf(getToken) {
  try {
    return await getToken();
  } catch {
    return "";
  }
}

// GET /web/watchlist/me once per visit: {loading, me, agency}. 403 = no paid access (free).
let meMemo = null;
let meFlight = null;
export function useTier() {
  const { isAuthenticated, isLoading, getAccessTokenSilently } = useAuth0();
  const [state, setState] = useState(meMemo ? { me: meMemo } : { loading: true });
  useEffect(() => {
    if (!AGENCY_UI || isLoading) return undefined;
    if (!isAuthenticated) {
      setState({ me: null });
      return undefined;
    }
    if (meMemo) {
      setState({ me: meMemo });
      return undefined;
    }
    let live = true;
    const ask = async () => {
      const token = await tokenOf(getAccessTokenSilently);
      const r = await fetch(`${API_URL}/web/watchlist/me`, { headers: { Authorization: `Bearer ${token}` } });
      // run 8 (R8-1): a 403 body says why (email_not_verified), so the app can ask the user to verify
      let j = { access: false };
      if (r.ok) j = await r.json();
      else if (RUN8_WEB && r.status === 403) j = { access: false, ...(await r.json().catch(() => ({}))) };
      meMemo = j;
      return j;
    };
    // Persona run 9 (R9-10): every component on a page asks at once; one request answers them all (RUN9_WEB).
    const p = RUN9_WEB ? (meFlight ||= ask().finally(() => { meFlight = null; })) : ask();
    p.then((j) => live && setState({ me: j }), () => live && setState({ me: null }));
    return () => {
      live = false;
    };
  }, [isAuthenticated, isLoading, getAccessTokenSilently]);
  return { ...state, agency: AGENCY_UI && isAgency(state.me) };
}

// Run 8 (R8-1): a plan that waits on the Auth0 email check says so on every signed-in app page, with a resend action
// when the API can send the email (resend_verification), and a "check again" that asks Auth0 for a fresh token.
export function VerifyEmailLine() {
  const { isAuthenticated, getAccessTokenSilently } = useAuth0();
  const { me } = useTier();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const v = RUN8_WEB && isAuthenticated ? verifyState(me) : null;
  if (!v) return null;
  const resend = async () => {
    setBusy(true);
    try {
      const token = await getAccessTokenSilently();
      const r = await fetch(`${API_URL}/web/watchlist/resend-verification`, { method: "POST", headers: { Authorization: `Bearer ${token}` } });
      setMsg(resendText(r.status, await r.json().catch(() => ({}))));
    } catch {
      setMsg(resendText(0));
    }
    setBusy(false);
  };
  const again = async () => {
    try {
      await getAccessTokenSilently({ cacheMode: "off" });
    } catch {
      /* a fresh token is a nicety; the reload still asks the API again */
    }
    meMemo = null;
    window.location.reload();
  };
  return (
    <div role="status" data-verify-email className="border-b border-amber-200 bg-amber-50 px-4 py-3 sm:px-6">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-4 gap-y-2">
        <p className="min-w-0 flex-1 text-sm text-amber-950 max-sm:text-base">
          <b>{v.text}</b> <span className="text-amber-900">{v.detail}</span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {v.canResend ? (
            <button type="button" onClick={resend} disabled={busy} className={btn.secondary}>
              {busy ? "Sending…" : "Resend the email"}
            </button>
          ) : (
            <a href="mailto:hello@empushy.com?subject=Verify%20my%20NotiFlow%20email" className={btn.secondary}>Email us to verify</a>
          )}
          <button type="button" onClick={again} className={btn.link}>I{"’"}ve verified: check again</button>
        </div>
        {msg ? <p className="w-full text-[13px] text-amber-900">{msg}</p> : null}
      </div>
    </div>
  );
}

const CLIENTS_KEY = "nf.agency.clients";
const listeners = new Set();
let clientsMemo = null;
let clientsFlight = null;

function readLocal() {
  try {
    return normalizeClients(JSON.parse(localStorage.getItem(CLIENTS_KEY) || "{}"));
  } catch {
    return normalizeClients({});
  }
}

// The agency's client brand sets: GET/PUT /web/agency/clients when the API has it (404 -> this browser only).
// -> {loading, state, save(next), active, setActive(id), stored: "account" | "browser"}
export function useClients() {
  const { isAuthenticated, getAccessTokenSilently } = useAuth0();
  const [snap, setSnap] = useState(clientsMemo || { loading: true, state: normalizeClients({}), stored: "browser" });
  useEffect(() => {
    const on = (v) => setSnap(v);
    listeners.add(on);
    return () => listeners.delete(on);
  }, []);
  // Persona run 9 (R9-10): only an Agency caller asks for client sets (everyone else got a 403 on every page), and one
  // request serves every component on the page (RUN9_WEB).
  const tier = useTier();
  const wait = RUN9_WEB && (tier.loading || !tier.agency);
  useEffect(() => {
    if (!AGENCY_UI || !isAuthenticated || clientsMemo || wait || (RUN9_WEB && clientsFlight)) return;
    clientsFlight = (async () => {
      const token = await tokenOf(getAccessTokenSilently);
      let next = { state: readLocal(), stored: "browser" };
      try {
        const r = await fetch(`${API_URL}/web/agency/clients`, { headers: { Authorization: `Bearer ${token}` } });
        if (r.ok) next = { state: normalizeClients(await r.json()), stored: "account" };
      } catch {
        /* this browser's copy */
      }
      clientsMemo = next;
      listeners.forEach((f) => f(next));
    })().finally(() => {
      clientsFlight = null;
    });
  }, [isAuthenticated, getAccessTokenSilently, wait]);
  const save = useCallback(
    async (raw) => {
      const state = normalizeClients(raw);
      try {
        localStorage.setItem(CLIENTS_KEY, JSON.stringify(state));
      } catch {
        /* private mode */
      }
      let stored = clientsMemo?.stored || "browser";
      if (stored === "account") {
        try {
          const token = await tokenOf(getAccessTokenSilently);
          const r = await fetch(`${API_URL}/web/agency/clients`, { method: "PUT", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(state) });
          if (!r.ok) stored = "browser";
        } catch {
          stored = "browser";
        }
      }
      clientsMemo = { state, stored };
      listeners.forEach((f) => f(clientsMemo));
      return state;
    },
    [getAccessTokenSilently],
  );
  const st = snap.state || normalizeClients({});
  const active = st.sets.find((s) => s.id === st.active) || null;
  const notAgency = RUN9_WEB && !tier.loading && !tier.agency;      // nothing to load: the page may say so at once
  return { loading: !!snap.loading && !notAgency, state: st, stored: snap.stored, save, active, setActive: (id) => save({ ...st, active: id }) };
}

// Top-bar switcher for agencies: which client's brands the dashboard shows. Hidden for everyone else.
export function ClientSwitcher() {
  const tier = useTier();
  const clients = useClients();
  if (!tier.agency) return null;
  const { sets } = clients.state;
  return (
    <div className="hidden flex-none items-center gap-1 sm:flex">
      {sets.length ? (
        <label className="inline-flex min-h-[44px] items-center rounded-lg border border-slate-200 bg-white pl-3 text-sm text-slate-600">
          <span className="hidden md:inline">Client</span>
          <span className="sr-only md:hidden">Client</span>
          <select value={clients.state.active} onChange={(e) => clients.setActive(e.target.value)} className="min-h-[42px] max-w-[10rem] rounded-lg border-0 bg-transparent py-1 pl-2 pr-8 text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-slate-900">
            {sets.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
      ) : null}
      <Link to="/clients" className="inline-flex min-h-[44px] items-center rounded-lg px-2 text-sm font-semibold text-pink-800 hover:bg-pink-50">{sets.length ? "Clients" : "Add clients"}</Link>
    </div>
  );
}

// Focus the first heading of a page section when asked (used by the brand tabs).
export function useFocusOnChange(dep) {
  const ref = useRef(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    ref.current?.focus();
  }, [dep]);
  return ref;
}


// A brand key's display name from GET /web/explore/brands?key= (public, cached and shared by the fetcher); until it
// answers, or when GAPS_WEB is off, the key as words (slugLabel) or as before.
export function useBrandName(key) {
  const looksLikeKey = GAPS_WEB && !!key && !/[A-Z\s]/.test(key);
  const r = useGet(looksLikeKey ? `/web/explore/brands?key=${encodeURIComponent(key)}` : "", { skip: !looksLikeKey });
  if (!GAPS_WEB) return String(key || "").replace(/-/g, " ");
  return r.data?.brands?.[0]?.name || slugLabel(key);
}
