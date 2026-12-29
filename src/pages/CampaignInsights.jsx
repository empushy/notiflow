// Campaign Insights (decision 33; rebuilt 2026-12-11 on the campaign-type model). Hidden unless
// VITE_FEATURE_CAMPAIGN_INSIGHTS=1 (routes.jsx; Kieran decides) and the API's CAMPAIGN_INSIGHTS_ENABLED=1.
// One call, GET /web/campaign-types/markets: per market, the "at least" share of each label the API sends (2026-12-28:
// news / editorial and discount, only in markets where each passed its hand check; floors, never counts; each app counts equally; markets with at
// least 5 apps). Free: the last full month, 5-point steps. Watchlist: whole points, other months, by week and one
// brand next to the markets. The old page (61 free-form types from a 2025 one-off run) is gone: those labels are
// never shown (insight-labels plan 2026-12-10).
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

import AppShell from "../components/layout/AppShell";
import { PageHead } from "../components/ui/PageHead";
import { ErrorState } from "../components/ui/States";
import { ShareBars, WeeklyFloors } from "../components/watch/BrandRhythm";
import { API_URL } from "../flags.js";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const monthText = (m) => (m && /^\d{4}-\d{2}$/.test(m) ? `${MONTHS[parseInt(m.slice(5), 10) - 1]} ${m.slice(0, 4)}` : "");
const prevMonths = (last, n) => {
  if (!last) return [];
  let [y, m] = last.split("-").map(Number);
  const out = [];
  for (let i = 0; i < n; i += 1) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    m -= 1;
    if (!m) {
      m = 12;
      y -= 1;
    }
  }
  return out;
};

export async function fetchCampaignTypes({ month, brand, token, base = API_URL, fetchImpl = globalThis.fetch }) {
  const q = new URLSearchParams();
  if (month) q.set("month", month);
  if (brand) q.set("brand", brand);
  const r = await fetchImpl(`${base}/web/campaign-types/markets?${q}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!r.ok) throw new Error(`campaign types ${r.status}`);
  return r.json();
}

export default function CampaignInsights() {
  const { getAccessTokenSilently, isAuthenticated } = useAuth0();
  const [month, setMonth] = useState(null);
  const [brand, setBrand] = useState("");
  const [asked, setAsked] = useState("");
  const [state, setState] = useState({ loading: true });
  const [last, setLast] = useState(null);

  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true }));
    (async () => {
      let token = null;
      if (isAuthenticated) {
        try {
          token = await getAccessTokenSilently();
        } catch {
          token = null;
        }
      }
      try {
        const data = await fetchCampaignTypes({ month, brand: asked, token });
        if (!live) return;
        if (!month) setLast(data.month);
        setState({ loading: false, data });
      } catch {
        live && setState({ loading: false, error: true });
      }
    })();
    return () => {
      live = false;
    };
  }, [month, asked, isAuthenticated, getAccessTokenSilently]);

  const d = state.data;
  const paid = d && d.tier === "paid";
  return (
    <AppShell title="Campaign types by market" path="/campaign-insights" width="max-w-3xl" className="space-y-6">
      <PageHead kicker="Explore" title="What pushes are for, by market" purpose="The share of news and discount pushes in each market." />

      {paid && (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            setAsked(brand.trim());
          }}
        >
          <label className="text-sm font-semibold text-slate-900">
            Month
            <select
              className="mt-1 block rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              value={month || last || ""}
              onChange={(e) => setMonth(e.target.value)}
            >
              {prevMonths(last, 6).map((m) => (
                <option key={m} value={m}>
                  {monthText(m)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-semibold text-slate-900">
            Brand
            <input
              className="mt-1 block rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              value={brand}
              placeholder="e.g. Zara"
              onChange={(e) => setBrand(e.target.value)}
            />
          </label>
          <button type="submit" className="min-h-[40px] rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white">
            Show
          </button>
        </form>
      )}

      {state.loading && !d ? (
        <div className="h-56 animate-pulse rounded-xl bg-slate-100" aria-busy="true" aria-label="Loading" />
      ) : state.error ? (
        <ErrorState title="We couldn't load campaign types" onRetry={() => setMonth((m) => m)}>
          Try again in a moment.
        </ErrorState>
      ) : (
        <div className="space-y-8">
          <p className="text-sm text-slate-600">
            {monthText(d.month)}. At least this share of each market&apos;s pushes: our campaign-type model names a type only
            when it is confident, so these are floors. Each app counts equally.
          </p>
          {d.brand && d.brand.items ? (
            <section aria-labelledby="ci-brand" className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5">
              <h2 id="ci-brand" className="text-lg font-semibold text-slate-900">{d.brand.name}</h2>
              <ShareBars items={d.brand.items} atLeast />
            </section>
          ) : d.brand ? (
            <p className="text-sm text-slate-700">No campaign types for {d.brand.name} in {monthText(d.month)} yet.</p>
          ) : null}
          {d.markets.length ? (
            <ul className="grid gap-6 sm:grid-cols-2">
              {d.markets.map((m) => (
                <li key={m.key} className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5">
                  <h2 className="text-base font-semibold text-slate-900">{m.label}</h2>
                  <ShareBars items={m.items} atLeast />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-700">No campaign types for {monthText(d.month)} yet.</p>
          )}
          {paid && d.weekly && d.weekly.length > 1 ? <WeeklyFloors weeks={d.weekly} /> : null}
          {!paid && (
            <p className="text-sm text-slate-700">
              Other months, week by week and one brand next to its market come with Watchlist.{" "}
              <Link to="/pricing" className="font-semibold text-pink-700 hover:underline">
                See pricing&nbsp;→
              </Link>
            </p>
          )}
        </div>
      )}
    </AppShell>
  );
}
