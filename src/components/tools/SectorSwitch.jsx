// Sector switch on the free tools (UI/UX audit 2026-12-29, C5): /tools/send-times and /tools/calendar are retail
// tools; the other markets open where their figures live (Explore > When, Watch > Coming up). Names, order, the
// short-drama tag and "coming soon" come from the one market list (utils/marketList.js). A market with no page for
// this tool (hrefFor returns null) is left out. Behind MARKET_PICKERS (the page checks it).
import React from "react";
import { Link } from "react-router-dom";

import { COMING_SOON, pickerMarkets } from "../../utils/marketList.js";

const pill = "inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 rounded-full px-4 text-[15px] font-semibold";

export default function SectorSwitch({ current = "retail", hrefFor, label = "Market" }) {
  const options = pickerMarkets(null).filter((o) => o.soon || o.key === current || hrefFor(o.key));
  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-2" data-sector-switch>
      <span className="mr-1 text-[15px] text-slate-600">{label}</span>
      {options.map((o) => {
        const tag = o.tag ? <span className="rounded-full bg-white/70 px-1.5 py-px text-xs font-medium text-slate-700 ring-1 ring-slate-200">{o.tag}</span> : null;
        if (o.key === current)
          return (
            <span key={o.key} aria-current="page" className={`${pill} bg-pink-700 text-white`}>
              {o.label}
            </span>
          );
        if (o.soon)
          return (
            <span key={o.key} aria-disabled="true" className={`${pill} cursor-not-allowed border border-dashed border-slate-300 bg-slate-50 text-slate-500`}>
              {o.label}
              <span className="text-xs font-medium">{COMING_SOON.toLowerCase()}</span>
            </span>
          );
        return (
          <Link key={o.key} to={hrefFor(o.key)} className={`${pill} border border-slate-300 bg-white text-slate-900 hover:border-slate-900`}>
            {o.label}
            {tag}
          </Link>
        );
      })}
    </nav>
  );
}
