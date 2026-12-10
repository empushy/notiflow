// Competitor watchlist: /watchlist (pick up to 5 brands, overview, alert settings) and /watchlist/:slug (one brand).
// Behind VITE_FEATURE_WATCHLIST (default on; "0" = routes not registered). Data: GET /web/watchlist/* (API flag
// WATCHLIST_ENABLED). Dev-only preview with SYNTHETIC data: /watchlist?preview=1 (stripped from production builds).
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceLine } from "recharts";

import AppShell from "../components/layout/AppShell";
import {
  CAVEAT,
  EVENT_LABEL,
  EVENT_TYPES,
  MAX_BRANDS,
  OFFER_LABEL,
  api,
  atLeast,
  fmtDay,
  hourLabel,
  indexLabel,
  pct,
  showWeeklyBars,
  staleNotice,
  togglePick,
  usualWeekLabel,
  webhookKind,
  withheldText,
} from "../utils/watchlist";

const PREVIEW = import.meta.env.DEV;

const EVENT_STYLE = {
  new_campaign: "bg-pink-100 text-pink-800 border-pink-200",
  sale: "bg-pink-50 text-pink-700 border-pink-100",
  seasonal: "bg-gold-100 text-yellow-800 border-gold-200",
  burst: "bg-amber-50 text-amber-700 border-amber-100",
};

function Card({ title, subtitle, children, id }) {
  return (
    <section id={id} className="rounded-2xl border border-slate-200 bg-white p-5 min-w-0">
      {title ? <h2 className="text-base font-semibold text-slate-900">{title}</h2> : null}
      {subtitle ? <p className="text-xs text-slate-600 mt-0.5 mb-3">{subtitle}</p> : <div className="mb-3" />}
      {children}
    </section>
  );
}

// Secondary detail, closed by default (MINIMAL.md rule 4). Never wraps a Card.
function Fold({ summary, open = false, id, children }) {
  return (
    <details id={id} open={open} className="group border-t border-slate-200 pt-4">
      <summary className="cursor-pointer list-none text-base font-semibold text-slate-900 flex items-center gap-2">
        <span aria-hidden="true" className="text-slate-500 transition group-open:rotate-90">›</span>
        {summary}
      </summary>
      <div className="mt-4">{children}</div>
    </details>
  );
}

function Stat({ label, value, note }) {
  return (
    <div className="min-w-0">
      <p className="text-xs uppercase tracking-wide text-slate-600">{label}</p>
      <p className="text-xl font-semibold text-slate-900">{value}</p>
      {note ? <p className="text-xs text-slate-600">{note}</p> : null}
    </div>
  );
}

function EventChip({ type }) {
  return (
    <span className={`inline-flex whitespace-nowrap px-2 py-0.5 rounded-full border text-[11px] font-semibold ${EVENT_STYLE[type] || ""}`}>
      {EVENT_LABEL[type] || type}
    </span>
  );
}

function EventList({ events, empty }) {
  if (!events || !events.length) return <p className="text-sm text-slate-600">{empty}</p>;
  return (
    <ul className="divide-y divide-gray-100">
      {events.map((e) => (
        <li key={e.event_id} className="py-2.5 flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-3">
          <div className="flex items-center gap-2 sm:w-56 shrink-0">
            <EventChip type={e.type} />
            <span className="text-xs text-slate-600 whitespace-nowrap">{fmtDay(e.date)}</span>
          </div>
          <p className="text-sm text-slate-900">{e.headline}</p>
        </li>
      ))}
    </ul>
  );
}

// Chart colours (data-viz.md 0.2): bars pink-300, the highlighted bar pink-700, one solid slate-700 reference line.
const BAR = "#F98EB7";
const BAR_STRONG = "#D10B57";
const REF = "#334155";
const TICK = { fontSize: 10, fill: "#475569" };
const hh2 = (h) => String(h).padStart(2, "0");
// Smallest "nice" share at or above v (0.05 steps up to 30%, then 0.1), so the top tick is a round %.
function niceCeil(v) {
  if (!(v > 0)) return 0.05;
  const step = v <= 0.3 ? 0.05 : 0.1;
  return Math.ceil(v / step - 1e-9) * step;
}

// One baseline: 100 = the brand's own usual week over the weeks we hold (cadence.baseline_weeks; a different 100 from
// the market index above it).
function WeeklyIndex({ weeks, baselineWeeks }) {
  const data = (weeks || []).map((w) => ({ week: fmtDay(w.week_start), index: w.index }));
  const top = Math.max(200, ...data.map((d) => d.index || 0));
  const ticks = [];
  for (let t = 0; t <= Math.ceil(top / 50) * 50; t += 50) ticks.push(t);
  const last = data[data.length - 1];
  const label = last
    ? `Weekly send rate against this brand's own ${usualWeekLabel(baselineWeeks)}. Latest week, ${last.week}: ${last.index}.`
    : "Weekly send rate against this brand's own usual week: no data yet.";
  return (
    <figure className="h-40 w-full" role="img" aria-label={label}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 14, right: 4, bottom: 0, left: -24 }}>
          <XAxis dataKey="week" tick={TICK} interval={2} />
          <YAxis tick={TICK} ticks={ticks} domain={[0, ticks[ticks.length - 1]]} />
          <ReferenceLine y={100} stroke={REF} strokeWidth={1} />
          <Tooltip formatter={(v) => [`index ${v}`, "This brand vs its usual week"]} />
          <Bar dataKey="index" radius={[3, 3, 0, 0]}>
            {data.map((d, i) => (
              <Cell key={i} fill={i === data.length - 1 ? BAR_STRONG : BAR} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </figure>
  );
}

// All 24 clock hours on a numeric axis, so the tall bar sits at the hour the "Busiest hour" stat names.
function HourBars({ hours, peak, marketPeak }) {
  const byHour = {};
  (hours || []).forEach((h) => {
    byHour[h.hour] = h.share || 0;
  });
  const data = Array.from({ length: 24 }, (_, h) => ({ hour: h, share: byHour[h] || 0 }));
  const top = niceCeil(Math.max(0, ...data.map((d) => d.share)));
  const hasMarket = marketPeak !== null && marketPeak !== undefined;
  const label =
    `Share of this brand's pushes by hour, Dublin.` +
    (peak !== null && peak !== undefined ? ` Busiest ${hh2(peak)}:00.` : "") +
    (hasMarket ? ` The market's busiest hour is ${hh2(marketPeak)}:00.` : "");
  return (
    <figure className="h-32 w-full" role="img" aria-label={label}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 14, right: 4, bottom: 0, left: -24 }} barCategoryGap={1}>
          <XAxis
            type="number"
            dataKey="hour"
            domain={[-0.5, 23.5]}
            ticks={[0, 6, 12, 18, 23]}
            tickFormatter={hh2}
            tick={TICK}
            allowDecimals={false}
          />
          <YAxis tick={TICK} ticks={[0, top]} domain={[0, top]} tickFormatter={(v) => `${Math.round(v * 100)}%`} />
          {hasMarket ? (
            <ReferenceLine
              x={marketPeak}
              stroke={REF}
              strokeWidth={1}
              label={{ value: "market busiest", position: "top", fontSize: 10, fill: "#475569" }}
            />
          ) : null}
          <Tooltip formatter={(v) => [pct(v), "Share of pushes"]} labelFormatter={(h) => hourLabel(h)} />
          <Bar dataKey="share" radius={[2, 2, 0, 0]}>
            {data.map((d) => (
              <Cell key={d.hour} fill={d.hour === peak ? BAR_STRONG : BAR} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </figure>
  );
}

function CompareRow({ label, brand, market, note }) {
  return (
    <tr className="border-t border-gray-100">
      <td className="py-2 pr-3 text-sm text-slate-600">{label}</td>
      <td className="py-2 pr-3 text-sm font-semibold text-slate-900">{brand}</td>
      <td className="py-2 text-sm text-slate-700">
        {market}
        {note ? <span className="block text-[11px] text-slate-500">{note}</span> : null}
      </td>
    </tr>
  );
}

function BrandPage({ p }) {
  const c = p.cadence || {};
  const o = p.offers || {};
  const m = p.market_compare || {};
  const cs = p.campaign_share || {};
  return (
    <div className="space-y-6">
      <section id="events" className="min-w-0">
        <h2 className="text-base font-semibold text-slate-900">Changes in the last 30 days</h2>
        <p className="text-xs text-slate-600 mt-0.5 mb-2">The same events go out as alerts.</p>
        <EventList events={p.events} empty="Nothing new from this brand in the last 30 days." />
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card id="cadence" title="Send cadence" subtitle="Last 4 weeks.">
          <div className="grid grid-cols-2 gap-4 mb-3">
            <Stat label="Vs market (median = 100)" value={c.index_vs_market ?? "–"} note={indexLabel(c.index_vs_market).replace(/^\d+ /, "")} />
            <Stat label="Days with a push" value={pct(c.active_day_share)} note="of days in the window" />
          </div>
          {showWeeklyBars(c.baseline_weeks) ? (
            <>
              <p className="text-xs font-semibold text-slate-600 mb-1">This brand vs its own {usualWeekLabel(c.baseline_weeks)}</p>
              <WeeklyIndex weeks={c.weekly_index} baselineWeeks={c.baseline_weeks} />
            </>
          ) : (
            <p className="text-xs text-slate-600">The weekly chart appears once we hold three weeks of data for this brand.</p>
          )}
        </Card>
        <Card id="offers" title="Offer depth" subtitle="Last 4 weeks.">
          {o.enough_data ? (
            <>
              <div className="grid grid-cols-2 gap-4 mb-4">
                <Stat label="Pushes naming an offer" value={pct(o.offer_share)} />
                <Stat label="Median % off named" value={o.pct_off_median ? `${Math.round(o.pct_off_median)}%` : "–"} note={o.up_to_share !== null && o.up_to_share !== undefined ? `${pct(o.up_to_share)} of % offers say "up to"` : null} />
              </div>
              <p className="text-xs font-semibold text-slate-600 mb-1">Offer mix (share of offer pushes)</p>
              <ul className="space-y-1.5">
                {(o.type_mix || []).map((t) => (
                  <li key={t.type} className="flex items-center gap-2 text-sm">
                    <span className="w-32 shrink-0 text-slate-700">{OFFER_LABEL[t.type] || t.type}</span>
                    <span className="h-2 rounded bg-pink-400" style={{ width: `${Math.max(4, Math.round((t.share || 0) * 100))}%` }} />
                    <span className="text-xs text-slate-600">{pct(t.share)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-slate-600">Not enough pushes in the last 4 weeks to read an offer pattern.</p>
          )}
        </Card>
        <Card id="hours" title="Send hours" subtitle="Irish time. Line: the market's busiest hour.">
          <HourBars hours={c.busiest_hours} peak={c.peak_hour} marketPeak={m.peak_hour} />
          <div className="grid grid-cols-2 gap-4 mt-3">
            <Stat label="Busiest hour" value={hourLabel(c.peak_hour)} />
            <Stat label="Late-night share" value={pct(c.quiet_share)} note="23:00 to 06:59" />
          </div>
        </Card>
      </div>

      <Fold id="more" summary="Campaign timeline and market comparison">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <section id="timeline" className="min-w-0">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">Campaign timeline (last 12 weeks)</h3>
          {p.campaigns && p.campaigns.length ? (
            <ol className="relative border-l border-pink-100 ml-2">
              {p.campaigns.map((x, i) => (
                <li key={`${x.theme}-${x.start}-${i}`} className="ml-4 pb-3">
                  <span className={`absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full ${x.running ? "bg-pink-600" : "bg-pink-200"}`} />
                  <p className="text-sm font-semibold text-slate-900">
                    {x.theme}
                    {x.running ? <span className="ml-2 text-[11px] font-semibold text-pink-700">running</span> : null}
                  </p>
                  <p className="text-xs text-slate-600">
                    {fmtDay(x.start)} to {fmtDay(x.end)} · active on {x.days_active} days
                  </p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-slate-600">No themed multi-day campaign in the last 12 weeks.</p>
          )}
          <div className="mt-3">
            <p className="text-sm text-slate-900">
              Pushes that belong to a multi-day campaign:{" "}
              <strong>{atLeast(cs.brand_at_least) || "not enough data"}</strong>
              {atLeast(cs.market_at_least) ? <> (market: {atLeast(cs.market_at_least)})</> : null}
              <span className="ml-2 inline-flex px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-semibold uppercase">beta</span>
            </p>
            <p className="text-[11px] text-slate-600 mt-1">{cs.note}</p>
          </div>
        </section>
        <section id="compare" className="min-w-0">
          <h3 className="text-sm font-semibold text-slate-900 mb-2">Compared with {p.market_label} (median brand{m.window ? `, ${m.window}` : ""})</h3>
          <table className="w-full">
            <thead>
              <tr>
                <th className="text-left text-xs font-semibold text-slate-600 pb-1"> </th>
                <th className="text-left text-xs font-semibold text-slate-600 pb-1">{p.name}</th>
                <th className="text-left text-xs font-semibold text-slate-600 pb-1">Market</th>
              </tr>
            </thead>
            <tbody>
              <CompareRow label="Send rate index" brand={c.index_vs_market ?? "–"} market="100" />
              <CompareRow label="Busiest hour" brand={hourLabel(c.peak_hour)} market={hourLabel(m.peak_hour)} />
              <CompareRow label="Late-night share" brand={pct(c.quiet_share)} market={m.quiet_share !== null && m.quiet_share !== undefined ? pct(m.quiet_share) : "–"} note={withheldText(m.quiet_share_withheld)} />
              <CompareRow
                label="Median % off named"
                brand={o.pct_off_median ? `${Math.round(o.pct_off_median)}%` : "–"}
                market={m.offer_depth_median_pct ? `${Math.round(m.offer_depth_median_pct)}%` : "–"}
                note={withheldText(m.offer_depth_withheld)}
              />
              <CompareRow label="Multi-day campaign share" brand={atLeast(cs.brand_at_least) || "–"} market={atLeast(cs.market_at_least) || "–"} note="beta" />
            </tbody>
          </table>
        </section>
      </div>
      </Fold>
    </div>
  );
}

function OverviewCard({ p }) {
  const c = p.cadence || {};
  const o = p.offers || {};
  const latest = (p.events || [])[0];
  return (
    <Link to={`/watchlist/${p.slug}`} className="block rounded-2xl border border-gray-200 bg-white/90 shadow-sm p-5 hover:border-pink-300 transition min-w-0">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold text-slate-900 truncate">{p.name}</h3>
          <p className="text-xs text-slate-600">{p.market_label}</p>
        </div>
        {latest ? <EventChip type={latest.type} /> : null}
      </div>
      <div className="grid grid-cols-3 gap-3 mt-4">
        <Stat label="Send rate" value={c.index_vs_market ?? "–"} note="index, market = 100" />
        <Stat label="Offer share" value={o.enough_data ? pct(o.offer_share) : "–"} />
        <Stat label="Median % off" value={o.pct_off_median ? `${Math.round(o.pct_off_median)}%` : "–"} />
      </div>
      <p className="text-sm text-slate-700 mt-3 line-clamp-2">{latest ? latest.headline : "Nothing new in the last 30 days."}</p>
    </Link>
  );
}

function AlertSettings({ me, onSave, saving, message }) {
  const a = me.alerts || {};
  const [email, setEmail] = useState(!!a.email);
  const [digest, setDigest] = useState(!!a.digest);
  const [types, setTypes] = useState(a.types || EVENT_TYPES);
  const [hook, setHook] = useState("");
  const kind = hook ? webhookKind(hook) : null;
  return (
    <div id="alerts">
      <p className="text-sm text-slate-600 mb-4">
        We alert you when we see a clear start of a new campaign, a sale or discount, a seasonal push or a busy day. At most{" "}
        {a.max_per_day || 3} a day; every message has an unsubscribe link.
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="flex items-center gap-2 text-sm text-slate-900">
            <input type="checkbox" className="form-checkbox" checked={email} onChange={(e) => setEmail(e.target.checked)} />
            Email me when we see a clear start at a watched brand
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-900">
            <input type="checkbox" className="form-checkbox" checked={digest} onChange={(e) => setDigest(e.target.checked)} />
            Monday digest
          </label>
          <p className="text-xs text-slate-600">Sent to {me.email}. We store this address and nothing else about you.</p>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-semibold text-slate-700">Alert me about</p>
          <div className="flex flex-wrap gap-2">
            {EVENT_TYPES.map((t) => (
              <label key={t} className="inline-flex items-center gap-1.5 text-sm text-slate-900">
                <input type="checkbox" className="form-checkbox" checked={types.includes(t)} onChange={() => setTypes(types.includes(t) ? types.filter((x) => x !== t) : [...types, t])} />
                {EVENT_LABEL[t]}
              </label>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-4">
        <label className="block text-sm font-semibold text-slate-700 mb-1">Slack or Teams incoming webhook (optional)</label>
        <p className="text-xs text-slate-600 mb-2">
          {a.webhook ? `Connected: ${a.webhook.kind} (${a.webhook.host}). Paste a new URL to replace it, or save an empty box to keep it.` : "Paste the https URL of an incoming webhook for your channel."}
        </p>
        <input type="url" value={hook} onChange={(e) => setHook(e.target.value)} placeholder="https://hooks.slack.com/services/..." className="form-input w-full text-sm" />
        {hook && !kind ? <p className="text-xs text-red-600 mt-1">Use a Slack or Microsoft Teams incoming-webhook https URL.</p> : null}
      </div>
      <div className="flex flex-wrap items-center gap-3 mt-4">
        <button
          type="button"
          disabled={saving || (hook && !kind) || !types.length}
          onClick={() => onSave({ email, digest, types, ...(hook ? { webhook_url: hook } : {}) })}
          className="inline-flex items-center px-4 py-2 rounded-lg bg-pink-700 text-white text-sm font-semibold shadow-sm hover:bg-pink-800 disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save alert settings"}
        </button>
        {a.webhook ? (
          <button type="button" onClick={() => onSave({ webhook_url: null })} className="text-sm text-slate-600 underline">
            Remove channel
          </button>
        ) : null}
        {message ? <span className="text-sm text-slate-600">{message}</span> : null}
      </div>
    </div>
  );
}

function Picker({ catalogue, picks, onSave, saving }) {
  const [sel, setSel] = useState(picks);
  const [q, setQ] = useState("");
  useEffect(() => setSel(picks), [picks]);
  const shown = catalogue.filter((b) => !q || b.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <div id="picker">
      <p className="text-sm text-slate-600 mb-3">Pick up to {MAX_BRANDS} brands ({sel.length} picked). Brands are listed A to Z.</p>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search brands" className="form-input w-full sm:w-72 text-sm mb-3" />
      <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto">
        {shown.map((b) => {
          const on = sel.includes(b.slug);
          const full = !on && sel.length >= MAX_BRANDS;
          return (
            <button
              key={b.slug}
              type="button"
              disabled={full}
              onClick={() => setSel(togglePick(sel, b.slug))}
              aria-pressed={on}
              className={`min-h-[40px] px-3 py-1 rounded-full border text-xs font-semibold ${on ? "bg-pink-100 text-pink-800 border-pink-300" : "bg-white text-slate-700 border-slate-200 hover:border-pink-300"} ${full ? "opacity-40" : ""}`}
            >
              {b.name}
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-3 mt-3">
        <button type="button" disabled={saving} onClick={() => onSave(sel)} className="inline-flex items-center px-4 py-2 rounded-lg bg-pink-700 text-white text-sm font-semibold shadow-sm hover:bg-pink-800 disabled:opacity-50">
          {saving ? "Saving..." : "Save watchlist"}
        </button>
      </div>
    </div>
  );
}

function useWatchlist() {
  const { getAccessTokenSilently } = useAuth0();
  const [params] = useSearchParams();
  const preview = PREVIEW && params.get("preview");
  const [state, setState] = useState({ loading: true });

  const load = useCallback(async () => {
    if (preview) {
      const { SAMPLE, SAMPLE_ME } = await import("../utils/watchlistSample");
      let sample = SAMPLE;
      try {
        const r = await fetch("/_preview/watchlist.json");          // dev-only local override, never committed
        if (r.ok && (r.headers.get("content-type") || "").includes("json")) sample = await r.json();
      } catch {
        /* built-in synthetic sample */
      }
      const me = { ...SAMPLE_ME, brands: sample.pages.map((p) => p.slug) };
      setState({ loading: false, me, catalogue: sample.catalogue, data: sample, preview: true });
      return;
    }
    const get = () => getAccessTokenSilently();
    const me = await api(get, "/me");
    if (!me.ok) {
      setState({ loading: false, error: me.status === 403 ? "no_access" : "error", reason: me.body?.reason });
      return;
    }
    const [cat, data] = await Promise.all([api(get, "/catalogue"), api(get, "/data")]);
    if (!cat.ok || !data.ok) {
      setState({ loading: false, error: cat.status === 503 || data.status === 503 ? "no_data" : "error", me: me.body });
      return;
    }
    setState({ loading: false, me: me.body, catalogue: cat.body.brands, data: data.body });
  }, [getAccessTokenSilently, preview]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (path, body) => {
    if (state.preview) return { ok: true, body: {} };
    const r = await api(() => getAccessTokenSilently(), path, { method: "PUT", body: JSON.stringify(body) });
    if (r.ok) await load();
    return r;
  };
  return { ...state, save };
}

function Shell({ children, title = "Watchlist" }) {
  return (
    <AppShell title={title} path="/watchlist" width="max-w-7xl" className="space-y-6">
      {children}
    </AppShell>
  );
}

function Status({ s }) {
  if (s.loading) return <p className="text-sm text-slate-600">Loading your watchlist...</p>;
  if (s.error === "no_access")
    return (
      s.reason === "email_not_verified" ? (
        <Card title="Please verify your email">
          <p className="text-sm text-slate-700">Verify your email address, then reload this page.</p>
        </Card>
      ) : (
        <Card title="Get Watchlist: €99 a month">
          <p className="text-sm text-slate-700">
            Follow up to five brands you compete with: each against its own usual week, with an alert when a campaign or
            sale starts. Cancel any time.
          </p>
          <Link
            to="/pricing"
            className="mt-4 inline-flex items-center justify-center rounded-xl bg-pink-700 px-5 py-3 text-base font-semibold text-white hover:bg-pink-800"
          >
            Get Watchlist
          </Link>
        </Card>
      )
    );
  if (s.error === "no_data") return <Card title="Data is being prepared"><p className="text-sm text-slate-700">Please check back later today.</p></Card>;
  return <Card title="Something went wrong"><p className="text-sm text-slate-700">Please reload the page.</p></Card>;
}

// Stale data (> 48 h, or no date): say so plainly with the date, under the page title.
function StaleLine({ data }) {
  const msg = data ? staleNotice(data.as_of, data.stale) : null;
  return msg ? (
    <p role="status" className="mt-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900">
      {msg}
    </p>
  ) : null;
}

export function WatchlistHome() {
  const s = useWatchlist();
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [params] = useSearchParams();
  const pages = useMemo(() => {
    const by = Object.fromEntries((s.data?.pages || []).map((p) => [p.slug, p]));
    return (s.me?.brands || []).map((b) => by[b]).filter(Boolean);
  }, [s.data, s.me]);
  const suffix = s.preview ? `?preview=${params.get("preview")}` : "";
  return (
    <Shell>
      <div>
        <p className="text-sm text-pink-700 font-semibold">Competitors</p>
        <h1 className="text-3xl font-semibold text-slate-900">Watchlist</h1>
        <p className="text-slate-600">What changed at the brands you watch.{s.data?.as_of ? ` Data to ${fmtDay(s.data.as_of)}.` : ""}</p>
        <StaleLine data={s.data} />
        {s.preview ? <p className="text-xs text-amber-700 mt-1">Preview data (dev only).</p> : null}
      </div>
      {s.loading || s.error ? (
        <Status s={s} />
      ) : (
        <>
          {pages.length ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {pages.map((p) => (
                <div key={p.slug} onClickCapture={(e) => { if (suffix) { e.preventDefault(); window.location.href = `/watchlist/${p.slug}${suffix}`; } }}>
                  <OverviewCard p={p} />
                </div>
              ))}
            </div>
          ) : (
            <p className="text-slate-700">Pick up to five brands below to start your watchlist.</p>
          )}
          <Fold id="edit" summary="Edit your watchlist" open={!pages.length}>
          <Picker
            catalogue={s.catalogue || []}
            picks={s.me.brands || []}
            saving={saving}
            onSave={async (brands) => {
              setSaving(true);
              const r = await s.save("/brands", { brands });
              setSaving(false);
              setMsg(r.ok ? "" : "Could not save the watchlist.");
            }}
          />
          </Fold>
          {s.me.alerts_enabled ? (
            <Fold id="alert-settings" summary="Alert settings">
            <AlertSettings
              me={s.me}
              saving={saving}
              message={msg}
              onSave={async (body) => {
                setSaving(true);
                const r = await s.save("/alerts", body);
                setSaving(false);
                setMsg(r.ok ? "Saved." : r.body?.hint || "Could not save the alert settings.");
              }}
            />
            </Fold>
          ) : null}
          <p className="text-xs text-slate-600">{s.data?.caveat || CAVEAT}</p>
        </>
      )}
    </Shell>
  );
}

export function WatchlistBrand() {
  const { slug } = useParams();
  const s = useWatchlist();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const p = (s.data?.pages || []).find((x) => x.slug === slug);
  const suffix = s.preview ? `?preview=${params.get("preview")}` : "";
  return (
    <Shell>
      <div className="flex flex-col gap-1">
        <button type="button" onClick={() => nav(`/watchlist${suffix}`)} className="text-sm text-pink-700 text-left w-fit">
          ← Watchlist
        </button>
        <h1 className="text-3xl font-semibold text-slate-900">{p ? p.name : "Brand"}</h1>
        {p ? <p className="text-slate-600">{p.market_label} · last 4 weeks to {fmtDay(p.window?.to)}</p> : null}
        <StaleLine data={s.data} />
      </div>
      {s.loading || s.error ? <Status s={s} /> : p ? <BrandPage p={p} /> : <Card title="Not on your watchlist"><p className="text-sm text-slate-700">Add this brand to your watchlist to see its page.</p></Card>}
      {!s.loading && !s.error ? <p className="text-xs text-slate-600">{s.data?.caveat || CAVEAT}</p> : null}
    </Shell>
  );
}

export default WatchlistHome;
