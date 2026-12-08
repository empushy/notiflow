// /this-week: the last 7 days of pushes from the retail apps NotiFlow tracks. Behind VITE_FEATURE_PUSH_PAGES.
import React from "react";
import { Link } from "react-router-dom";
import { Bars, DataNote, Loading, Panel, PushPageShell, PushQuote, RecapCta } from "../../components/push/PushParts";
import { FEATURE_PUSH_ALERTS, fmtDay, fmtHour, useSnapshot } from "../../utils/pushSnapshot";
// No volume ranking on this page: brands and examples are listed A to Z and nothing says which sent "most".

function ThisWeek() {
  const { data: snap, error } = useSnapshot();
  if (!snap) {
    return (
      <PushPageShell title="This week in push" path="/this-week">
        <Loading error={error} />
      </PushPageShell>
    );
  }
  const w = snap.week;
  const pages = snap.brand_pages || {};
  // A to Z, each brand on its own scale: brands are never ranked or charted against each other.
  const brands = [...w.brands].sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
  const dayLabels = w.days.map((d) => fmtDay(d));

  return (
    <PushPageShell title="This week in push" path="/this-week">
      <header className="space-y-2">
        <p className="text-sm font-semibold text-pink-700">This week in retail push</p>
        <h1 className="font-extrabold text-3xl sm:text-4xl text-slate-950">
          {w.pushes} retail pushes, {fmtDay(w.from, { day: "numeric", month: "short" })} to{" "}
          {fmtDay(w.to, { day: "numeric", month: "short" })}
        </h1>
        <p className="text-slate-700">Who sent what in the last 7 days, word for word, and when. Updated every morning.</p>
      </header>

      <Panel kicker="Brands A to Z" title="Each brand's last 7 days">
        <p className="text-sm text-slate-600 mb-4">Each brand's days are drawn on its own scale, so read each row on its own.</p>
        <ul className="space-y-3">
          {brands.map((b) => (
            <li key={b.slug} className="grid grid-cols-[8rem_1fr_5.5rem] sm:grid-cols-[11rem_1fr_6rem] items-center gap-3">
              <span className="text-sm font-medium text-slate-800 truncate">
                {pages[b.slug] && pages[b.slug].public_page !== false ? (
                  <Link to={`/brand/${b.slug}`} className="text-pink-700 hover:underline">
                    {b.name}
                  </Link>
                ) : (
                  b.name
                )}
              </span>
              <Bars
                values={b.per_day}
                labels={dayLabels}
                tick={() => ""}
                height={28}
                summary={`${b.name}, pushes per day over the last 7 days: ${b.per_day.join(", ")}.`}
              />
              <span className="text-sm text-slate-700 text-right tabular-nums">
                {b.pushes} {b.pushes === 1 ? "push" : "pushes"}
              </span>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel kicker="Dublin time" title="Pushes by hour of day">
        <Bars
          values={w.hours}
          labels={w.hours.map((_, h) => fmtHour(h))}
          tick={(h) => (h % 3 === 0 ? String(h).padStart(2, "0") : "")}
          summary={`Pushes by hour of day, Dublin time: ${w.hours
            .map((n, h) => (n ? `${fmtHour(h)} ${n}` : null))
            .filter(Boolean)
            .join(", ")}.`}
        />
      </Panel>

      <Panel kicker="Word for word" title="A few of this week's pushes">
        <ul className="grid gap-3 sm:grid-cols-2">
          {[...w.examples].sort((a, b) => (a.brand || "").localeCompare(b.brand || "", "en", { sensitivity: "base" })).map((q, i) => (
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
