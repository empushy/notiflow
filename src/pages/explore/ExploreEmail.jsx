// Explore > Email (VITE_FEATURE_EMAIL_SENDERS=1; the API's flag + allowlist decide access): brand newsletters per
// sender market, next to the push markets. One market at a time (France, Spain, Italy, Belgium today), last 4 or 8
// weeks, local time. Shares and bands only, as on the push pages: the API sends no counts.
//   1. Four tiles: typical cadence (band), offer share, urgency share, busiest day + hour
//   2. When they send: weekday shares, four hour blocks, the 24-hour strip
//   3. Offer types and tone (five families, once enough e-mails are labelled)
//   4. Brands you follow (Watchlist style): cadence band, share of the set's e-mails, busiest slot, offer, urgency, tone,
//      latest subject lines; brands still being signed up show their status only
//   5. Latest subject lines in the market
import React, { useEffect, useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import AppShell from "../../components/layout/AppShell";
import { Meter, Tile, box } from "../../components/explore/parts";
import { NextStep, PageHead } from "../../components/ui/PageHead";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/States";
import { ExploreTabs } from "./Explore";
import { STATUS_TONE } from "../../utils/emailSenders.js";
import {
  EMAIL_DAYS,
  EMAIL_WINDOWS,
  dayName,
  fetchEmailInsights,
  headline,
  hourBlocks,
  hourText,
  marketName,
  readEmailFilters,
  share,
  sortSenders,
  writeEmailFilters,
} from "../../utils/emailInsights.js";

const DEFAULT_MARKETS = ["FR", "ES", "IT", "BE"];

const chip = (on) =>
  `inline-flex min-h-[40px] items-center rounded-full px-4 text-sm font-semibold transition ${
    on ? "bg-pink-700 text-white" : "border border-slate-300 bg-white text-slate-900 hover:border-slate-900"
  }`;

function Bar({ markets, filters, onPick }) {
  return (
    <div className="sticky top-16 z-20 -mx-4 border-y border-slate-200 bg-white/95 px-4 py-2 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border sm:px-3 sm:shadow-sm">
      <div role="group" aria-label="Filters" className="flex flex-wrap items-center gap-2">
        <span className="hidden text-sm text-slate-600 sm:inline">Sender market</span>
        {markets.map((m) => (
          <button key={m} type="button" className={chip(filters.market === m)} aria-pressed={filters.market === m} onClick={() => onPick({ market: m })}>
            {marketName(m)}
          </button>
        ))}
        <span className="ml-1 hidden text-sm text-slate-600 sm:inline">When</span>
        {Object.entries(EMAIL_WINDOWS).map(([k, label]) => (
          <button key={k} type="button" className={chip(filters.window === k)} aria-pressed={filters.window === k} onClick={() => onPick({ window: k })}>
            {label}
          </button>
        ))}
        <Link to="/explore" className="ml-auto text-sm font-semibold text-pink-700 hover:underline">
          Push markets
        </Link>
      </div>
    </div>
  );
}

function Section({ title, note, children }) {
  return (
    <section className={`${box} space-y-3`}>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
        {note && <p className="text-sm text-slate-600">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function HourStrip({ hours = [] }) {
  const top = Math.max(...hours, 0.0001);
  return (
    <div>
      <div className="flex h-16 items-end gap-[3px]" role="img" aria-label="Share of e-mails by hour of the day">
        {hours.map((v, h) => (
          <span key={h} title={`${hourText(h)} ${share(v)}`} className={`flex-1 rounded-t ${v ? "bg-pink-700" : "bg-slate-100"}`} style={{ height: `${Math.max(4, (v / top) * 100)}%` }} />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-slate-600">
        {["00:00", "06:00", "12:00", "18:00", "23:00"].map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>
    </div>
  );
}

function Status({ row }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_TONE[row.status] || STATUS_TONE.pending}`}>
      {row.status_label || row.status}
    </span>
  );
}

function Brands({ rows, market }) {
  const sorted = sortSenders(rows);
  if (!sorted.length)
    return (
      <EmptyState
        title="No brands followed here yet"
        action={
          <Link to="/email-senders" className="font-semibold text-pink-700 hover:underline">
            Add a brand
          </Link>
        }
      >
        Add the newsletters you want to watch in {marketName(market)}.
      </EmptyState>
    );
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[46rem] text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-slate-600">
            <th className="py-2 pr-3 font-semibold">Brand</th>
            <th className="py-2 pr-3 font-semibold">Share of e-mails</th>
            <th className="py-2 pr-3 font-semibold">Busiest</th>
            <th className="py-2 pr-3 font-semibold">With an offer</th>
            <th className="py-2 pr-3 font-semibold">Urgent</th>
            <th className="py-2 pr-3 font-semibold">Tone</th>
            <th className="py-2 font-semibold">Latest subject lines</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => {
            const f = r.figures;
            return (
              <tr key={r.sender_id} className="border-b border-slate-100 align-top">
                <td className="py-3 pr-3">
                  <span className="font-semibold text-slate-900">{r.brand}</span>
                  <span className="block text-slate-600">{f ? f.cadence : <Status row={r} />}</span>
                </td>
                {f ? (
                  <>
                    <td className="py-3 pr-3">
                      <span className="flex items-center gap-2">
                        <span className="relative h-2 w-20 rounded-full bg-slate-100" aria-hidden="true">
                          <span className="absolute inset-y-0 left-0 rounded-full bg-pink-700" style={{ width: `${Math.round(f.share_of_sends * 100)}%` }} />
                        </span>
                        <span className="font-semibold tabular-nums text-slate-900">{share(f.share_of_sends)}</span>
                      </span>
                    </td>
                    <td className="py-3 pr-3 text-slate-800">
                      {dayName(f.busiest?.weekday)}
                      <span className="block text-slate-600">around {hourText(f.busiest?.hour)}</span>
                    </td>
                    <td className="py-3 pr-3 tabular-nums text-slate-900">
                      {share(f.offer_share)}
                      {f.offer_types?.[0] && <span className="block text-slate-600">{f.offer_types[0].label}</span>}
                    </td>
                    <td className="py-3 pr-3 tabular-nums text-slate-900">{share(f.urgency_share)}</td>
                    <td className="py-3 pr-3 text-slate-800">{f.tone_top || "–"}</td>
                    <td className="py-3 text-slate-800">
                      {(r.examples || []).slice(0, 2).map((s, i) => (
                        <span key={i} className="block italic">
                          “{s}”
                        </span>
                      ))}
                    </td>
                  </>
                ) : (
                  <td colSpan={6} className="py-3 text-slate-600">
                    Figures start once this brand's newsletters arrive.
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Figures({ data }) {
  const f = data.figures;
  const blocks = hourBlocks(f.hours);
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Typical brand sends" value={f.cadence} foot="per brand, in a typical week" />
        <Tile label="E-mails with an offer" value={share(f.offer_share)} foot="discount, code, gift or sale" />
        <Tile label="Urgent wording" value={share(f.urgency_share)} foot="time-limited or scarcity" />
        <Tile label="Busiest slot" value={dayName(f.busiest?.weekday)} foot={`around ${hourText(f.busiest?.hour)}, local time`} />
      </div>

      <Section title="When they send" note={`${headline(f)}. Local time in ${marketName(data.market)}.`}>
        <div className="grid gap-6 lg:grid-cols-2">
          <ul aria-label="Share of e-mails by weekday">
            {EMAIL_DAYS.map((d, i) => (
              <Meter key={d} label={dayName(d)} value={f.weekday[i]} max={Math.max(...f.weekday, 0.01)} valueText={share(f.weekday[i])} />
            ))}
          </ul>
          <div className="space-y-4">
            <ul aria-label="Share of e-mails by part of the day">
              {blocks.map((b) => (
                <Meter key={b.key} label={`${b.label} ${b.hint}`} value={b.share} valueText={share(b.share)} />
              ))}
            </ul>
            <HourStrip hours={f.hours} />
          </div>
        </div>
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="What they offer" note="Share of e-mails with each offer type">
          {f.offer_types?.length ? (
            <ul>
              {f.offer_types.map((o) => (
                <Meter key={o.label} label={o.label} value={o.share} valueText={share(o.share)} />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-600">No offers in these weeks.</p>
          )}
        </Section>
        <Section title="How they sound" note="Tone of the subject line and opening">
          {f.tone ? (
            <ul>
              {f.tone.map((t) => (
                <Meter key={t.key} label={t.label} value={t.share} valueText={share(t.share)} />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-600">Tone appears once these e-mails are labelled.</p>
          )}
        </Section>
      </div>
    </>
  );
}

export default function ExploreEmail() {
  const { getAccessTokenSilently } = useAuth0();
  const { search } = useLocation();
  const navigate = useNavigate();
  const [markets, setMarkets] = useState(DEFAULT_MARKETS);
  const filters = readEmailFilters(search, markets);
  const [state, setState] = useState({ loading: true });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setState({ loading: true });
    fetchEmailInsights(getAccessTokenSilently, filters).then(
      (data) => {
        if (!live) return;
        if (Array.isArray(data.markets) && data.markets.length) setMarkets(data.markets);
        setState({ data });
      },
      (error) => live && setState({ error }),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.market, filters.window, attempt]);

  const pick = (patch) => navigate(`/explore/email${writeEmailFilters({ ...filters, ...patch })}`, { replace: true });
  const data = state.data;

  return (
    <AppShell title="Explore: email" description="Brand newsletters by market" path="/explore/email" width="max-w-6xl" className="space-y-6">
      <PageHead kicker="Explore · Email" title="What brand newsletters look like in each market" purpose="When brands e-mail their subscribers, how often, and what they lead with." />
      <ExploreTabs />
      <Bar markets={markets} filters={filters} onPick={pick} />
      {state.loading ? (
        <LoadingState label="Loading…" />
      ) : state.error?.code === "no_access" || state.error?.code === "off" ? (
        <EmptyState title="Not on your plan yet">Ask us to add email newsletters to your account.</EmptyState>
      ) : state.error ? (
        <ErrorState onRetry={() => setAttempt((a) => a + 1)} />
      ) : (
        <div className="space-y-6">
          {data.sample && (
            <p className="rounded-xl bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-800">Sample data for the layout. Not real sends.</p>
          )}
          {data.ready && data.figures ? (
            <Figures data={data} />
          ) : (
            <EmptyState title={`First figures for ${marketName(data.market)} are on the way`}>
              They appear after the first full week of newsletters from the brands below.
            </EmptyState>
          )}
          <Section title="Brands you follow" note={`${marketName(data.market)}, ${EMAIL_WINDOWS[data.window].toLowerCase()}`}>
            <Brands rows={data.senders || []} market={data.market} />
          </Section>
          {data.examples?.length > 0 && (
            <Section title="Latest subject lines" note="Names in greetings are hidden">
              <ul className="divide-y divide-slate-100">
                {data.examples.map((e, i) => (
                  <li key={i} className="grid gap-1 py-2.5 sm:grid-cols-[8rem_1fr_9rem] sm:items-baseline sm:gap-3">
                    <span className="font-semibold text-slate-900">{e.brand}</span>
                    <span className="text-slate-800">
                      {e.subject}
                      {e.preheader && <span className="block text-sm text-slate-600">{e.preheader}</span>}
                    </span>
                    <span className="text-sm text-slate-600 sm:text-right">
                      {dayName(e.weekday)} {hourText(e.hour)}
                      {e.offer && <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-700">Offer</span>}
                      {e.urgent && <span className="ml-1 rounded bg-pink-50 px-1.5 py-0.5 text-xs font-semibold text-pink-800">Urgent</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          <p className="border-t border-slate-200 pt-3 text-sm text-slate-600">
            Newsletters received by a subscriber in {marketName(data.market)}, {data.from} to {data.to}, local time. Shares are of the e-mails
            from the brands you follow. Cadence in bands.
          </p>
        </div>
      )}
      <NextStep to="/email-senders">Add a brand's newsletter</NextStep>
    </AppShell>
  );
}
