// /this-week: the last 7 days of retail push, from the nightly outward snapshot. Behind VITE_FEATURE_PUSH_PAGES.
// Shares and masked quotes only (schema 4): no push counts, no list of the brands we track. A brand's own page is
// found by name (the search box) or from a quote.
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bars, DataNote, Loading, Panel, PushPageShell, PushQuote } from "../../components/push/PushParts";
import { FEATURE_PUSH_ALERTS, fmtDay, fmtHour, slugify, useWeek } from "../../utils/pushSnapshot";

function FindBrand() {
  const [name, setName] = useState("");
  const navigate = useNavigate();
  const go = (e) => {
    e.preventDefault();
    const slug = slugify(name);
    if (slug) navigate(`/brand/${slug}`);
  };
  return (
    <form onSubmit={go} className="flex flex-col sm:flex-row gap-2" role="search">
      <label htmlFor="find-brand" className="sr-only">
        Brand name
      </label>
      <input
        id="find-brand"
        className="form-input flex-1 rounded-lg"
        placeholder="A retail brand, e.g. ASOS"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <button type="submit" className="px-4 py-2 rounded-lg font-semibold bg-pink-700 text-white hover:bg-pink-800">
        See its last 30 days
      </button>
    </form>
  );
}

function ThisWeek() {
  const { data: snap, error } = useWeek();
  if (!snap || !snap.week) {
    return (
      <PushPageShell title="This week in push" path="/this-week">
        <Loading error={error} />
      </PushPageShell>
    );
  }
  const w = snap.week;
  const dayLabels = w.days.map((d) => fmtDay(d));
  const pct = (v) => `${v}% of the week's pushes`;
  const busiest = [...w.hour_share.keys()].sort((a, b) => w.hour_share[b] - w.hour_share[a]).slice(0, 3);

  return (
    <PushPageShell title="This week in push" path="/this-week">
      <header className="space-y-2">
        <p className="text-sm font-semibold text-pink-700">This week in retail push</p>
        <h1 className="font-extrabold text-3xl sm:text-4xl text-slate-950">
          Retail push, {fmtDay(w.from, { day: "numeric", month: "short" })} to {fmtDay(w.to, { day: "numeric", month: "short" })}
        </h1>
        <p className="text-slate-700">When retail brands pushed in the last 7 days, and what they said, word for word. Updated every morning.</p>
      </header>

      <Panel kicker="Day by day" title="Share of the week's retail pushes">
        <Bars
          values={w.day_share}
          labels={dayLabels}
          tick={(i) => dayLabels[i]}
          format={pct}
          height={110}
          summary={`Share of the week's retail pushes by day: ${w.day_share.map((v, i) => `${dayLabels[i]} ${v}%`).join(", ")}.`}
        />
      </Panel>

      <Panel kicker="UTC" title="When in the day">
        <Bars
          values={w.hour_share}
          labels={w.hour_share.map((_, h) => `${fmtHour(h)} UTC`)}
          tick={(h) => (h % 3 === 0 ? String(h).padStart(2, "0") : "")}
          format={pct}
          highlight={busiest}
          summary={`Share of the week's retail pushes by hour of day, UTC: ${w.hour_share
            .map((v, h) => (v ? `${fmtHour(h)} ${v}%` : null))
            .filter(Boolean)
            .join(", ")}.`}
        />
      </Panel>

      {w.examples.length > 0 && (
        <Panel kicker="Word for word" title="A few of this week's pushes">
          <ul className="grid gap-3 sm:grid-cols-2">
            {w.examples.map((q, i) => (
              <PushQuote key={i} q={q} />
            ))}
          </ul>
          <p className="text-sm text-slate-700 mt-3">
            More from{" "}
            {w.examples.map((q, i) => (
              <React.Fragment key={q.slug || i}>
                {i > 0 && (i === w.examples.length - 1 ? " or " : ", ")}
                <Link to={`/brand/${q.slug}`} className="text-pink-700 hover:underline">
                  {q.brand}
                </Link>
              </React.Fragment>
            ))}
            .
          </p>
        </Panel>
      )}

      <Panel kicker="Brand pages" title="Look up a brand">
        <FindBrand />
      </Panel>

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
