// Explore v2 sections (insights spec 2026-12-10, frames E1/E2/E5): Overview (all markets), When (heat map + weekday)
// and Tone (five families). Each reads one pre-built aggregate from /web/explore/*; shares, indices and rates only.
// Not built on purpose: "Your brand", "Copy as slide", brand-named example pushes (no control, no placeholder).
import React, { useEffect, useMemo, useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { Link } from "react-router-dom";
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { ErrorState, LoadingState } from "../ui/States";
import { btn } from "../ui/tokens";
import { API_URL } from "../../flags.js";
import {
  HEAT_RAMP, WEEKDAYS, WINDOW_LABEL, deltaPts, fetchExplore, hh, marketLabel, marketNoun, pct, writeFilters,
} from "../../utils/explore";
import { Meter, Spark, Tile, Withheld, box } from "./parts";

// One aggregate per (path, params); re-fetches when they change. `auth` sends the token when signed in (Tone tiers).
export function useExplore(path, params, { auth = false } = {}) {
  const { isAuthenticated, isLoading, getAccessTokenSilently } = useAuth0();
  const [state, setState] = useState({ loading: true });
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify(params);
  useEffect(() => {
    if (auth && isLoading) return undefined;
    let live = true;
    setState({ loading: true });
    (async () => {
      let token;
      if (auth && isAuthenticated) {
        try {
          token = await getAccessTokenSilently();
        } catch {
          token = undefined;
        }
      }
      return fetchExplore(API_URL, path, params, { token });
    })().then(
      (data) => live && setState({ data }),
      (error) => live && setState({ error }),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, key, auth, isAuthenticated, isLoading, attempt]);
  return { ...state, retry: () => setAttempt((a) => a + 1) };
}

export function Loadable({ state, children }) {
  if (state.loading) return <LoadingState label="Loading…" />;
  if (state.error) return <ErrorState onRetry={state.retry}>The figures are being rebuilt. Please try again in a moment.</ErrorState>;
  return children(state.data);
}

export const SectionHead = ({ title, note, id }) => (
  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
    <h2 id={id} className="text-lg font-semibold text-slate-900">{title}</h2>
    {note && <p className="text-sm text-slate-600">{note}</p>}
  </div>
);

export const Caveat = ({ children }) => <p className="border-t border-slate-200 pt-3 text-sm text-slate-600">{children}</p>;

// ------------------------------------------------------------------ Overview
const KIND = { offers: "Offers", wording: "Wording", when: "When" };

export function ExploreOverviewSection({ meta, filters }) {
  const state = useExplore("overview", { window: filters.window });
  const win = WINDOW_LABEL[filters.window].toLowerCase();
  return (
    <Loadable state={state}>
      {(d) => {
        const t = d.tiles || {};
        const yago = filters.compare;
        const share = (k, label) => (
          <Tile
            key={k}
            label={label}
            value={pct(t[k]?.value)}
            delta={yago ? deltaPts(t[k]?.value, t[k]?.year_ago) : null}
            foot={yago && t[k]?.year_ago != null ? `the average app · a year ago ${pct(t[k].year_ago)}` : "the average app"}
          />
        );
        const ph = t.peak_hour || {};
        return (
          <div className="space-y-8">
            {d.findings?.length > 0 && (
              <section className="space-y-3" aria-labelledby="ex-findings">
                <h2 id="ex-findings" className="text-lg font-semibold text-slate-900">What changed</h2>
                <ul className="grid gap-3 md:grid-cols-3">
                  {d.findings.map((f) => (
                    <li key={f.text} className={box}>
                      <p className="text-xs font-bold uppercase tracking-wider text-pink-700">{KIND[f.kind] || "Finding"}</p>
                      <p className="mt-2 text-base leading-snug text-slate-900">{f.text}</p>
                      <Link
                        to={`/explore/when${writeFilters({ ...filters, market: f.market }, meta)}`}
                        className="mt-3 inline-flex min-h-[44px] items-center text-sm font-semibold text-pink-700 hover:underline"
                      >
                        See {marketLabel(meta, filters.window, f.market).toLowerCase()}&nbsp;→
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="space-y-3" aria-labelledby="ex-all">
              <SectionHead title="All markets" note={yago ? `${win}, against the same weeks a year ago` : win} id="ex-all" />
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Tile
                  label="Busiest hour"
                  value={ph.holds ? hh(ph.value) : "No clear peak"}
                  foot={
                    ph.holds
                      ? yago && ph.year_ago_holds ? `a year ago ${hh(ph.year_ago)}` : "Irish time"
                      : "no hour leads clearly"
                  }
                />
                {share("emoji", "Pushes with an emoji")}
                {share("offer", "Name a price, % off or code")}
                {share("question", "Pushes asking a question")}
              </div>
            </section>

            <section className="space-y-3" aria-labelledby="ex-markets">
              <SectionHead title="Market by market" note="each line: pushes per app per week, usual week = 100" id="ex-markets" />
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {(d.markets || []).map((m) => (
                  <li key={m.key}>
                    <Link
                      to={`/explore/when${writeFilters({ ...filters, market: m.key }, meta)}`}
                      className={`${box} block h-full transition hover:border-slate-900`}
                    >
                      <p className="font-semibold text-slate-900">{m.label}</p>
                      <div className="mt-2">
                        <Spark rows={m.weekly_index} label={`${m.label}: weekly index, usual week 100`} />
                      </div>
                      <p className="mt-2 flex flex-wrap gap-x-3 text-sm text-slate-700">
                        {m.peak_hour != null && <span>Peak {hh(m.peak_hour)}</span>}
                        <span>Emoji {pct(m.emoji)}</span>
                        <span>Price or % off {pct(m.offer)}</span>
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
            <Caveat>
              Markets with too few apps stay hidden until they fill. Each app counts equally. Brands segment and
              personalise sends, so treat this as directional.
            </Caveat>
          </div>
        );
      }}
    </Loadable>
  );
}

// ------------------------------------------------------------------ When
const HOUR_TICKS = [0, 6, 12, 18, 23];

function HeatMap({ block, title }) {
  const { bins, busiest } = block;
  const label =
    `${title}. Darkest square ${WEEKDAYS[busiest.weekday]} ${hh(busiest.hour)}.` +
    (block.peak_hour_holds ? ` Busiest hour ${hh(block.peak_hour)}.` : " No single hour leads clearly.");
  return (
    <figure role="img" aria-label={label} className="w-full">
      <div className="grid grid-cols-[2.25rem_repeat(24,minmax(0,1fr))] gap-[2px] text-[11px] text-slate-600">
        <span />
        {Array.from({ length: 24 }, (_, h) => (
          <span key={h} className="text-center tabular-nums">{HOUR_TICKS.includes(h) ? String(h).padStart(2, "0") : ""}</span>
        ))}
        {bins.map((row, d) => (
          <React.Fragment key={d}>
            <span className="self-center pr-1 text-slate-700">{WEEKDAYS[d]}</span>
            {row.map((b, h) => {
              const top = d === busiest.weekday && h === busiest.hour;
              return (
                <span
                  key={h}
                  className={`aspect-square rounded-[3px] ${top ? "ring-2 ring-slate-900 ring-offset-1" : ""}`}
                  style={{ background: HEAT_RAMP[b] }}
                />
              );
            })}
          </React.Fragment>
        ))}
      </div>
      <figcaption className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-700">
        <span>quiet</span>
        {HEAT_RAMP.map((c) => (
          <span key={c} className="h-3.5 w-3.5 rounded-[3px] border border-slate-200" style={{ background: c }} aria-hidden="true" />
        ))}
        <span>busiest</span>
        <span className="ml-2 inline-flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded-[3px] ring-2 ring-slate-900" aria-hidden="true" />
          darkest square
        </span>
      </figcaption>
    </figure>
  );
}

export function ExploreWhenSection({ meta, filters }) {
  const state = useExplore("when", { market: filters.market, window: filters.window });
  const label = marketLabel(meta, filters.window, filters.market);
  return (
    <Loadable state={state}>
      {(d) => {
        const L = d.live || {};
        const Y = filters.compare && d.year_ago && !d.year_ago.withheld ? d.year_ago : null;
        if (L.withheld) return <Withheld reason={L.withheld} />;
        const one = filters.market !== "all";
        const tick = one ? L.weekday_all : Y?.weekday;
        const max = Math.max(...L.weekday, ...(tick || [0])) * 1.15;
        const peak = L.peak_hour_holds ? (
          <>Busiest hour <strong className="text-slate-900">{hh(L.peak_hour)}</strong>.</>
        ) : (
          <>No single hour leads clearly; the darkest square is {WEEKDAYS[L.busiest.weekday]} {hh(L.busiest.hour)}.</>
        );
        const ago = Y ? (Y.peak_hour_holds ? ` A year ago it was ${hh(Y.peak_hour)}.` : " A year ago no hour led clearly either.") : "";
        const rate = (v) => (v == null ? "–" : v.toFixed(2));
        return (
          <div className="space-y-6">
            <h2 className="text-xl font-semibold text-slate-900 sm:text-2xl">When {marketNoun(label)} push</h2>
            <div className="grid gap-4 lg:grid-cols-[3fr_2fr] lg:items-start">
              <section className={`${box} space-y-3`}>
                <SectionHead title="Share of pushes by hour and weekday" note="Irish time · each app counts equally" />
                <HeatMap block={L} title={`When ${marketNoun(label)} push, ${WINDOW_LABEL[filters.window].toLowerCase()}`} />
                <p className="text-sm text-slate-700">{peak}{ago}</p>
              </section>
              <div className="space-y-4">
                <section className={`${box} space-y-2`}>
                  <SectionHead
                    title="Share of the week by day"
                    note={one ? "bar: this market · tick: all markets" : Y ? "bar: now · tick: a year ago" : null}
                  />
                  <ul>
                    {L.weekday.map((v, i) => (
                      <Meter key={i} label={WEEKDAYS[i]} value={v} tick={tick?.[i]} max={max} valueText={pct(v)} />
                    ))}
                  </ul>
                </section>
                <div className="grid grid-cols-2 gap-3">
                  <Tile label="Pushes per app per day" value={rate(L.cadence)} foot={Y?.cadence != null ? `median app · a year ago ${rate(Y.cadence)}` : "median app"} />
                  <Tile label="Typical length" value={L.chars == null ? "–" : `${L.chars} chars`} foot={Y?.chars != null ? `a year ago ${Y.chars}` : "median app"} />
                  <Tile
                    wide
                    label="Sent 23:00 to 07:00"
                    value={pct(L.quiet_share)}
                    delta={Y ? deltaPts(L.quiet_share, Y.quiet_share) : null}
                    foot="the average app"
                  />
                </div>
              </div>
            </div>
            <Caveat>
              Pushes tracked by NotiFlow, Irish time. Brands segment and personalise sends, so treat this as directional.
              For when campaigns start before Christmas and other moments, see the{" "}
              <Link to="/tools/calendar" className="font-semibold text-pink-700 hover:underline">retail calendar&nbsp;→</Link>
            </Caveat>
          </div>
        );
      }}
    </Loadable>
  );
}

// ------------------------------------------------------------------ Tone
const LINE = "#be185d";
const TICK = { fontSize: 12, fill: "#475569" };
const dayMonth = (w) => new Date(`${w}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

function ToneTrend({ weekly, family }) {
  const top = Math.max(0.1, ...weekly.map((r) => (r.shares ? r.shares[family.key] : 0)));
  const yMax = Math.min(1, Math.ceil((top + 0.02) * 10) / 10);
  // a withheld (thin) week is a grey column with no point, never a zero
  const data = weekly.map((r) => ({ week: r.week, share: r.shares ? r.shares[family.key] : null, gap: r.withheld ? yMax : null }));
  const gaps = data.filter((r) => r.gap != null);
  return (
    <figure
      className="h-56 w-full"
      role="img"
      aria-label={`${family.label}, weekly share of pushes.${gaps.length ? ` ${gaps.length} week(s) withheld, too thin to show.` : ""}`}
    >
      <ResponsiveContainer>
        <ComposedChart data={data} margin={{ top: 12, right: 16, bottom: 0, left: -8 }}>
          <CartesianGrid stroke="#e2e8f0" vertical={false} />
          <Bar dataKey="gap" fill="#e2e8f0" barSize={18} isAnimationActive={false} />
          <XAxis dataKey="week" tickFormatter={dayMonth} tick={TICK} tickLine={false} axisLine={{ stroke: "#cbd5e1" }} />
          <YAxis domain={[0, yMax]} ticks={Array.from({ length: Math.round(yMax * 10) + 1 }, (_, i) => i / 10)} tickFormatter={(v) => `${Math.round(v * 100)}%`} tick={TICK} tickLine={false} axisLine={false} width={48} />
          <Tooltip formatter={(v, k) => (k === "gap" ? ["too thin to show", "Withheld"] : [pct(v), family.label])} labelFormatter={(w) => `Week of ${dayMonth(w)}`} />
          <Line type="linear" dataKey="share" stroke={LINE} strokeWidth={2} connectNulls={false} isAnimationActive={false}
            dot={{ r: 3, fill: LINE, stroke: "#fff", strokeWidth: 2 }} activeDot={{ r: 5 }} />
        </ComposedChart>
      </ResponsiveContainer>
    </figure>
  );
}

export function ExploreToneSection({ meta, filters }) {
  const state = useExplore("tone", { market: filters.market, window: filters.window }, { auth: true });
  const [picked, setPicked] = useState(null);
  const label = marketLabel(meta, filters.window, filters.market);
  const others = useMemo(() => meta?.families || [], [meta]);
  return (
    <Loadable state={state}>
      {(d) => {
        const L = d.live || {};
        if (!L.families) return <Withheld reason={L.withheld} />;
        const Y = filters.compare && d.year_ago?.families ? Object.fromEntries(d.year_ago.families.map((f) => [f.key, f.share])) : null;
        const fam = L.families.find((f) => f.key === picked) || L.families[0];
        const hidden = others.filter((f) => !L.families.some((x) => x.key === f.key));
        const scale = Math.max(...L.families.map((f) => f.share), ...Object.values(Y || {})) * 1.1;
        return (
          <div className="space-y-6">
            <h2 className="text-xl font-semibold text-slate-900 sm:text-2xl">The tone {marketNoun(label)} take</h2>
            <section className={`${box} space-y-3`}>
              <SectionHead
                title="Leading tone, share of pushes"
                note={`bar: ${WINDOW_LABEL[filters.window].toLowerCase()}${Y ? " · tick: same weeks a year ago" : ""}`}
              />
              <ul>
                {L.families.map((f) => (
                  <Meter key={f.key} label={f.label} value={f.share} tick={Y?.[f.key]} max={scale} valueText={pct(f.share)} />
                ))}
              </ul>
              {d.limited ? (
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-pink-300 bg-pink-50 p-3 text-sm text-slate-800">
                  <span>
                    {hidden.length ? `${hidden.length} more tone families, ` : ""}exact shares and the weekly trend come with Watchlist.
                  </span>
                  <Link to="/pricing" className={`${btn.link} min-h-[44px] inline-flex items-center`}>See plans&nbsp;→</Link>
                </div>
              ) : (
                L.weekly?.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <div className="flex flex-wrap gap-2" role="group" aria-label="Tone family for the weekly line">
                      {L.families.map((f) => (
                        <button
                          key={f.key}
                          type="button"
                          aria-pressed={f.key === fam.key}
                          onClick={() => setPicked(f.key)}
                          className={`min-h-[40px] rounded-full px-3 text-sm font-semibold ${
                            f.key === fam.key ? "bg-slate-900 text-white" : "border border-slate-300 bg-white text-slate-800 hover:border-slate-900"
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                    <ToneTrend weekly={L.weekly} family={fam} />
                    {L.weekly.some((r) => r.withheld) && (
                      <p className="text-sm text-slate-600">Grey weeks are withheld: too few apps that week for a fair figure.</p>
                    )}
                  </div>
                )
              )}
            </section>
            <Caveat>
              Tone is read from each push's wording by a model and grouped into five families; each app counts equally.
              {Y ? " Last year's labels come from a different labelling run, so read the year-ago tick as a rough guide." : ""}
            </Caveat>
          </div>
        );
      }}
    </Loadable>
  );
}
