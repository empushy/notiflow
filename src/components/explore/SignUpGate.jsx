// Explore sign-up gate (decision 36, 2026-12-10): signed-out visitors get Overview and When; Tone, Rankings, Compare
// brands, Search pushes and the brand overlay are account features. They show with a lock; tapping one (or landing
// on its URL) opens a short sheet with a blurred preview (a static skeleton: no real data is shipped) and the two
// ways in. After sign-up or log-in Auth0 returns the visitor to the section they tried (appState.returnTo).
// The API answers 401 sign_up for those sections without a token, so nothing here is a security boundary.
import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useAuth0 } from "@auth0/auth0-react";

import { btn } from "../ui/tokens";
import SampleLink from "../ui/SampleLink";
import { safeNext } from "../../utils/next.js";

export const LOCKED_LINE = "Create a free account to see rankings, compare brands and tone.";
const TITLE = {
  tone: "Tone is free with an account",
  rankings: "Rankings are free with an account",
  compare: "Comparing brands is free with an account",
  search: "Search is free with an account",
  brand: "Brand views are free with an account",
  filters: "More markets, brands and look-backs are free with an account",
  star: "Following brands is free with an account",
  email: "Email insights are free with an account",
};
// The filter gate (signed out: all markets, last 8 weeks) has its own line; every other section uses LOCKED_LINE.
const LINE = {
  star: "Create a free account to star brands and see each one's rhythm and latest pushes on Watch.",
  filters: "Create a free account to open every market, brand and look-back, plus rankings, compare brands and tone.",
  email: "Create a free account to see every email view: send times by market, offers, subject lines and email tools.",
};

export function LockIcon({ className = "h-3.5 w-3.5" }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <rect x="3" y="7" width="10" height="7" rx="1.5" fill="currentColor" />
      <path d="M5.5 7V5a2.5 2.5 0 015 0v2" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

// The marker on a link or card that needs a free account (audit 2026-12-29, B): a lock plus visible words, so a
// signed-out visitor knows before the click. Give the link an aria-label that names the target and says "free
// account" (the label replaces the visible text for screen readers).
export const FREE_ACCOUNT = "Free account";
export function FreeAccountTag({ text = FREE_ACCOUNT, className = "" }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 no-underline ${className}`}>
      <LockIcon className="h-3 w-3 flex-none" />
      {text}
    </span>
  );
}

// A static, blurred stand-in for the section: shapes only, no numbers or names.
export function BlurredPreview({ section, className = "" }) {
  const bars = [78, 61, 47, 33, 20];
  return (
    <div aria-hidden="true" className={`pointer-events-none select-none overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 ${className}`}>
      <div className="space-y-3 blur-[3px]">
        <div className="h-4 w-1/2 rounded bg-slate-300" />
        {section === "rankings" || section === "compare" || section === "search"
          ? [0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="h-7 w-7 rounded-lg bg-pink-200" />
                <div className="h-3 flex-1 rounded bg-slate-200" />
                <div className="h-3 w-10 rounded bg-slate-300" />
              </div>
            ))
          : bars.map((w, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="h-3 w-20 rounded bg-slate-200" />
                <div className="h-2.5 flex-1 rounded-full bg-slate-100">
                  <div className="h-2.5 rounded-full bg-pink-300" style={{ width: `${w}%` }} />
                </div>
              </div>
            ))}
      </div>
    </div>
  );
}

function useWays(returnTo) {
  const { loginWithRedirect } = useAuth0();
  const back = safeNext(returnTo) || "/explore";
  return {
    signUp: () => loginWithRedirect({ appState: { returnTo: back }, authorizationParams: { screen_hint: "signup" } }),
    logIn: () => loginWithRedirect({ appState: { returnTo: back } }),
  };
}

// The sign-up action on its own (Explore > Email's "More markets and look-backs with a free account" chip).
export const useSignUp = (returnTo) => useWays(returnTo).signUp;

function Ways({ returnTo, autoFocus = false }) {
  const { signUp, logIn } = useWays(returnTo);
  const first = useRef(null);
  useEffect(() => {
    if (autoFocus) first.current?.focus();
  }, [autoFocus]);
  return (
    <div className="flex flex-wrap gap-3">
      <button ref={first} type="button" onClick={signUp} className={btn.primary}>Sign up free</button>
      <button type="button" onClick={logIn} className={btn.secondary}>Sign in</button>
      <SampleLink />
    </div>
  );
}

// A sheet: a bottom sheet on phones, a centred dialog from sm up. Esc, the backdrop and Close dismiss it.
export function Sheet({ title, line, preview = null, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-slate-900/40" aria-hidden="true" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="signup-sheet-title"
        className="relative w-full max-w-md space-y-4 rounded-t-2xl bg-white p-5 pt-12 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl"
      >
        <div className="absolute left-1/2 top-3 h-1.5 w-10 -translate-x-1/2 rounded-full bg-slate-300 sm:hidden" aria-hidden="true" />
        {preview}
        <div className="space-y-1">
          <h2 id="signup-sheet-title" className="flex items-center gap-2 text-lg font-semibold text-slate-900">
            <LockIcon className="h-4 w-4 flex-none text-pink-700" />
            {title}
          </h2>
          <p className="text-sm text-slate-700">{line}</p>
        </div>
        {children}
        <button type="button" onClick={onClose} className="absolute right-2 top-1 inline-flex h-11 w-11 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100" aria-label="Close">
          ×
        </button>
      </div>
    </div>,
    document.body,
  );
}

export function SignUpSheet({ section, returnTo, onClose }) {
  return (
    <Sheet title={TITLE[section] || TITLE.rankings} line={LINE[section] || LOCKED_LINE}
      preview={section === "star" ? null : <BlurredPreview section={section} />} onClose={onClose}>
      <Ways returnTo={returnTo} autoFocus />
    </Sheet>
  );
}

// R9 (audit 2026-12-29): a sector link the visitor cannot open signed out ("/explore/when?sector=retail") shows this
// in place of the figures: the sector's name and the two ways in. Never the all-market figures under that name.
export function SectorGate({ label, returnTo }) {
  return (
    <div className="relative" data-sector-gate>
      <BlurredPreview section="filters" className="min-h-[16rem]" />
      <div className="absolute inset-0 flex items-center justify-center p-4">
        <div className="max-w-md space-y-3 rounded-2xl border border-slate-200 bg-white/95 p-5 text-center shadow-lg">
          <h2 className="flex items-center justify-center gap-2 text-lg font-semibold text-slate-900">
            <LockIcon className="h-4 w-4 text-pink-700" />
            {label} view needs a free account
          </h2>
          <p className="text-sm text-slate-700">Sign up free to see when {label.toLowerCase()} brands push, hour by hour, against the same weeks last year.</p>
          <div className="flex justify-center">
            <Ways returnTo={returnTo} />
          </div>
        </div>
      </div>
    </div>
  );
}

// What a locked URL shows in the page: the blurred preview with the same two ways in (the sheet opens over it).
export function LockedSection({ section, returnTo }) {
  const [open, setOpen] = React.useState(true);
  return (
    <div className="relative">
      <BlurredPreview section={section} className="min-h-[16rem]" />
      <div className="absolute inset-0 flex items-center justify-center p-4">
        <div className="max-w-md space-y-3 rounded-2xl border border-slate-200 bg-white/95 p-5 text-center shadow-lg">
          <h2 className="flex items-center justify-center gap-2 text-lg font-semibold text-slate-900">
            <LockIcon className="h-4 w-4 text-pink-700" />
            {TITLE[section] || TITLE.rankings}
          </h2>
          <p className="text-sm text-slate-700">{LINE[section] || LOCKED_LINE}</p>
          <div className="flex justify-center">
            <Ways returnTo={returnTo} />
          </div>
        </div>
      </div>
      {open && <SignUpSheet section={section} returnTo={returnTo} onClose={() => setOpen(false)} />}
    </div>
  );
}
