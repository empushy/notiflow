// Small pieces shared by the Explore v2 sections: stat tile, meter row (bar + year-ago tick), sparkline, withheld note.
// One hue (pink-700 for marks, slate for ticks); text slate-600 or darker for AA.
import React from "react";

import { sparkSegments } from "../../utils/explore";

export const box = "rounded-2xl border border-slate-200 bg-white p-4 sm:p-5";

export function Tile({ label, value, delta, foot, wide = false }) {
  return (
    <div className={`rounded-xl border border-slate-200 bg-white p-4 ${wide ? "col-span-2" : ""}`}>
      <p className="text-sm text-slate-600">{label}</p>
      <p className="mt-1 flex flex-wrap items-baseline gap-2">
        <span className="text-2xl font-bold tabular-nums text-slate-900 sm:text-3xl">{value}</span>
        {delta && <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-700">{delta}</span>}
      </p>
      {foot && <p className="mt-1 text-sm text-slate-600">{foot}</p>}
    </div>
  );
}

// One row of a meter list: label, bar (share of `max`), optional tick (comparison), optional dot (the picked brand),
// value. `markText` names the dot's value for screen readers.
export function Meter({ label, value, tick, mark, markText, max = 1, valueText, muted = false }) {
  const w = (v) => `${Math.max(0, Math.min(100, (v / max) * 100))}%`;
  return (
    <li className="grid grid-cols-[minmax(4.5rem,9rem)_1fr_3rem] items-center gap-3 py-1.5 text-sm">
      <span className={muted ? "text-slate-600" : "text-slate-800"}>{label}</span>
      <span className="relative h-2.5 rounded-full bg-slate-100" aria-hidden="true">
        <span className="absolute inset-y-0 left-0 rounded-full bg-pink-700" style={{ width: w(value) }} />
        {tick != null && <span className="absolute -top-1.5 h-5 w-0.5 bg-slate-900" style={{ left: w(tick) }} />}
        {mark != null && (
          <span className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-900 bg-white" style={{ left: w(mark) }} />
        )}
      </span>
      <span className="text-right font-semibold tabular-nums text-slate-900">
        {valueText}
        {markText && <span className="sr-only"> ({markText})</span>}
      </span>
    </li>
  );
}

export function Spark({ rows, label }) {
  const W = 120, H = 28;
  const { segments, last, base } = sparkSegments(rows, W, H);
  // No line yet: keep the row height and say nothing (outward rule: no withheld-data notes).
  if (!segments.length) return <span className="block h-7" aria-hidden="true" />;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-7 w-32" role="img" aria-label={label}>
      {base != null && <line x1="0" x2={W} y1={base} y2={base} stroke="#e2e8f0" strokeDasharray="2 2" />}
      {segments.map((d, i) => (
        <path key={i} d={d} fill="none" stroke="#be185d" strokeWidth="1.75" strokeLinejoin="round" />
      ))}
      {last && <circle cx={last.x} cy={last.y} r="2.5" fill="#be185d" />}
    </svg>
  );
}

const WHY = {
  too_few_apps: "No figure for this market in these weeks. Try a longer window or another market.",
  gap_in_data: "No figure for these weeks. Try a longer window.",
};
export function Withheld({ reason, className = "" }) {
  return <p className={`rounded-xl bg-slate-50 p-4 text-sm text-slate-700 ${className}`}>{WHY[reason] || WHY.too_few_apps}</p>;
}
