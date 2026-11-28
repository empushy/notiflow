// /this-week: the last 7 days of pushes from the retail apps NotiFlow tracks. Behind VITE_FEATURE_PUSH_PAGES.
import React from "react";
import { Link } from "react-router-dom";
import { Bars, DataNote, Loading, Panel, PushPageShell, PushQuote, RecapCta } from "../../components/push/PushParts";
import { FEATURE_PUSH_ALERTS, fmtDay, fmtHour, useSnapshot } from "../../utils/pushSnapshot";

function ThisWeek() {
  const { data: snap, error } = useSnapshot();
  if (!snap) {
    return (
      <PushPageShell>
        <Loading error={error} />
      </PushPageShell>
    );
  }
  const w = snap.week;
  const pages = snap.brand_pages || {};
  const max = Math.max(1, ...w.brands.map((b) => b.pushes));
  const busiest = w.hours
    .map((n, h) => ({ h, n }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 3)
    .filter((x) => x.n > 0);

  return (
    <PushPageShell>
      <header className="space-y-2">
        <p className="text-sm font-semibold text-pink-600">This week in retail push</p>
        <h1 className="font-extrabold text-3xl sm:text-4xl text-slate-950">
          {w.pushes} retail pushes, {fmtDay(w.from, { day: "numeric", month: "short" })} to{" "}
          {fmtDay(w.to, { day: "numeric", month: "short" })}
        </h1>
        <p className="text-slate-700">Who sent what in the last 7 days, word for word, and when. Updated every morning.</p>
      </header>

      <Panel kicker="Pushes per brand" title="Last 7 days">
        <ul className="space-y-3">
          {w.brands.map((b) => (
            <li key={b.slug} className="grid grid-cols-[8rem_1fr_2.5rem] sm:grid-cols-[11rem_1fr_3rem] items-center gap-3">
              <span className="text-sm font-medium text-slate-800 truncate">
                {pages[b.slug] && pages[b.slug].public_page !== false ? (
                  <Link to={`/brand/${b.slug}`} className="text-pink-700 hover:underline">
                    {b.name}
                  </Link>
                ) : (
                  b.name
                )}
              </span>
              <span className="h-3 rounded-full bg-slate-100 overflow-hidden" title={`${b.name}: ${b.pushes} pushes`}>
                <span className="block h-full rounded-full bg-pink-500" style={{ width: `${(b.pushes / max) * 100}%` }} />
              </span>
              <span className="text-sm text-slate-700 text-right tabular-nums">{b.pushes}</span>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel kicker="Busiest hours (Dublin time)" title={busiest.length ? `Most pushes went out at ${busiest.map((x) => fmtHour(x.h)).join(", ")}` : "Pushes by hour"}>
        <Bars
          values={w.hours}
          labels={w.hours.map((_, h) => fmtHour(h))}
          tick={(h) => (h % 3 === 0 ? String(h).padStart(2, "0") : "")}
          summary={`Pushes by hour of day. Busiest: ${busiest.map((x) => `${fmtHour(x.h)} (${x.n})`).join(", ")}`}
        />
      </Panel>

      <Panel kicker="Word for word" title="A few of this week's pushes">
        <ul className="grid gap-3 sm:grid-cols-2">
          {w.examples.map((q, i) => (
            <PushQuote key={i} q={q} />
          ))}
        </ul>
      </Panel>

      <RecapCta />
      {FEATURE_PUSH_ALERTS && (
        <p className="text-sm text-slate-700">
          Want to hear when a brand sends a push?{" "}
          <Link to="/alerts" className="text-pink-700 font-semibold hover:underline">
            Get a daily email digest
          </Link>
          .
        </p>
      )}
      <DataNote snap={snap} />
    </PushPageShell>
  );
}

export default ThisWeek;
