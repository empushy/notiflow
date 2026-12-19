// The Watchlist sample card (decision 22): insights' about-card display fields only (src/data/watchlistSample.json;
// the checks and build notes stay internal because this repo is public). One anonymised brand: shares, an index and
// an hour, no counts, no dates beyond the year. HTML text, so it reads at every width.
// Used on /about and in the landing hero (Kieran, 8 Dec 2026: the hero visual should be easy to read and simple).
//   <WatchlistSampleCard />            card + caption + closed method note
import React from "react";
import WATCHLIST_SAMPLE from "../../data/watchlistSample.json";
import { btn } from "./tokens";

export default function WatchlistSampleCard({ className = "mx-auto w-full max-w-md" }) {
  const d = WATCHLIST_SAMPLE;
  return (
    <figure className={className}>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.10)]">
        <div className="flex h-1.5" aria-hidden="true">
          <span className="w-3/4 bg-pink-500" />
          <span className="w-1/4 bg-amber-400" />
        </div>
        <div className="p-5 sm:p-6">
          <p className="text-sm text-slate-600">{d.heading}</p>
          <p className="mt-0.5 text-xl font-bold tracking-tight text-slate-950">{d.brand_label}</p>
          <p className="text-sm text-slate-600">{d.market_label}</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {d.tiles.map((t) => (
              <div key={t.label} className="rounded-xl bg-pink-50 px-3.5 py-3">
                <p className="text-[1.75rem] font-extrabold leading-none tracking-tight text-pink-700">{t.value}</p>
                <p className="mt-1.5 text-sm leading-snug text-slate-700">{t.label}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-xl bg-amber-50 px-3.5 py-3">
            <p className="text-sm font-semibold text-slate-900">{d.alerts_heading}</p>
            <ul className="mt-1.5 space-y-1 text-[15px] leading-snug text-slate-700">
              {d.alerts.map((a) => (
                <li key={a} className="flex gap-2">
                  <span aria-hidden="true" className="mt-[7px] h-2 w-2 flex-none rounded-sm bg-pink-500" />
                  {a}
                </li>
              ))}
            </ul>
          </div>
          <p className="mt-3 text-[13px] leading-snug text-slate-600">{d.coverage_label}</p>
        </div>
      </div>
      <figcaption className="mt-3 text-sm text-slate-600">
        {d.caption}
        <details className="mt-1">
          <summary className={`${btn.link} min-h-[44px] cursor-pointer py-3 text-base sm:text-sm`}>How this was built</summary>
          <p className="mt-1 text-[13px] leading-snug text-slate-600">{d.method_note}</p>
        </details>
      </figcaption>
    </figure>
  );
}
