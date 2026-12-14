// The star toggle (decision 37): on every brand page (/watch/:slug) and in the brand picker results. Signed out it
// opens the sign-up sheet; a free account starring past its limit gets the upgrade sheet.
import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";

import { Sheet, SignUpSheet } from "../explore/SignUpGate";
import { btn } from "../ui/tokens";
import { isStarred } from "../../utils/starred";
import { useStarred } from "./useStarred";

export const UPGRADE_LINE = "Watchlist follows more brands, each against its usual week, with full history and alerts.";

export function UpgradeSheet({ limit = 3, onClose }) {
  return (
    <Sheet title={`Free accounts follow ${limit} brands`} line={UPGRADE_LINE} onClose={onClose}>
      <div className="flex flex-wrap gap-3">
        <Link to="/pricing" className={btn.primary}>See Watchlist</Link>
        <Link to="/settings/account" className={btn.secondary}>Manage starred brands</Link>
      </div>
    </Sheet>
  );
}

export function StarIcon({ on, className = "h-5 w-5" }) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden="true">
      <path
        d="M10 2.2l2.4 4.9 5.4.8-3.9 3.8.9 5.4L10 14.6l-4.8 2.5.9-5.4-3.9-3.8 5.4-.8z"
        fill={on ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// The sheets a star can open, for pages that place stars themselves.
export function useStarSheets() {
  const [sheet, setSheet] = useState(null);
  const { pathname, search } = useLocation();
  const s = useStarred();
  const onResult = (r) => (r === "signup" || r === "upgrade" ? setSheet(r) : null);
  const sheets =
    sheet === "signup" ? (
      <SignUpSheet section="star" returnTo={pathname + search} onClose={() => setSheet(null)} />
    ) : sheet === "upgrade" ? (
      <UpgradeSheet limit={s.limit ?? 3} onClose={() => setSheet(null)} />
    ) : null;
  return { onResult, sheets, starred: s };
}

// compact: the icon-only star for picker rows.
export default function StarButton({ brand, compact = false, className = "" }) {
  const { onResult, sheets, starred: s } = useStarSheets();
  const on = s.signedIn && isStarred(s.brands, brand);
  const label = on ? `Unstar ${brand}` : `Star ${brand}`;
  const click = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    onResult(await s.toggle(brand));
  };
  return (
    <>
      {compact ? (
        <button type="button" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={click} aria-label={label} aria-pressed={on}
          className={`inline-flex h-10 w-10 flex-none items-center justify-center rounded-full ${on ? "text-pink-700" : "text-slate-600"} hover:bg-pink-50 ${className}`}>
          <StarIcon on={on} />
        </button>
      ) : (
        <button type="button" onClick={click} aria-pressed={on}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-sm font-semibold transition ${
            on ? "border-pink-700 bg-pink-50 text-pink-800" : "border-slate-300 bg-white text-slate-900 hover:border-slate-900"
          } ${className}`}>
          <StarIcon on={on} className="h-4 w-4" />
          {on ? "Starred" : "Star to follow"}
        </button>
      )}
      {sheets}
    </>
  );
}
