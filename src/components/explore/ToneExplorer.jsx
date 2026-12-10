// Explore > Tone (decision 33; replaces the /home NotificationToneCard grid). Fixed per Kieran's K1 list:
// - the right chart: a ranked bar list for "which labels lead" (one hue, one baseline, shares printed), then ONE line
//   chart for the picked label's weekly share, with a y-scale in % and one tick per month (no repeats);
// - no "Avg intensity" (the shares-only feed has no intensity; it printed 0.00 everywhere);
// - no placeholder "featured notification": real example pushes for the picked label, words only, matched phrase
//   highlighted (labelExamples: checked server-side, English, non-sensitive, sender stripped);
// - AA text: ticks and captions slate-600 (#475569, 7.6:1) or darker.
import React, { useEffect, useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { EmptyState, LoadingState } from "../ui/States";
import { formatPeriod, weekStart } from "../../utils/tonePeriod";
import { highlightParts, labelExamples, summariseTone } from "../../utils/toneFeed";
import { loadToneTab } from "../../utils/toneFeedData";
import { niceShareTicks, trendTicks } from "../../utils/toneChart";
import { API_URL } from "../../flags.js";

const AUTO_RETRIES = 3;
const RETRY_MS = 8000;
export const TONE_TABS = ["Emotional Tone", "Context Awareness", "Behavioral Triggers", "Call-to-Emotion", "Promotions"];
const NICE = { "Emotional Tone": "Emotional tone", "Context Awareness": "Context", "Behavioral Triggers": "Behavioral triggers", "Call-to-Emotion": "Call to emotion", Promotions: "Promotions" };
const LINE = "#D10B57"; // pink-700, one series
const TICK = { fontSize: 12, fill: "#475569" };
const pct = (x) => (x > 0 && x < 0.005 ? "<1%" : `${Math.round((x || 0) * 100)}%`);
const dayMonth = (d) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

function TrendChart({ rows, label }) {
  const data = rows.map((r) => ({ week: r.date, t: weekStart(r.date)?.getTime(), share: r[label] || 0 }));
  const ticks = niceShareTicks(Math.max(0, ...data.map((d) => d.share)));
  const { ticks: xt, weekly } = trendTicks(data.map((d) => d.t));
  const last = data[data.length - 1];
  return (
    <figure
      className="h-60 w-full"
      role="img"
      aria-label={`Weekly share of ${label}, ${data.length} weeks.${last ? ` Latest week: ${pct(last.share)}.` : ""}`}
    >
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 12, right: 16, bottom: 0, left: -8 }}>
          <CartesianGrid stroke="#e2e8f0" vertical={false} />
          <XAxis
            dataKey="t"
            type="number"
            scale="time"
            domain={["dataMin", "dataMax"]}
            ticks={xt}
            tickFormatter={(t) =>
              new Date(t).toLocaleDateString("en-GB", weekly ? { day: "numeric", month: "short", timeZone: "UTC" } : { month: "short", timeZone: "UTC" })
            }
            tick={TICK}
            tickLine={false}
            axisLine={{ stroke: "#cbd5e1" }}
          />
          <YAxis
            ticks={ticks}
            domain={[0, ticks[ticks.length - 1]]}
            tickFormatter={(v) => `${Math.round(v * 100)}%`}
            tick={TICK}
            tickLine={false}
            axisLine={false}
            width={48}
          />
          <Tooltip
            formatter={(v) => [pct(v), label]}
            labelFormatter={(t) => `Week of ${dayMonth(new Date(t))}`}
          />
          <Line type="linear" dataKey="share" stroke={LINE} strokeWidth={2} dot={{ r: 3, fill: LINE, stroke: "#fff", strokeWidth: 2 }} activeDot={{ r: 5 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </figure>
  );
}

export default function ToneExplorer() {
  const [tab, setTab] = useState(TONE_TABS[0]);
  const [state, setState] = useState({ loading: true });
  const [picked, setPicked] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setState({ loading: true });
    setPicked(null);
    loadToneTab(API_URL, tab)
      .then((trends) => live && setState({ loading: false, trends }))
      .catch(() => live && setState({ loading: false, error: true }));
    return () => {
      live = false;
    };
  }, [tab, attempt]);
  useEffect(() => setAttempt(0), [tab]);

  const view = useMemo(() => {
    if (!state.trends) return null;
    const s = summariseTone(state.trends);
    const top = s.labels.slice(0, 8).map((l) => ({ label: l, share: s.stats[l].share }));
    return { ...s, top };
  }, [state.trends]);
  const label = picked || view?.top[0]?.label || null;
  const examples = useMemo(() => (state.trends && label ? labelExamples(state.trends, label, 2) : []), [state.trends, label]);
  const max = view ? Math.max(0.0001, ...view.top.map((x) => x.share)) : 1;
  const empty = !state.loading && (state.error || !view || !view.top.length);
  // While the API is still preparing the data (after a restart), try again by itself a few times.
  useEffect(() => {
    if (!empty || attempt >= AUTO_RETRIES) return undefined;
    const t = setTimeout(() => setAttempt((a) => a + 1), RETRY_MS);
    return () => clearTimeout(t);
  }, [empty, attempt]);

  return (
    <div className="space-y-6">
      <div role="group" aria-label="Label family" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
        {TONE_TABS.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tab === t}
            onClick={() => setTab(t)}
            className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition sm:min-h-[40px] ${
              tab === t ? "bg-slate-900 text-white" : "border border-slate-300 bg-white text-slate-800 hover:border-slate-900"
            }`}
          >
            {NICE[t]}
          </button>
        ))}
      </div>

      {state.loading ? (
        <LoadingState label={`Loading ${NICE[tab].toLowerCase()}…`} />
      ) : empty ? (
        <EmptyState title="The tone data is still being prepared">
          {attempt < AUTO_RETRIES ? "Trying again in a few seconds. " : ""}
          <button type="button" onClick={() => setAttempt((a) => a + 1)} className="font-semibold text-pink-700 underline">
            Try again now
          </button>
        </EmptyState>
      ) : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <section aria-labelledby="tone-lead">
            <h2 id="tone-lead" className="text-lg font-semibold text-slate-900">
              Which labels lead
            </h2>
            <p className="text-sm text-slate-600">
              {formatPeriod(view.data.map((d) => d.date))}. Average weekly share of labels in tracked pushes. Pick one to see its trend.
            </p>
            <ul className="mt-4 space-y-1">
              {view.top.map((x) => {
                const on = x.label === label;
                return (
                  <li key={x.label}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => setPicked(x.label)}
                      className={`block w-full rounded-lg px-2 py-2 text-left ${on ? "bg-pink-50" : "hover:bg-slate-50"}`}
                    >
                      <span className="flex items-center justify-between gap-3 text-sm">
                        <span className={`min-w-0 truncate font-medium ${on ? "text-pink-800" : "text-slate-900"}`}>{x.label}</span>
                        <span className="tabular-nums text-slate-700">{pct(x.share)}</span>
                      </span>
                      <span className="mt-1 block h-2 overflow-hidden rounded-full bg-slate-100">
                        <span className={`block h-full rounded-full ${on ? "bg-pink-700" : "bg-pink-300"}`} style={{ width: `${Math.max(2, Math.round((x.share / max) * 100))}%` }} />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <section aria-labelledby="tone-trend" className="min-w-0">
            <h2 id="tone-trend" className="text-lg font-semibold text-slate-900">
              {label}: weekly share
            </h2>
            <p className="text-sm text-slate-600">Share of each week&apos;s labels. Weeks start on Sunday.</p>
            <TrendChart rows={view.data} label={label} />
            {examples.length > 0 && (
              <div className="mt-4 space-y-2">
                <h3 className="text-sm font-semibold text-slate-900">Example pushes</h3>
                <ul className="space-y-2">
                  {examples.map((ex) => (
                    <li key={ex.text} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm leading-snug text-slate-800">
                      {highlightParts(ex.text, ex.matches).map((p, j) =>
                        p.hit ? (
                          <mark key={j} className="rounded-sm bg-pink-100 px-0.5 text-slate-900">
                            {p.text}
                          </mark>
                        ) : (
                          <span key={j}>{p.text}</span>
                        ),
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      )}
      <p className="text-xs text-slate-600">Labels from pushes tracked by NotiFlow. Brands segment and personalise sends, so read them as directional.</p>
    </div>
  );
}
