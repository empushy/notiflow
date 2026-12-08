// /terms/watchlist: NotiFlow Watchlist terms of sale v2.0 (decision 24, ported from the parked www rewrite; the www
// site is unchanged). The text lives in src/content/watchlist-terms.html (our own static HTML, no user input).
// NEEDS KIERAN'S LEGAL READ, and "[publication date]" must be filled before it is relied on.
import React from "react";
import PublicShell from "../components/layout/PublicShell";
import TERMS_HTML from "../content/watchlist-terms.html?raw";

const prose =
  "max-w-3xl text-[16px] leading-relaxed text-slate-700 " +
  "[&_h1]:text-3xl [&_h1]:font-extrabold [&_h1]:tracking-tight [&_h1]:text-slate-950 sm:[&_h1]:text-4xl " +
  "[&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-slate-900 " +
  "[&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-6 " +
  "[&_a]:font-semibold [&_a]:text-pink-700 [&_a]:underline-offset-4 hover:[&_a]:underline [&_strong]:text-slate-900";

export default function WatchlistTerms() {
  return (
    <PublicShell
      title="Watchlist: terms of sale"
      description="Terms of sale for NotiFlow Watchlist: EUR 99 a month for up to five brands, cancel any time."
      path="/terms/watchlist"
      noindex
      width="max-w-5xl"
      innerClassName="px-6 lg:px-8 pt-10 pb-16"
    >
      <article className={prose} dangerouslySetInnerHTML={{ __html: TERMS_HTML }} />
    </PublicShell>
  );
}
