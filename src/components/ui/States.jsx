// One loading, empty and error state for every page (2026-12 rebuild). Use these instead of a bare spinner,
// a "0 of 0" pager or four empty tiles. Copy rules: no capture words, no counts.
import React from "react";
import { btn } from "./tokens";

export function Spinner({ className = "h-10 w-10" }) {
  return <span className={`inline-block animate-spin rounded-full border-2 border-pink-200 border-t-pink-700 ${className}`} aria-hidden="true" />;
}

// full: fills the viewport (route fallback, auth check). Otherwise a compact block inside a card or section.
export function LoadingState({ label = "Loading…", full = false, className = "" }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-3 text-center ${full ? "min-h-[60dvh] py-16" : "py-10"} ${className}`}
    >
      <Spinner />
      <p className="text-sm text-slate-600">{label}</p>
    </div>
  );
}

// Shown when a list or chart has nothing to show. `action` is an optional {label, onClick | href | to} or a node.
export function EmptyState({ title = "Nothing to show yet", children, action = null, className = "" }) {
  return (
    <div className={`rounded-2xl border border-dashed border-slate-300 bg-white/80 px-5 py-8 text-center ${className}`}>
      <p className="text-base font-semibold text-slate-900">{title}</p>
      {children ? <div className="mt-1 text-sm text-slate-600">{children}</div> : null}
      {action ? <div className="mt-4 flex justify-center">{renderAction(action, btn.secondary)}</div> : null}
    </div>
  );
}

export function ErrorState({ title = "This couldn't be loaded", children = "Please try again in a moment.", onRetry, className = "" }) {
  return (
    <div role="alert" className={`rounded-2xl border border-pink-200 bg-pink-50 px-5 py-6 text-center ${className}`}>
      <p className="text-base font-semibold text-slate-900">{title}</p>
      {children ? <div className="mt-1 text-sm text-slate-700">{children}</div> : null}
      {onRetry ? (
        <div className="mt-4 flex justify-center">
          <button type="button" className={btn.secondary} onClick={onRetry}>
            Try again
          </button>
        </div>
      ) : null}
    </div>
  );
}

// Suspense fallback for lazy routes (one shared loading state).
export function RouteFallback() {
  return <LoadingState full />;
}

function renderAction(action, cls) {
  if (React.isValidElement(action)) return action;
  if (action.href)
    return (
      <a className={cls} href={action.href}>
        {action.label}
      </a>
    );
  return (
    <button type="button" className={cls} onClick={action.onClick}>
      {action.label}
    </button>
  );
}
