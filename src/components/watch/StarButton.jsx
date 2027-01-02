// The star toggle (decision 37): on every brand page (/watch/:slug) and in the brand picker results. Signed out it
// opens the sign-up sheet; a free account starring past its limit gets the upgrade sheet.
import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";

import { Sheet, SignUpSheet } from "../explore/SignUpGate";
import { btn } from "../ui/tokens";
import { PLAN_LIMITS, numberWord } from "../../constants.js";
import { isStarred, starCountText } from "../../utils/starred";
import { useStarred } from "./useStarred";
import { RUN7_WEB, RUN9_BRIEF } from "../../flags.js";

export const UPGRADE_LINE = `Watchlist follows ${numberWord(PLAN_LIMITS.watchlistBrands)} brands, each against its own usual week, with full history.`;

export function UpgradeSheet({ limit = PLAN_LIMITS.freeStars, tier = "free", onClose }) {
  // Persona run 9 (R9-9): a Watchlist customer's stars are its list of five brands; a full list is not an upgrade.
  if (RUN9_BRIEF && tier === "paid")
    return (
      <Sheet title={`Your Watchlist follows ${numberWord(limit)} brands`} line="Unstar one, or change your list on Watch, to add another." onClose={onClose}>
        <div className="flex flex-wrap gap-3">
          <Link to="/watch#edit" className={btn.primary}>Change your list</Link>
        </div>
      </Sheet>
    );
  return (
    <Sheet title={`You have used ${limit} of ${limit} free stars`} line={UPGRADE_LINE} onClose={onClose}>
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
      <UpgradeSheet limit={s.limit ?? PLAN_LIMITS.freeStars} tier={s.tier} onClose={() => setSheet(null)} />
    ) : null;
  return { onResult, sheets, starred: s };
}

// Audit 2026-12-29 signed-in row 12: when the stars could not be read (after one retry), say so with a Retry button
// instead of showing "No starred brands yet" / "Star to follow" for brands the user did star.
export function StarsLoadError({ onRetry, className = "" }) {
  return (
    <p role="status" className={`flex flex-wrap items-center gap-x-2 text-sm text-slate-700 ${className}`}>
      Couldn&apos;t load your stars.
      <button type="button" onClick={onRetry} className="inline-flex min-h-[44px] items-center font-semibold text-pink-700 hover:underline">
        Retry
      </button>
    </p>
  );
}

// compact: the icon-only star for picker rows.
export default function StarButton({ brand, compact = false, className = "" }) {
  const { onResult, sheets, starred: s } = useStarSheets();
  const on = s.signedIn && isStarred(s.brands, brand);
  if (s.signedIn && s.error === "load" && !compact) return <StarsLoadError onRetry={s.reload} className={className} />;
  // Free accounts see their count before the cap ("2 of 3 free stars"); Watchlist (no limit) sees nothing.
  const count = s.signedIn && !s.loading ? starCountText(s.brands, s.limit, s.tier) : null;
  const label = on ? `Unstar ${brand}` : `Star ${brand}`;
  // Run 7 (bug 1): a star that failed to save (the API refused it) used to leave the button unpressed with no word.
  const [failed, setFailed] = useState(false);
  const click = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setFailed(false);
    const r = await s.toggle(brand);
    if (RUN7_WEB && r === "error") setFailed(true);
    onResult(r);
  };
  return (
    <>
      {compact ? (
        <button type="button" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={click} aria-label={label} aria-pressed={on}
          className={`inline-flex h-11 w-11 flex-none items-center justify-center rounded-full ${on ? "text-pink-700" : "text-slate-600"} hover:bg-pink-50 ${className}`}>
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
      {count && !compact ? <span className={`ml-3 text-sm text-slate-600 ${className}`}>{count}</span> : null}
      {failed ? (
        <span role="alert" className={`${compact ? "sr-only" : "ml-3"} text-sm font-semibold text-red-800`}>
          Couldn{"\u2019"}t save your star. Please try again.
        </span>
      ) : null}
      {sheets}
    </>
  );
}
