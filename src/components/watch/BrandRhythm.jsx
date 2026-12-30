// The free part of the brand page (decision 33; was Brand Insights): how often one brand pushes, when, and what
// about. One call, GET /web/brands/breakdown?brand=&days= (shares and indices only). The server decides the tier
// from the sign-in token: free sees the top 3 labels per tab, Watchlist customers see every label. Tabs with no
// labels in the window are not sent, so none shows empty.
// Campaign types (2026-12-11) come from the campaign-type model (API campaign_types): tabs with at_least: true show
// floors ("at least 20%"); free gets them in 5-point steps, Watchlist whole points plus a weekly view.
import React, { useEffect, useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { Link } from "react-router-dom";
import { Bar, BarChart, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { API_URL, MARKET_FALLBACK, RUN4_WEB } from "../../flags.js";
import { fmtDublinDate, fmtDublinDayShort } from "../../utils/dublinTime";
import { ErrorState } from "../ui/States";
import { activeDayBand, dayShort, dayTick, dayVsAverage, isSparseWindow } from "../../utils/pace";
import { busiestDays } from "../../utils/vizInsights";
import { MarketFallback } from "../explore/MarketTeaser";

const BAR = "#F98EB7"; // pink-300: the days
const BAR_STRONG = "#D10B57"; // pink-700: the busiest day (emphasis)
const REF = "#334155"; // slate-700: the brand's average day
const TICK = { fontSize: 12, fill: "#475569" }; // slate-600 on white: 7.6:1
const WINDOWS = [
  [7, "7 days"],
  [14, "14 days"],
  [30, "30 days"],
  [90, "3 months"],
];
const pctText = (v) => (v > 0 && v < 0.005 ? "<1%" : `${Math.round((v || 0) * 100)}%`);
const hh = (h) => `${String(h).padStart(2, "0")}:00`;

async function fetchBreakdown(brand, days, token) {
  const r = await fetch(`${API_URL}/web/brands/breakdown?${new URLSearchParams({ brand, days: String(days) })}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!r.ok) throw new Error(`breakdown ${r.status}`);
  return r.json();
}

// Each day against the brand's own average day. One series: bars in one hue, the busiest day emphasised, a solid
// reference line at the average day, y ticks "avg", "2×"..., a date tick each week. No index numbers on screen
// (decision 47: a bare "100" read like a count).
// Today is still running, so it is left off the chart until it ends (real-data UX test 2026-12-19: today showed as
// an empty bar at the end of every brand's chart, read as "stopped pushing"). Tied busiest days all stand out.
const todayIrish = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Dublin" });
export function DailyIndexChart({ days, busiest }) {
  const today = todayIrish();
  const topDays = new Set(busiestDays(days).map((d) => d.date));
  if (busiest && !topDays.size) topDays.add(busiest.date);
  const data = (days || []).filter((d) => d.date !== today).map((d) => ({ ...d, label: fmtDublinDayShort(d.date) }));
  const cut = data.length < (days || []).length;
  const top = Math.max(200, ...data.map((d) => d.index || 0));
  const ticks = [];
  for (let t = 0; t <= Math.ceil(top / 100) * 100; t += 100) ticks.push(t);
  // Signed-in audit 2026-12-29 row 14: the API sends index null for a coverage gap. Draw it as a shaded gap, not a 0.
  const hasGap = data.some((d) => d.index == null);
  // Run 4 item 19 (Sinead, The Irish Times): bars that all sit near the line are a steady sender, not a broken chart.
  const vals = data.map((d) => d.index).filter(Number.isFinite);
  const steady = RUN4_WEB && vals.length > 6 && vals.every((v) => v >= 85 && v <= 115);
  if (hasGap) for (const d of data) d.gapBar = d.index == null ? ticks[ticks.length - 1] : null;
  const every = data.length > 31 ? 14 : data.length > 14 ? 7 : data.length > 7 ? 2 : 1;
  const xticks = data.filter((_, i) => (data.length - 1 - i) % every === 0).map((d) => d.label);
  const aria = `Pushes per day against this brand's average day, ${data.length} days.${
    busiest ? ` Busiest: ${fmtDublinDate(busiest.date)}, ${dayVsAverage(busiest.index)}.` : ""
  }`;
  return (
    <figure className="w-full">
      <div className="h-56 w-full" role="img" aria-label={aria}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 12, right: 20, bottom: 0, left: -12 }} barCategoryGap={2}>
          <XAxis dataKey="label" ticks={xticks} interval={0} tick={TICK} tickLine={false} axisLine={{ stroke: "#cbd5e1" }} />
          <YAxis tick={TICK} ticks={ticks} domain={[0, ticks[ticks.length - 1]]} tickFormatter={dayTick} tickLine={false} axisLine={false} width={44} />
          <ReferenceLine
            y={100}
            stroke={REF}
            strokeWidth={1}
          />
          <Tooltip cursor={{ fill: "rgba(15,23,42,0.05)" }} formatter={(v, name) => (name === "gapBar" ? ["Gap in the data", "This day"] : [dayVsAverage(v), "This day"])} labelFormatter={(l, p) => (p && p[0] ? fmtDublinDate(p[0].payload.date) : l)} />
          {hasGap && <Bar dataKey="gapBar" stackId="day" fill="#f1f5f9" isAnimationActive={false} />}
          <Bar dataKey="index" stackId="day" radius={[4, 4, 0, 0]} minPointSize={0} isAnimationActive={false}>
            {data.map((d) => (
              <Cell key={d.date} fill={topDays.has(d.date) ? BAR_STRONG : BAR} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      </div>
      <figcaption className="mt-1 flex items-center gap-2 text-xs text-slate-600">
        <span className="inline-block h-px w-5 bg-slate-700" aria-hidden="true" />
        {RUN4_WEB ? "Each bar is an index: 100 (the line) = this brand's average day." : "The line is this brand's average day."}
        {steady ? " Every day sits close to 100: it sends much the same each day." : ""}
        {hasGap ? " Shaded days are a gap in the data." : ""}{cut ? " Today joins the chart once it ends." : ""}
      </figcaption>
    </figure>
  );
}

// One label per row: name, a bar on one shared baseline, the share. Text in slate, never the bar colour.
export function ShareBars({ items, atLeast = false }) {
  const max = Math.max(...items.map((i) => i.share), 0.0001);
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={i.label}>
          <div className="flex items-center justify-between gap-3 text-sm text-slate-900">
            <span className="min-w-0 truncate font-medium">{i.label}</span>
            <span className="tabular-nums text-slate-700">{atLeast ? `at least ${pctText(i.share)}` : pctText(i.share)}</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-pink-500" style={{ width: `${Math.max(2, Math.round((i.share / max) * 100))}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

// Watchlist: the at-least shares week by week (ISO weeks), one row per week. Shares only.
export function WeeklyFloors({ weeks }) {
  const keys = (weeks[0]?.items || []).map((i) => [i.key, i.label]);
  return (
    <table className="mt-2 w-full max-w-md text-sm">
      <caption className="mb-1 text-left text-slate-600">By week (at least)</caption>
      <thead>
        <tr className="text-left text-slate-600">
          <th scope="col" className="py-1 font-medium">Week</th>
          {keys.map(([k, l]) => (
            <th key={k} scope="col" className="py-1 text-right font-medium">{l}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {weeks.map((w) => (
          <tr key={w.week} className="border-t border-slate-200">
            <th scope="row" className="py-1 text-left font-medium text-slate-900">{w.week}</th>
            {keys.map(([k]) => {
              const it = w.items.find((i) => i.key === k);
              return (
                <td key={k} className="py-1 text-right tabular-nums text-slate-800">{it ? pctText(it.share) : "\u2013"}</td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// "8 Dec", or "8 Dec, +2 tied" when the top value is shared (ties are common on short windows).
function tiedDays(days, busiest) {
  const tied = busiestDays(days);
  const first = tied[0] || busiest;
  const more = tied.length - 1;
  const tail = more > 0 ? `, +${more} tied` : "";
  return `${fmtDublinDayShort(first.date)}${tail}`;
}

// Long label lists (Watchlist sees every label: 20 or more on a busy brand) show the leading eight, the rest on request.
const SHOW = 8;

function Breakdown({ tabs, tier }) {
  const [active, setActive] = useState(tabs[0]?.key);
  const [all, setAll] = useState(false);
  const current = tabs.find((t) => t.key === active) || tabs[0];
  if (!current) return null;
  return (
    <section aria-labelledby="bp-about" className="space-y-4">
      <h2 id="bp-about" className="text-lg font-semibold text-slate-900">
        What the pushes were about
      </h2>
      <div role="tablist" aria-label="Breakdowns" className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            id={`bp-tab-${t.key}`}
            type="button"
            role="tab"
            aria-selected={t.key === current.key}
            aria-controls="bp-panel"
            onClick={() => {
              setActive(t.key);
              setAll(false);
            }}
            className={`min-h-[44px] sm:min-h-[40px] rounded-full border px-3 text-base sm:text-sm font-semibold transition ${
              t.key === current.key ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-800 hover:border-slate-600"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div id="bp-panel" role="tabpanel" aria-labelledby={`bp-tab-${current.key}`} className="max-w-2xl space-y-3">
        {current.at_least ? (
          <p className="text-sm text-slate-600">
            At least this share of the brand&apos;s pushes. Our campaign-type model names a type only when it is confident, so
            these are floors.
          </p>
        ) : (
          <p className="text-sm text-slate-600">Share of this brand&apos;s pushes{tier === "paid" ? "" : ", top labels"}.</p>
        )}
        <ShareBars items={all ? current.items : current.items.slice(0, SHOW)} atLeast={!!current.at_least} />
        {current.items.length > SHOW && (
          <button type="button" onClick={() => setAll((x) => !x)} aria-expanded={all}
            className="inline-flex min-h-[44px] items-center text-sm font-semibold text-pink-700 hover:underline">
            {all ? "Show the leading eight" : `Show all ${current.items.length} labels`}
          </button>
        )}
        {current.weekly && current.weekly.length > 1 ? <WeeklyFloors weeks={current.weekly} /> : null}
        {current.limited ? (
          <p className="text-sm text-slate-700">
            The full breakdown comes with Watchlist.{" "}
            <Link to="/pricing" className="font-semibold text-pink-700 hover:underline">
              See pricing&nbsp;→
            </Link>
          </p>
        ) : null}
      </div>
    </section>
  );
}

// market: the brand's market (key or name, from the brand lookup). With MARKET_FALLBACK, a thin brand (the API's
// `thin`, a quiet window, or no pushes in the window) keeps its own short window and adds its market's figures under
// "Market view: <market> · <brand> joins as history builds" (every-persona A, 2026-12-29).
export default function BrandRhythm({ brand, market = "" }) {
  const { getAccessTokenSilently, isAuthenticated } = useAuth0();
  const [days, setDays] = useState(30);
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    let live = true;
    setState({ loading: true });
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
        const data = await fetchBreakdown(brand, days, token);
        live && setState({ loading: false, data });
      } catch {
        live && setState({ loading: false, error: true });
      }
    })();
    return () => {
      live = false;
    };
  }, [brand, days, isAuthenticated, getAccessTokenSilently]);

  const d = state.data;
  // A quiet window (utils/pace isSparseWindow): bands only, no per-day chart and no × figures (audit 2026-12-29 row 5).
  const sparse = !!d && isSparseWindow(d);
  const thin = !!d && (d.thin === true || sparse || !d.has_data);
  return (
    <div className="space-y-8">
      <section aria-labelledby="bp-rhythm" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="bp-rhythm" className="text-lg font-semibold text-slate-900">
              {sparse ? "How often it pushes" : "Pushes per day against its average day"}
            </h2>
            {d?.window ? (
              <p className="text-sm text-slate-600">
                {fmtDublinDate(d.window.from)} to {fmtDublinDate(d.window.to)}, Irish time
              </p>
            ) : null}
          </div>
          <div role="group" aria-label="Window" className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5">
            {WINDOWS.map(([n, label]) => (
              <button
                key={n}
                type="button"
                aria-pressed={days === n}
                onClick={() => setDays(n)}
                className={`min-h-[44px] sm:min-h-[40px] rounded-md px-3 text-base sm:text-sm font-semibold ${days === n ? "bg-pink-50 text-pink-800" : "text-slate-700 hover:text-slate-950"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {state.loading ? (
          <div className="h-56 animate-pulse rounded-xl bg-slate-100" aria-busy="true" aria-label="Loading" />
        ) : state.error ? (
          <ErrorState title="We couldn't load this brand" onRetry={() => setDays((x) => x)}>
            Try again in a moment.
          </ErrorState>
        ) : !d.has_data ? (
          <p className="text-sm text-slate-700">{MARKET_FALLBACK && market ? "No pushes from this brand in this window yet." : "No pushes from this brand in this window. Try 3 months."}</p>
        ) : sparse ? (
          <dl className="grid grid-cols-2 gap-4 border-t border-slate-200 pt-4">
            <div>
              <dt className="text-sm text-slate-600">Days with a push</dt>
              <dd className="text-xl font-bold text-slate-950">{activeDayBand(d.active_day_share)}</dd>
            </div>
            <div>
              <dt className="text-sm text-slate-600">Busiest hour</dt>
              <dd className="text-xl font-bold tabular-nums text-slate-950">{d.busiest_hour ? hh(d.busiest_hour.hour) : "–"}</dd>
            </div>
          </dl>
        ) : (
          <>
            <DailyIndexChart days={d.days} busiest={d.busiest_day} />
            <dl className="grid grid-cols-3 gap-4 border-t border-slate-200 pt-4">
              <div>
                <dt className="text-sm text-slate-600">Days with a push</dt>
                <dd className="text-2xl font-bold tabular-nums text-slate-950">{pctText(d.active_day_share)}</dd>
              </div>
              <div>
                <dt className="text-sm text-slate-600">Busiest day (vs its average day)</dt>
                <dd className="text-2xl font-bold tabular-nums text-slate-950">
                  {d.busiest_day ? dayShort(d.busiest_day.index) : "–"}
                  <span className="ml-1.5 text-sm font-medium text-slate-600">{d.busiest_day ? tiedDays(d.days, d.busiest_day) : ""}</span>
                </dd>
              </div>
              <div>
                <dt className="text-sm text-slate-600">Busiest hour</dt>
                <dd className="text-2xl font-bold tabular-nums text-slate-950">
                  {d.busiest_hour ? hh(d.busiest_hour.hour) : "–"}
                  <span className="ml-1.5 text-sm font-medium text-slate-600">{d.busiest_hour ? pctText(d.busiest_hour.share) : ""}</span>
                </dd>
              </div>
            </dl>
          </>
        )}
      </section>

      {thin && market ? <MarketFallback market={market} brand={brand} since={d.since || ""} /> : null}
      {d && d.tabs && d.tabs.length ? <Breakdown key={brand} tabs={d.tabs} tier={d.tier} /> : null}
    </div>
  );
}
