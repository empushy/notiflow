// Complete weeks against the usual week (the line labelled "usual"), plus this week so far as a hatched bar.
// Changes only (utils/pace.js), never index numbers. Used by "This week in <market>" and the starred-brand rows.
import React from "react";

import { barGeometry, barsAria, signedPct } from "../../utils/pace";

const BAR = "#F98EB7";
const BAR_STRONG = "#D10B57";
const HATCH = `repeating-linear-gradient(135deg, ${BAR_STRONG} 0 3px, #fde4ee 3px 6px)`;

export default function PaceBars({ weeks, pace, n = 4, size = "sm", label = "" }) {
  const g = barGeometry(weeks, pace, n);
  if (!g.bars.some((b) => b.h != null)) return null;
  const tall = size === "md";
  const lastFull = g.bars.filter((b) => !b.current && b.h != null).pop();
  return (
    <span className="inline-flex flex-col" role="img" aria-label={barsAria(g.bars, label)}>
      <span className={`relative inline-flex items-end gap-[3px] pr-10 ${tall ? "h-24" : "h-8"}`} aria-hidden="true">
        <span className="pointer-events-none absolute bottom-0 left-0 right-10 border-b border-slate-300" />
        <span className="pointer-events-none absolute left-0 right-10 border-t border-dashed border-slate-500" style={{ bottom: `${g.usual * 100}%` }} />
        <span className="pointer-events-none absolute right-0 w-9 translate-y-1/2 whitespace-nowrap pl-1 text-[11px] leading-none text-slate-600" style={{ bottom: `${g.usual * 100}%` }}>
          usual
        </span>
        {g.bars.map((b) =>
          b.h == null ? (
            <span key={b.week} className={`block ${tall ? "w-5" : "w-4"} h-[2px] bg-slate-200`} title={b.current ? "this week so far" : `week of ${b.week}`} />
          ) : (
            <span
              key={b.week}
              className={`block ${tall ? "w-5" : "w-4"} rounded-t-[3px] ${b.current ? "ring-1 ring-inset ring-[#D10B57]" : ""}`}
              style={{ height: `${b.h * 100}%`, background: b.current ? HATCH : b === lastFull ? BAR_STRONG : BAR }}
              title={`${b.current ? "This week so far" : `Week of ${b.week}`}: ${signedPct(b.pct)} vs usual`}
            />
          ),
        )}
      </span>
      {tall && (
        <span className="mt-1 flex items-center gap-3 text-[11px] text-slate-600" aria-hidden="true">
          <span className="inline-flex items-center gap-1"><span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: BAR }} />full weeks</span>
          {pace?.mode === "so_far" && (
            <span className="inline-flex items-center gap-1"><span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: HATCH }} />so far</span>
          )}
        </span>
      )}
    </span>
  );
}
