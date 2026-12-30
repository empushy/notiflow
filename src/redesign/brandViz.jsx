// Brand page visuals for the redesign (GET /web/brand-profile, /pushes, /pair; api BRAND_PROFILE_ENABLED).
// Live theme only: pink-500 data marks, pink-700 highlights, the live heatmap ramp, slate text, card.base.
// Levels, shares and words only: never a count.
import React from "react";

import { BrandMark, Label, cardCls } from "./ui.jsx";
import { BAND_TONE, DAYS, HEAT_RAMP, curvePoints, hourBand, longDate, monthTicks, offerCell, pct, statText, timeOf } from "./lib.js";

// The brand's own hour x weekday grid, from API ramp levels (0..5).
export function LevelHeatmap({ levels, label }) {
  if (!Array.isArray(levels) || !levels.length) return null;
  return (
    <figure aria-label={label} className="overflow-x-auto">
      <table className="border-separate" style={{ borderSpacing: 2 }}>
        <thead className="sr-only">
          <tr><th>Day</th>{Array.from({ length: 24 }, (_, h) => <th key={h}>{h}:00</th>)}</tr>
        </thead>
        <tbody>
          {levels.map((r, d) => (
            <tr key={DAYS[d]}>
              <th scope="row" className="pr-2 text-left text-[11px] font-medium text-slate-600">{DAYS[d]}</th>
              {r.map((v, h) => (
                <td key={h} className="h-4 w-4 rounded-[3px] sm:h-[18px] sm:w-[18px]" style={{ background: HEAT_RAMP[v] || HEAT_RAMP[0] }} title={`${DAYS[d]} ${hourBand(h)}`}>
                  <span className="sr-only">{`level ${v} of 5`}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-1 flex justify-between pl-8 text-[11px] tabular-nums text-slate-500" aria-hidden="true">
        <span>00</span><span>06</span><span>12</span><span>18</span><span>23</span>
      </div>
      <div className="mt-2 flex items-center gap-1 pl-8 text-[11px] text-slate-500" aria-hidden="true">
        <span>Quiet</span>
        {HEAT_RAMP.map((c) => <span key={c} className="inline-block h-2.5 w-4 rounded-sm" style={{ background: c }} />)}
        <span>Busiest</span>
      </div>
    </figure>
  );
}

// 24-hour curve: the brand (solid pink, area) against its industry's average (dashed slate), on one scale.
export function CurveCompare({ brand, industry, name, industryLabel }) {
  const W = 480, H = 120;
  const max = Math.max(0.0001, ...(brand || []), ...(industry || []));
  const b = curvePoints(brand, max, W, H);
  const i = curvePoints(industry, max, W, H);
  if (!b && !i) return null;
  return (
    <figure aria-label={`${name}: share of pushes by hour of day against ${industryLabel}`}>
      <svg viewBox={`0 0 ${W} ${H + 18}`} className="h-36 w-full" preserveAspectRatio="none" aria-hidden="true">
        {[0, 6, 12, 18].map((h) => <line key={h} x1={(h / 23) * W} x2={(h / 23) * W} y1="0" y2={H} stroke="#E2E8F0" strokeWidth="1" />)}
        {b ? <polygon points={`0,${H} ${b} ${W},${H}`} fill="#FDD9E7" opacity="0.7" /> : null}
        {i ? <polyline points={i} fill="none" stroke="#64748B" strokeWidth="2" strokeDasharray="5 4" /> : null}
        {b ? <polyline points={b} fill="none" stroke="#F53F85" strokeWidth="2.5" strokeLinejoin="round" /> : null}
        {[0, 6, 12, 18, 23].map((h) => (
          <text key={h} x={Math.min(W - 14, (h / 23) * W)} y={H + 14} fontSize="11" fill="#64748B">{String(h).padStart(2, "0")}</text>
        ))}
      </svg>
      <figcaption className="mt-1 flex flex-wrap gap-x-4 text-[12px] text-slate-600">
        <span><span className="mr-1 inline-block w-4 border-t-[3px] border-pink-500 align-middle" />{name}</span>
        {i ? <span><span className="mr-1 inline-block w-4 border-t-2 border-dashed border-slate-500 align-middle" />{industryLabel} average</span> : null}
      </figcaption>
    </figure>
  );
}

// 52-week offers calendar: one cell per week, darker = more of that week's pushes named an offer.
export function OffersCalendar({ weeks, name }) {
  const ticks = monthTicks(weeks);
  return (
    <figure aria-label={`${name}: share of pushes with an offer, week by week, last 52 weeks`}>
      <div className="overflow-x-auto">
        <div className="min-w-[620px]">
          <div className="relative mb-1 h-4 text-[11px] text-slate-500" aria-hidden="true">
            {ticks.map((t) => <span key={t.i} className="absolute" style={{ left: `${(t.i / Math.max(1, weeks.length)) * 100}%` }}>{t.label}</span>)}
          </div>
          <div className="flex gap-[3px]">
            {weeks.map((w) => {
              const c = offerCell(w);
              const title = c === "gap" ? `Week of ${longDate(w.week)}: no data that week` : c === "quiet" ? `Week of ${longDate(w.week)}: sent little` : `Week of ${longDate(w.week)}: ${pct(w.share)} with an offer`;
              const style = c === "gap"
                ? { background: "repeating-linear-gradient(45deg,#F1F5F9,#F1F5F9 3px,#E2E8F0 3px,#E2E8F0 6px)" }
                : c === "quiet" ? { background: "#F8FAFC", border: "1px solid #E2E8F0" } : { background: HEAT_RAMP[c] };
              return <span key={w.week} title={title} className="h-9 flex-1 rounded-[3px]" style={style}><span className="sr-only">{title}</span></span>;
            })}
          </div>
        </div>
      </div>
      <figcaption className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-slate-600">
        <span className="inline-flex items-center gap-1">No offers {HEAT_RAMP.slice(1).map((c) => <span key={c} className="inline-block h-2.5 w-3.5 rounded-sm" style={{ background: c }} />)} Every push</span>
        <span className="inline-flex items-center gap-1"><span className="inline-block h-2.5 w-3.5 rounded-sm border border-slate-200 bg-slate-50" /> Sent little</span>
        <span className="inline-flex items-center gap-1"><span className="inline-block h-2.5 w-3.5 rounded-sm" style={{ background: "repeating-linear-gradient(45deg,#F1F5F9,#F1F5F9 2px,#E2E8F0 2px,#E2E8F0 4px)" }} /> No data that week</span>
      </figcaption>
    </figure>
  );
}

// A stat card against industry peers: the brand's value, a bar with the industry average marked, a band word.
export function PeerStat({ row, extra }) {
  if (!row) return null;
  const isShare = row.unit === "share";
  const scale = isShare ? 1 : Math.max(row.value || 0, row.industry || 0) * 1.25 || 1;
  const w = Math.min(100, ((row.value || 0) / scale) * 100);
  const m = row.industry == null ? null : Math.min(100, (row.industry / scale) * 100);
  return (
    <div className={`${cardCls} !p-4`}>
      <p className="text-sm text-slate-600">{row.label}</p>
      <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight text-slate-950">{statText(row)}</p>
      <div className="relative mt-3 h-2 rounded-full bg-slate-100" aria-hidden="true">
        <span className="absolute inset-y-0 left-0 rounded-full bg-pink-500" style={{ width: `${w}%` }} />
        {m != null ? <span className="absolute -top-1 h-4 w-0.5 bg-slate-700" style={{ left: `${m}%` }} /> : null}
      </div>
      <p className="mt-2 text-[12px] text-slate-600">
        {row.industry != null ? <>Industry average <b className="tabular-nums text-slate-800">{statText({ ...row, value: row.industry })}</b></> : "Industry average still building"}
      </p>
      {row.words ? <span className={`mt-2 inline-flex rounded-full border px-2 py-0.5 text-[12px] font-semibold ${BAND_TONE[row.band] || BAND_TONE.middle_half}`}>{row.words}</span> : null}
      {extra}
    </div>
  );
}

function PairSide({ title, n }) {
  return (
    <div className="flex-1">
      <p className="mb-1.5 text-[12px] font-bold uppercase tracking-wider text-slate-500">{title}</p>
      <div className="rounded-xl bg-slate-100 p-3">
        <div className="flex items-start gap-2.5">
          <BrandMark src={n.icon} name={n.brand} size={26} />
          <div className="min-w-0 flex-1">
            <p className="flex items-baseline justify-between gap-2 text-[13px]">
              <b className="truncate font-semibold text-slate-900">{n.brand}</b>
              <span className="flex-none tabular-nums text-slate-500">{longDate(n.posted)} {timeOf(n.posted)}</span>
            </p>
            <p className="mt-0.5 text-sm text-slate-800">{n.text}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

// Before / after: the same brand's comparable push then and now, with what changed (Inferred from the build's features).
export function BeforeAfter({ pair }) {
  if (!pair || !pair.now || !pair.then) return null;
  const year = pair.kind === "year";
  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <PairSide title={year ? "A year ago" : "Earlier weeks"} n={pair.then} />
        <PairSide title={year ? "This fortnight" : "This week"} n={pair.now} />
      </div>
      <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-slate-800">
        <b>What changed:</b> {pair.change} <Label kind="Inferred" />
      </p>
    </div>
  );
}
