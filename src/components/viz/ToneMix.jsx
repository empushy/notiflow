// Tone mix (feat/dashboard-wow): one 100% bar per row (a brand, its market, rivals), the five tone families in a fixed
// order and colour (utils/vizInsights TONE_ORDER / TONE_COLOR: colour follows the family, never its rank), a 2 px
// gap between segments, and the values as text in the table under the bars (two of the five colours sit under 3:1 on
// white, so identity and value never rest on colour alone). Families a free tier does not get fold into "Other".
import React, { useState } from "react";

import { OTHER_TONE, TONE_COLOR, TONE_ORDER, TONE_SHORT, toneSegments } from "../../utils/vizInsights";
import { pct } from "../../utils/explore";

const label = (k) => (k === "other" ? "Other tones" : TONE_SHORT[k] || k);

export default function ToneMix({ rows, caption = null, compact = false }) {
  const [hover, setHover] = useState(null); // family key under the pointer or focus: highlights its column
  const data = (rows || []).filter((r) => r && r.tone);
  if (!data.length) return null;
  const keys = [...TONE_ORDER.filter((k) => data.some((r) => Number.isFinite(r.tone[k]))), ...(data.some((r) => toneSegments(r.tone).some((s) => s.key === "other")) ? ["other"] : [])];
  return (
    <figure className="space-y-3">
      <div className="space-y-2" aria-hidden="true">
        {data.map((r) => (
          <div key={r.label} className={`grid items-center gap-3 ${compact ? "grid-cols-[minmax(5rem,8rem)_1fr]" : "grid-cols-[minmax(6rem,11rem)_1fr]"}`}>
            <span className={`truncate text-sm ${r.strong ? "font-semibold text-slate-900" : "text-slate-700"}`} title={r.label}>{r.short || r.label}</span>
            <span className={`flex w-full gap-[2px] overflow-hidden rounded-md ${compact ? "h-4" : "h-6"}`}>
              {toneSegments(r.tone).map((s) => (
                <span
                  key={s.key}
                  title={`${label(s.key)}: ${pct(s.share)}`}
                  onMouseEnter={() => setHover(s.key)}
                  onMouseLeave={() => setHover(null)}
                  className="h-full transition-opacity first:rounded-l-md last:rounded-r-md"
                  style={{ width: `${s.share * 100}%`, background: s.color, opacity: hover && hover !== s.key ? 0.35 : 1 }}
                />
              ))}
            </span>
          </div>
        ))}
      </div>
      <table className="w-full text-sm">
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <thead>
          <tr className="text-left text-slate-600">
            <th scope="col" className="py-1 pr-2 font-medium">Tone</th>
            {data.map((r) => (
              <th key={r.label} scope="col" className="max-w-[9rem] truncate py-1 pl-2 text-right font-medium" title={r.label}>{r.short || r.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {keys.map((k) => (
            <tr
              key={k}
              className={`border-t border-slate-100 ${hover === k ? "bg-slate-50" : ""}`}
              onMouseEnter={() => setHover(k)}
              onMouseLeave={() => setHover(null)}
            >
              <th scope="row" className="py-1 pr-2 text-left font-normal text-slate-800">
                <span className="mr-2 inline-block h-3 w-3 rounded-sm align-[-1px]" style={{ background: k === "other" ? OTHER_TONE : TONE_COLOR[k] }} aria-hidden="true" />
                {label(k)}
              </th>
              {data.map((r) => {
                const seg = toneSegments(r.tone).find((s) => s.key === k);
                return (
                  <td key={r.label} className="py-1 pl-2 text-right tabular-nums text-slate-900">{seg ? pct(seg.share) : Number.isFinite(r.tone[k]) ? "0%" : "–"}</td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

