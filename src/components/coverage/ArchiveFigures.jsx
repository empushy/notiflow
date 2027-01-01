// Archive figures for an archive brand (persona run 3 item 16, run 4 items 14 + 1): moved out of pages/ArchiveView.jsx so
// brand pages can show the same block for push.source "archive" (GET /web/coverage/brand). Shares, bands and words only.
import React from "react";

import { Meter } from "../explore/parts";
import { RUN4_WEB, RUN8_WEB } from "../../flags.js";
import { archiveLightLines } from "../../utils/coverage.js";

const pct = (v) => (Number.isFinite(v) ? `${Math.round(v * 100)}%` : "\u2013");
const possessiveName = (n) => (/s$/i.test(String(n)) ? `${n}'` : `${n}'s`);

// The archive figures block: tiles, weekday shares, copy traits. Used for the brand's own figures (source "brand") and,
// under a market heading, for market_figures (source "market": the market's average archive app).
// Run 4 item 8/14 (`market`): the tiles say they are the market's average archive app, never the brand's.
export function ArchiveFigures({ f, title = "", market = false }) {
  const who = market && RUN4_WEB ? ", the average app" : "";
  const days = (f?.weekdays || []).filter((d) => d && d.day && Number.isFinite(d.share));
  const max = Math.max(0.01, ...days.map((d) => d.share)) * 1.15;
  const traits = (f?.traits || []).filter((t) => t && t.label);
  return (
    <>
      {title ? <h2 className="text-base font-semibold text-slate-900">{title}</h2> : null}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {f.busiest_weekday ? (
          <div>
            <p className="text-xl font-bold text-slate-950">{f.busiest_weekday}</p>
            <p className="text-sm text-slate-600">busiest weekday{who}</p>
          </div>
        ) : null}
        {Number.isFinite(f.days_with_a_push) ? (
          <div>
            <p className="text-xl font-bold text-slate-950">{pct(f.days_with_a_push)}</p>
            <p className="text-sm text-slate-600">of days had a push{who}</p>
          </div>
        ) : null}
        {/* run 8 R8-3: a brand's own pushes-a-day is a volume; the market's average app keeps it */}
        {f.per_day && (market || !RUN8_WEB) ? (
          <div>
            <p className="text-xl font-bold text-slate-950">{f.per_day}</p>
            <p className="text-sm text-slate-600">on a day it pushed{who}</p>
          </div>
        ) : null}
        {f.length ? (
          <div>
            <p className="text-xl font-bold text-slate-950">{f.length}</p>
            <p className="text-sm text-slate-600">typical length{who}</p>
          </div>
        ) : null}
      </div>
      {days.length ? (
        <div>
          <h3 className="mb-2 text-sm font-semibold text-slate-700">Share of the week by day</h3>
          <ul>
            {days.map((d) => (
              <Meter key={d.day} label={d.day} value={d.share} max={max} valueText={pct(d.share)} />
            ))}
          </ul>
        </div>
      ) : null}
      {traits.length ? (
        <p className="text-sm text-slate-700">
          Copy: {traits.map((t) => (Number.isFinite(t.share) ? `${t.label} ${pct(t.share)}` : t.label)).join(" · ")}
        </p>
      ) : null}
    </>
  );
}

// Run 4 item 14: an archive brand with few archive pushes gets its own figures as bands and words (light view).
export function ArchiveLight({ light, name }) {
  const lines = archiveLightLines(light);
  if (!lines.length) return null;
  return (
    <div className="space-y-1" data-archive-light>
      <h2 className="text-base font-semibold text-slate-900">{possessiveName(name)} own archive pushes</h2>
      <ul className="space-y-1 text-base text-slate-900">
        {lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
    </div>
  );
}
