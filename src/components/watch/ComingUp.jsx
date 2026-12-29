// "Coming up": what brands did at this point last year, moved onto this year's calendar, as a 4-week timeline.
// Watchlist customers see their watched brands (one brand on its page); everyone else sees a sector view with no
// brand names. Sale days are shown on their day, seasonal themes on their week. Every line comes from the API
// (GET /web/watch/coming-up) and says how many of the years we can see the brand did it: last year's fact, not a promise.
// Draws nothing while the API has the feature off (404) or has no data yet.
import React, { useEffect, useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { Link } from "react-router-dom";

import { API_URL, MARKET_PICKERS } from "../../flags.js";
import { COMING_SOON, isComingSoon, marketName } from "../../utils/marketList.js";
import { FOOTNOTE, confidenceText, hasComingItems, sectorPayloadOk, shortDay, timeline, watchGet } from "../../utils/comingUp";

function Pill({ children, tone = "slate" }) {
  const cls = tone === "pink" ? "border-pink-200 bg-pink-50 text-pink-800" : "border-slate-200 bg-slate-50 text-slate-700";
  return <span className={`inline-flex shrink-0 items-center self-start rounded-full border px-2 py-0.5 text-xs font-semibold ${cls}`}>{children}</span>;
}

function Timeline({ cols, brands }) {
  return (
    <ol className="grid grid-cols-1 gap-2 sm:grid-cols-4" aria-label="Next 4 weeks">
      {cols.map((c, i) => (
        <li key={c.start} className={`min-w-0 rounded-xl border p-3 ${i === 0 ? "border-pink-200 bg-pink-50/40" : "border-slate-200 bg-slate-50/60"}`}>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">{i === 0 ? "This week" : c.label}</p>
          {c.items.length ? (
            <ul className="mt-2 space-y-2">
              {c.items.map((x) => (
                <li key={`${x.slug || ""}-${x.moment}`} className="min-w-0">
                  <span className={`block text-xs font-semibold ${x.dated ? "text-pink-800" : "text-slate-600"}`}>{x.dated ? x.chip : "During the week"}</span>
                  <span className="block truncate text-sm font-semibold text-slate-900">{brands ? `${x.app}: ${x.name}` : x.name}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-slate-500" aria-label="Nothing this week">–</p>
          )}
        </li>
      ))}
    </ol>
  );
}

// `sector`: the market picked elsewhere on the page (Watch's "This week in" picker, audit 2026-12-29 row 7). When set,
// it decides the sector and the card's own sector switch is not shown.
export default function ComingUp({ brand = null, sector: picked = "", className = "" }) {
  const { isAuthenticated, getAccessTokenSilently } = useAuth0();
  // ?sector= opens a sector's view (the sector switch on /tools/calendar links here, audit 2026-12-29 C5)
  const [sector, setSector] = useState(() => {
    if (!MARKET_PICKERS || brand || typeof window === "undefined") return "";
    const k = (new URLSearchParams(window.location.search).get("sector") || "").trim().toLowerCase();
    return /^[a-z0-9_-]{1,48}$/.test(k) && !isComingSoon(k) ? k : "";
  });
  const [state, setState] = useState({ loading: true });
  const active = !brand && picked ? picked : sector;

  useEffect(() => {
    let live = true;
    const q = new URLSearchParams();
    if (brand) q.set("brand", brand);
    if (active) q.set("sector", active);
    const qs = q.toString();
    setState((s) => ({ ...s, loading: true }));
    watchGet(API_URL, `/coming-up${qs ? `?${qs}` : ""}`, isAuthenticated ? () => getAccessTokenSilently() : null)
      .then((r) => live && setState({ loading: false, ok: r.ok, status: r.status, body: r.body }))
      .catch(() => live && setState({ loading: false, ok: false, status: 0 }));
    return () => {
      live = false;
    };
  }, [brand, active, isAuthenticated, getAccessTokenSilently]);

  if (state.loading && !state.body) return null;
  if (!state.ok || !state.body) return null;
  const b = state.body;
  const brands = b.view === "brands";
  if (brand && !brands) return null; // a brand page only shows the watched brand's own lines
  if (!brands && !sectorPayloadOk(b)) return null;
  const items = b.items || [];
  const cols = timeline(items, b.from);
  if (!hasComingItems(cols)) return null; // nothing in any of the 4 weeks: no card at all

  return (
    <section id="coming-up" className={`min-w-0 scroll-mt-20 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 ${className}`} aria-labelledby="coming-up-h">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="coming-up-h" className="text-lg font-semibold text-slate-950">Coming up</h2>
          <p className="text-sm max-sm:text-base text-slate-700">
            {brands
              ? `What ${brand ? "this brand" : "your rivals"} did at this point last year, on this year's calendar.`
              : `What ${(MARKET_PICKERS ? marketName(b.sector, b.sector_label) : b.sector_label || "").toLowerCase() || "these"} brands did at this point last year, on this year's calendar.`}{" "}
            <span className="text-slate-600">
              {shortDay(b.from)} to {shortDay(b.to)}.
            </span>
          </p>
        </div>
        {!brands && !picked && (b.sectors || []).length > 1 ? (
          <label className="text-sm text-slate-700">
            <span className="mr-2">Sector</span>
            <select
              value={b.sector}
              onChange={(e) => setSector(e.target.value)}
              className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 sm:min-h-[36px]"
            >
              {b.sectors.filter((s, i, a) => !MARKET_PICKERS || a.findIndex((x) => marketName(x.key, x.label) === marketName(s.key, s.label)) === i).map((s) => {
                // one market list (utils/marketList.js): its names; "coming soon" markets listed but not selectable
                const soon = MARKET_PICKERS && isComingSoon(s.key) && s.key !== b.sector;
                const label = MARKET_PICKERS ? marketName(s.key, s.label) : s.label;
                return (
                  <option key={s.key} value={s.key} disabled={soon || undefined}>
                    {soon ? `${label} (${COMING_SOON.toLowerCase()})` : label}
                  </option>
                );
              })}
            </select>
          </label>
        ) : null}
      </div>

      <Timeline cols={cols} brands={brands} />

      <ul className="divide-y divide-slate-100 border-t border-slate-100">
          {items.map((x) => (
            <li key={`${x.slug || ""}-${x.moment}-l`} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
              <p className="min-w-0 text-sm max-sm:text-base text-slate-800">{x.line}</p>
              {brands ? <Pill tone="pink">{confidenceText(x)}</Pill> : <Pill>{x.dated ? x.when : "Week only"}</Pill>}
            </li>
          ))}
        </ul>

      <p className="text-xs text-slate-600">
        {brands
          ? FOOTNOTE
          : "Sale days are shown on their day, seasonal themes by week. Brand by brand, with dates and discounts, comes with Watchlist."}
      </p>
      {!brands ? (
        <Link to="/pricing" className="inline-flex min-h-[44px] items-center text-sm font-semibold text-pink-700 hover:underline max-sm:text-base">
          See your rivals&apos; calendar with Watchlist&nbsp;→
        </Link>
      ) : null}
    </section>
  );
}
