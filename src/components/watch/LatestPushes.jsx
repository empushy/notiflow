// "Latest pushes" (decision 37): the newest pushes across brands, one per brand, free for everyone. At the top of
// Watch (signed in) and on the landing page (signed out). Refreshes every 60 s while the tab is visible; hidden when
// the API has nothing to show (never an empty frame). Pushes with more than one masked detail are skipped (utils/masks).
// `market` (Watch: the market picked in "This week in"): that market's pushes; every market when it has none right now.
import React, { useEffect, useState } from "react";

import PushCard from "./PushCard";
import { stripAsk, stripPushes } from "../../utils/masks";
import { fetchRecentPushes } from "../../utils/starred";

const EVERY_MS = 60000;

export default function LatestPushes({ limit = 4, market = "", marketLabel = "", className = "", headingClass = "text-lg font-semibold text-slate-900" }) {
  const [rows, setRows] = useState(null);
  const [inMarket, setInMarket] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        let r = market ? stripPushes(await fetchRecentPushes(stripAsk(limit), undefined, market), limit) : [];
        const own = r.length > 0;
        if (!own) r = stripPushes(await fetchRecentPushes(stripAsk(limit)), limit);
        if (!live) return;
        setRows(r);
        setInMarket(own);
        setNow(Date.now());
      } catch {
        if (live) setRows((x) => x || []);
      }
    };
    load();
    const t = setInterval(() => document.visibilityState === "visible" && load(), EVERY_MS);
    const onVis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      live = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [limit, market]);
  if (!rows || !rows.length) return null;
  return (
    <section aria-labelledby="latest-h" className={`space-y-3 ${className}`}>
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h2 id="latest-h" className={headingClass}>Latest pushes</h2>
        <p className="flex items-center gap-1.5 text-sm text-slate-600">
          <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
          {inMarket && marketLabel ? `The newest pushes in ${marketLabel}, updated every minute` : "The newest pushes from brands we track, updated every minute"}
        </p>
      </div>
      <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
        {rows.map((p) => (
          <li key={p.id} className="w-[78%] flex-none snap-start sm:w-auto">
            <PushCard p={p} now={now} />
          </li>
        ))}
      </ul>
    </section>
  );
}
