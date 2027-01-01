// Redesign building blocks, in the live theme (tokens.js: pink-700 actions, pink-500 data marks, pink-100 fills,
// slate text, card.base). No new palette, no new fonts.
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

import { API_URL, RUN7_WEB, STRONGYES_WEB, WEBPUSH_CHANNEL } from "../flags.js";
import { BEING_ASSIGNED, siteOf } from "./webpush.js";
import { TONE_ACCURACY, pushTone } from "../utils/validatedLabels.js";
import { TIPS, TZ_LABEL, monthMarks, whenLocal } from "./strongyes.js";
import { errorText, getJSON } from "./fetcher.js";
import { btn } from "../components/ui/tokens";
import { DAYS, HEAT_RAMP, STATUS_TONE, dualPaths, heatLevels, pct, shortDate, sparkPath, tagRows, tidyJoin, timeOf } from "./lib.js";

export const cardCls = "rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_6px_24px_rgba(15,23,42,0.06)]";

export function Card({ title, action, children, className = "", as: As = "section", labelledBy }) {
  return (
    <As className={`${cardCls} ${className}`} aria-labelledby={labelledBy}>
      {title || action ? (
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          {title ? <h2 id={labelledBy} className="text-base font-semibold text-slate-900">{title}</h2> : <span />}
          {action}
        </div>
      ) : null}
      {children}
    </As>
  );
}

// "Observed" (counted from what brands sent), "Inferred" (a model's reading) or "Illustrative" (a mock-up).
export function Label({ kind = "Observed" }) {
  const tone = kind === "Inferred" ? "bg-amber-50 text-amber-900 border-amber-200" : kind === "Illustrative" ? "bg-slate-100 text-slate-700 border-slate-300" : "bg-pink-50 text-pink-800 border-pink-200";
  const tip = STRONGYES_WEB ? (kind === "Inferred" ? TIPS.inferred : kind === "Observed" ? TIPS.observed : "") : "";
  return <span title={tip || undefined} className={`inline-flex items-center rounded-full border px-2 py-0.5 ${STRONGYES_WEB ? "text-[12px]" : "text-[11px]"} font-semibold ${tone}`}>{kind}{tip ? <span className="sr-only">: {tip}</span> : null}</span>;
}

export function Eyebrow({ children }) {
  return <p className="text-[12px] font-bold uppercase tracking-wider text-pink-800">{children}</p>;
}

export function Chip({ status }) {
  if (!status) return null;
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-[12px] font-semibold ${STATUS_TONE[status] || STATUS_TONE.Steady}`}>
      {status}
    </span>
  );
}

export function Spark({ values, w = 120, h = 36, area = true, label = "", className = "" }) {
  const p = sparkPath(values, w, h);
  if (!p.line) return <span className={`inline-block text-xs text-slate-500 ${className}`} style={{ width: w }}>{"\u2013"}</span>;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className={className} role={label ? "img" : undefined} aria-label={label || undefined} aria-hidden={label ? undefined : "true"}>
      {area ? <path d={p.area} fill="#FDD9E7" opacity="0.8" /> : null}
      <path d={p.line} fill="none" stroke="#F53F85" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {p.last ? <circle cx={p.last[0]} cy={p.last[1]} r="2.8" fill="#D10B57" /> : null}
    </svg>
  );
}

// Bars with the last (or a chosen) bar highlighted: [{label, value}]
// STRONGYES_WEB (Mom-test MOM-7, UI-4): `usual` draws the usual level as a dashed line with its name, and the week
// labels get a month row (bars whose label is an ISO date), so "3 10 17" reads as weeks of a named month.
export function HighlightBars({ rows, highlight = -1, height = 96, unit = "", label = "", usual = null, usualLabel = "usual week" }) {
  const vals = (rows || []).map((r) => (Number.isFinite(r.value) ? r.value : 0));
  const withUsual = STRONGYES_WEB && Number.isFinite(usual);
  const mx = Math.max(1, ...vals, withUsual ? usual * 1.08 : 0);
  const hi = highlight < 0 ? rows.length - 1 : highlight;
  const marks = STRONGYES_WEB ? monthMarks(rows) : [];
  const usualY = withUsual ? (usual / mx) * (height - 4) : 0;
  return (
    <figure aria-label={label}>
      <div className="relative flex items-end gap-1.5" style={{ height }}>
        {rows.map((r, i) => (
          <div key={r.label} className="flex flex-1 flex-col items-center justify-end" title={`${r.label}: ${r.text ?? r.value}${unit}`}>
            <div className={`w-full rounded-t ${i === hi ? "bg-pink-700" : "bg-slate-300"}`} style={{ height: `${Math.max(3, (vals[i] / mx) * (height - 4))}px` }} />
          </div>
        ))}
        {withUsual ? (
          <div className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-slate-600" style={{ bottom: usualY }} aria-hidden="true">
            <span className="absolute -top-[18px] right-0 rounded bg-white/90 px-1 text-[11px] font-semibold text-slate-700">{usualLabel}</span>
          </div>
        ) : null}
      </div>
      <div className={`mt-1 flex gap-1.5 text-[11px] tabular-nums ${STRONGYES_WEB ? "text-slate-600" : "text-slate-500"}`}>
        {rows.map((r, i) => (
          <span key={r.label} className={`flex-1 text-center ${i === hi ? "font-semibold text-pink-800" : ""}`}>{r.short ?? r.label}</span>
        ))}
      </div>
      {marks.length ? (
        <div className="relative mt-0.5 h-4 text-[11px] font-semibold text-slate-700" aria-hidden="true">
          {marks.map((m) => (
            <span key={m.i} className="absolute" style={{ left: `${(m.i / Math.max(1, rows.length)) * 100}%` }}>{m.text}</span>
          ))}
        </div>
      ) : null}
    </figure>
  );
}

// Hour × weekday heatmap from a 7×24 share grid (the API's `heat`), ramp levels relative to the busiest hour.
export function Heatmap({ heat, label = "Share of pushes by hour and weekday" }) {
  const lv = heatLevels(heat);
  if (!lv.length) return null;
  return (
    <figure aria-label={label} className="overflow-x-auto">
      <table className="border-separate" style={{ borderSpacing: 2 }}>
        <thead className="sr-only">
          <tr><th>Day</th>{Array.from({ length: 24 }, (_, h) => <th key={h}>{h}:00</th>)}</tr>
        </thead>
        <tbody>
          {lv.map((r, d) => (
            <tr key={DAYS[d]}>
              <th scope="row" className="pr-2 text-left text-[11px] font-medium text-slate-600">{DAYS[d]}</th>
              {r.map((v, h) => (
                <td key={h} className="h-4 w-4 rounded-[3px] sm:h-[18px] sm:w-[18px]" style={{ background: HEAT_RAMP[v] }}>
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
    </figure>
  );
}

export function BrandMark({ src, name, size = 32 }) {
  const [bad, setBad] = useState(false);
  const style = { width: size, height: size };
  if (!src || bad)
    return (
      <span style={style} className="inline-flex flex-none items-center justify-center rounded-lg bg-pink-100 text-sm font-bold text-pink-800" aria-hidden="true">
        {(name || "?").trim().charAt(0).toUpperCase()}
      </span>
    );
  return <img src={src} alt="" style={style} loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)} className="flex-none rounded-lg border border-slate-200 bg-white object-cover" />;
}

// A rendered notification (lock-screen frame) with the model's Offer / Trigger rows, labelled Inferred.
// `save`: optional node (the "+ Save" control) shown under the frame.
export function PushCard({ n, tags, save }) {
  const t = tags ? tagRows(tags, { validated: RUN7_WEB }) : null;
  if (n?.channel === "email") return <SubjectCard n={n} save={save} />;
  if (WEBPUSH_CHANNEL && n?.channel === "web") return <BrowserCard n={n} t={t} save={save} />;
  return (
    <article className={`${cardCls} !p-4 flex flex-col gap-3`}>
      {WEBPUSH_CHANNEL ? <p className="-mb-1 flex items-center gap-1.5 text-[12px] font-semibold text-slate-600"><PhoneIcon />App push {"\u00b7"} lock screen</p> : null}
      <div className={WEBPUSH_CHANNEL ? "rounded-2xl bg-slate-800 p-2" : "contents"}>
      <div className="rounded-xl bg-slate-100 p-3">
        <div className="flex items-start gap-2.5">
          <BrandMark src={n.icon} name={n.brand} size={28} />
          <div className="min-w-0 flex-1">
            <p className="flex items-baseline justify-between gap-2 text-[13px]">
              <b className="truncate font-semibold text-slate-900">{n.brand}</b>
              {STRONGYES_WEB ? <time dateTime={n.posted} title={TZ_LABEL} className="flex-none tabular-nums text-slate-600">{whenLocal(n.posted)}</time> : <span className="flex-none tabular-nums text-slate-500">{timeOf(n.posted)}</span>}
            </p>
            <p className="mt-0.5 line-clamp-3 text-sm text-slate-800">{RUN7_WEB ? tidyJoin(n.text) : n.text}</p>
          </div>
        </div>
      </div>
      </div>
      <ToneLine n={n} />
      <TagRows t={t} />
      {save ? <div className="mt-auto">{save}</div> : null}
    </article>
  );
}

// Tone per push (tone-3): only a validated tone the API sent; the Inferred chip links the reading to Methodology.
function ToneLine({ n }) {
  const tone = pushTone(n);
  return tone ? (
    <p className="flex flex-wrap items-center gap-2 text-[13px]" data-tone={tone.key}>
      <span className="text-slate-500">Tone</span><b className="font-medium text-slate-800">{tone.label}</b>
      <Label kind="Inferred" /><span className="text-[11px] text-slate-500">NotiFlow tone model, {TONE_ACCURACY}</span>
    </p>
  ) : null;
}

function TagRows({ t }) {
  return t ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px]">
          <dt className="text-slate-500">Trigger</dt><dd className="font-medium text-slate-800">{t.trigger}</dd>
          <dt className="text-slate-500">Offer</dt><dd className="font-medium text-slate-800">{t.offer}</dd>
          <dt className="sr-only">Source</dt>
          <dd className="col-span-2 flex flex-wrap items-center gap-2"><Label kind="Inferred" />{RUN7_WEB ? <span className="text-[11px] text-slate-500">NotiFlow push model</span> : null}</dd>
        </dl>
  ) : null;
}

function PhoneIcon() {
  return <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="2" /><path d="M11 18h2" /></svg>;
}

// A web push as a browser shows it (WEBPUSH_CHANNEL): a window bar with the site's address and the notification
// toast in its corner. App push keeps the lock-screen frame. Desktop or phone, it is all "Web push".
export function BrowserCard({ n, t, save }) {
  const site = siteOf(n);
  return (
    <article className={`${cardCls} !p-4 flex flex-col gap-3`}>
      <p className="-mb-1 flex items-center gap-1.5 text-[12px] font-semibold text-slate-600">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2" /><path d="M2 9h20" /></svg>
        Web push {"\u00b7"} browser
      </p>
      <div className="overflow-hidden rounded-xl border border-slate-300 bg-slate-50">
        <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-200/70 px-2.5 py-1.5" aria-hidden="true">
          <span className="flex gap-1"><i className="h-2 w-2 rounded-full bg-slate-400" /><i className="h-2 w-2 rounded-full bg-slate-400" /><i className="h-2 w-2 rounded-full bg-slate-400" /></span>
          <span className="min-w-0 flex-1 truncate rounded-md bg-white px-2 py-0.5 text-[11px] text-slate-600">{site}</span>
        </div>
        <div className="p-2.5">
          <div className="ml-auto max-w-[95%] rounded-lg border border-slate-200 bg-white p-2.5 shadow-[0_4px_14px_rgba(15,23,42,0.12)]">
            <div className="flex items-start gap-2">
              <BrandMark src={n.icon} name={site} size={24} />
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline justify-between gap-2 text-[13px]">
                  <b className="truncate font-semibold text-slate-900">{site}</b>
                  {STRONGYES_WEB ? <time dateTime={n.sent_at || n.posted} title={TZ_LABEL} className="flex-none tabular-nums text-slate-600">{whenLocal(n.sent_at || n.posted)}</time> : <span className="flex-none tabular-nums text-slate-500">{timeOf(n.posted)}</span>}
                </p>
                <p className="mt-0.5 line-clamp-3 text-sm text-slate-800">{tidyJoin(n.text)}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
      {n.industry_status === "being_assigned" ? <p className="text-[12px] text-slate-600">{BEING_ASSIGNED}</p> : null}
      <ToneLine n={n} />
      <TagRows t={t} />
      {save ? <div className="mt-auto">{save}</div> : null}
    </article>
  );
}

// An email in an inbox row: sender, time and the subject line (subject-line frame). Only shown when the API serves
// subject lines (REDESIGN_EMAIL_SUBJECTS_ENABLED); the card never shows a body.
export function SubjectCard({ n, save }) {
  return (
    <article className={`${cardCls} !p-4 flex flex-col gap-3`}>
      <div className="rounded-xl border border-slate-200 bg-white p-3">
        <p className="flex items-baseline justify-between gap-2 text-[13px]">
          <b className="truncate font-semibold text-slate-900">{n.brand}</b>
          <span className="flex-none tabular-nums text-slate-500">{shortDate(n.posted)}</span>
        </p>
        <p className="mt-1 line-clamp-2 text-sm font-semibold text-slate-800">{n.subject}</p>
        <p className="mt-1 text-[12px] text-slate-500">Email · subject line</p>
      </div>
      {save ? <div className="mt-auto">{save}</div> : null}
    </article>
  );
}

// This year (pink-500, solid) against the same weeks a year earlier (slate, dashed: context) on ONE y axis, with a
// direct label on each line, a legend, a crosshair tooltip per week and gaps left as gaps. rows: [{label, a, b}],
// a / b shares 0..1.
export function DualLine({ rows, label, aName = "This year", bName = "Last year", h = 170, fmt = (v) => pct(v) }) {
  const W = 640;
  const [hover, setHover] = useState(null);
  const p = dualPaths(rows.map((r) => r.a), rows.map((r) => r.b), W, h);
  if (!p) return <p className="text-sm text-slate-600">Not enough weeks with figures yet.</p>;
  const lastIdx = (key) => {
    for (let i = rows.length - 1; i >= 0; i--) if (Number.isFinite(rows[i][key])) return i;
    return -1;
  };
  const ia = lastIdx("a"), ib = lastIdx("b");
  const ticks = [p.max, (p.max + p.min) / 2, p.min];
  const months = rows.map((r, i) => ({ i, m: String(r.label).slice(5, 7), d: r.label })).filter((r, i, a) => i === 0 || r.m !== a[i - 1].m);
  const hv = hover != null ? rows[hover] : null;
  return (
    <figure aria-label={label}>
      <div className="mb-2 flex flex-wrap gap-4 text-[12px] text-slate-700" aria-hidden="true">
        <span className="inline-flex items-center gap-1.5"><span className="inline-block h-0.5 w-5 bg-[#F53F85]" />{aName}</span>
        <span className="inline-flex items-center gap-1.5"><span className="inline-block w-5 border-t-2 border-dashed border-slate-500" />{bName}</span>
      </div>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${h}`} className="w-full" style={{ height: h }} preserveAspectRatio="none" role="img" aria-label={label}
          onMouseLeave={() => setHover(null)}
          onMouseMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const i = Math.round(((e.clientX - r.left) / r.width) * (rows.length - 1));
            setHover(Math.max(0, Math.min(rows.length - 1, i)));
          }}>
          {ticks.map((t) => <line key={t} x1="0" x2={W} y1={p.y(t)} y2={p.y(t)} stroke="#E2E8F0" strokeWidth="1" />)}
          <path d={p.b} fill="none" stroke="#64748B" strokeWidth="2" strokeDasharray="6 5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          <path d={p.a} fill="none" stroke="#F53F85" strokeWidth="2.4" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          {hover != null ? <line x1={p.x(hover)} x2={p.x(hover)} y1="0" y2={h} stroke="#94A3B8" strokeWidth="1" vectorEffect="non-scaling-stroke" /> : null}
        </svg>
        {ia >= 0 ? <span className="pointer-events-none absolute right-0 -translate-y-1/2 rounded bg-white/90 px-1 text-[11px] font-semibold text-slate-900" style={{ top: p.y(rows[ia].a) }}>{fmt(rows[ia].a)}</span> : null}
        {ib >= 0 ? <span className="pointer-events-none absolute -translate-y-1/2 rounded bg-white/90 px-1 text-[11px] text-slate-600" style={{ top: p.y(rows[ib].b), left: `calc(${(ib / Math.max(1, rows.length - 1)) * 100}% - 2.5rem)` }}>{fmt(rows[ib].b)}</span> : null}
        {hv ? (
          <div className="pointer-events-none absolute top-0 z-10 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[12px] shadow" style={{ left: `min(calc(${(hover / Math.max(1, rows.length - 1)) * 100}% + 8px), calc(100% - 150px))` }}>
            <p className="font-semibold text-slate-900">Week of {shortDate(hv.label)}</p>
            <p className="tabular-nums text-slate-700">{aName}: {Number.isFinite(hv.a) ? fmt(hv.a) : "no figure"}</p>
            <p className="tabular-nums text-slate-700">{bName}: {Number.isFinite(hv.b) ? fmt(hv.b) : "no figure"}</p>
          </div>
        ) : null}
      </div>
      <div className="relative mt-1 h-4 text-[11px] text-slate-500" aria-hidden="true">
        {months.filter((_, k) => k % 2 === 0).map((m) => (
          <span key={m.d} className="absolute" style={{ left: `${(m.i / Math.max(1, rows.length - 1)) * 100}%` }}>{shortDate(m.d).split(" ")[1]}</span>
        ))}
      </div>
      <table className="sr-only">
        <caption>{label}</caption>
        <thead><tr><th>Week</th><th>{aName}</th><th>{bName}</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.label}><td>{r.label}</td><td>{Number.isFinite(r.a) ? fmt(r.a) : STRONGYES_WEB ? "gap week" : "none"}</td><td>{Number.isFinite(r.b) ? fmt(r.b) : STRONGYES_WEB ? "gap week" : "none"}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}

// Horizontal share bars, one series (pink-500), value labels in text ink: rows [{key, label, share}].
export function HBars({ rows, label, max }) {
  const mx = max || Math.max(0.0001, ...rows.map((r) => r.share || 0));
  return (
    <ul className="space-y-2" aria-label={label}>
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[7.5rem_1fr_3rem] items-center gap-3 text-sm" title={`${r.label}: ${pct(r.share)}`}>
          <span className="truncate text-slate-700">{r.label}</span>
          <span className="h-3 rounded bg-slate-100"><span className="block h-3 rounded-r bg-pink-500" style={{ width: `${Math.max(1, (r.share / mx) * 100)}%` }} /></span>
          <span className="text-right font-semibold tabular-nums text-slate-900">{pct(r.share)}</span>
        </li>
      ))}
    </ul>
  );
}

// A moment's sending around its day: index per day (100 = usual day) from 14 days before to 7 after; the usual day
// dashed, the day itself marked. points: [{day, index}]
export function MomentCurve({ points, label, h = 150 }) {
  const [hover, setHover] = useState(null);
  const pts = (points || []).filter((p) => Number.isFinite(p.index));
  if (pts.length < 3) return <p className="text-sm text-slate-600">Not enough years for a daily line.</p>;
  const W = 640, pad = 10;
  const d0 = pts[0].day, d1 = pts[pts.length - 1].day;
  const mx = Math.max(130, ...pts.map((p) => p.index)), mn = Math.min(70, ...pts.map((p) => p.index));
  const x = (d) => ((d - d0) / Math.max(1, d1 - d0)) * W;
  const y = (v) => h - pad - ((v - mn) / (mx - mn)) * (h - 2 * pad);
  const line = pts.map((p, i) => `${i ? "L" : "M"}${x(p.day).toFixed(1)} ${y(p.index).toFixed(1)}`).join(" ");
  const area = `${line} L${x(d1)} ${h} L${x(d0)} ${h} Z`;
  const hv = hover != null ? pts[hover] : null;
  return (
    <figure aria-label={label}>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${h}`} className="w-full" style={{ height: h }} preserveAspectRatio="none" role="img" aria-label={label}
          onMouseLeave={() => setHover(null)}
          onMouseMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const d = d0 + ((e.clientX - r.left) / r.width) * (d1 - d0);
            let best = 0;
            pts.forEach((p, i) => { if (Math.abs(p.day - d) < Math.abs(pts[best].day - d)) best = i; });
            setHover(best);
          }}>
          <path d={area} fill="#FDD9E7" opacity="0.7" />
          <line x1="0" x2={W} y1={y(100)} y2={y(100)} stroke="#64748B" strokeDasharray="6 5" vectorEffect="non-scaling-stroke" />
          <line x1={x(0)} x2={x(0)} y1="0" y2={h} stroke="#D10B57" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
          <path d={line} fill="none" stroke="#F53F85" strokeWidth="2.4" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          {hv ? <line x1={x(hv.day)} x2={x(hv.day)} y1="0" y2={h} stroke="#94A3B8" vectorEffect="non-scaling-stroke" /> : null}
        </svg>
        {hv ? (
          <div className="pointer-events-none absolute top-0 z-10 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[12px] shadow" style={{ left: `min(calc(${((hv.day - d0) / Math.max(1, d1 - d0)) * 100}% + 8px), calc(100% - 160px))` }}>
            <p className="font-semibold text-slate-900">{hv.day === 0 ? "The day itself" : hv.day < 0 ? `${-hv.day} days before` : `${hv.day} days after`}</p>
            <p className="tabular-nums text-slate-700">{hv.index - 100 >= 0 ? "+" : "\u2212"}{Math.abs(hv.index - 100)}% vs a usual day</p>
          </div>
        ) : null}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-slate-500" aria-hidden="true">
        <span>{-d0} days before</span><span className="font-semibold text-pink-800">The day</span><span>{d1} after</span>
      </div>
      <figcaption className="mt-2 text-[12px] text-slate-500">Dashed line: a usual day. Each brand counts once; the middle of past years.</figcaption>
      <table className="sr-only"><caption>{label}</caption><tbody>{pts.map((p) => <tr key={p.day}><td>{p.day}</td><td>{p.index}</td></tr>)}</tbody></table>
    </figure>
  );
}

// Moment vs usual shares (offers) as two bars: the moment in pink-500, the usual day in slate (context), labelled.
export function PairBars({ now, before, nowLabel, beforeLabel }) {
  return (
    <div className="space-y-1.5">
      {[[nowLabel, now, "bg-pink-500"], [beforeLabel, before, "bg-slate-400"]].map(([l, v, c]) => (
        <div key={l} className="grid grid-cols-[6.5rem_1fr_2.75rem] items-center gap-2 text-[12px] text-slate-700">
          <span>{l}</span>
          <span className="h-3 rounded bg-slate-100"><span className={`block h-3 rounded-r ${c}`} style={{ width: `${Math.min(100, Math.max(1, (v || 0) * 100))}%` }} /></span>
          <span className="text-right font-semibold tabular-nums text-slate-900">{pct(v)}</span>
        </div>
      ))}
    </div>
  );
}

// GET /web/redesign/industry/<key> (8-week KPIs, same weeks last year, offers by week, triggers). A 404 (flag off on
// the API) or an error leaves `data` empty, so pages keep their older panels.
export function useIndustryData(key, cc = "") {
  const r = useGet(key ? `/web/redesign/industry/${encodeURIComponent(key)}${cc ? `?country=${cc}` : ""}` : "", { skip: !key });
  return { ...r, data: r.data && !r.data.error ? r.data : null };
}

// A panel that needs an account (or Watchlist): one line and one button, never fake figures.
export function Locked({ title, text, cta = "Sign in free", to }) {
  const here = typeof window !== "undefined" ? window.location.pathname + window.location.search : "/dashboard";
  return (
    <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-pink-300 bg-pink-50 p-4">
      {title ? <p className="font-semibold text-slate-900">{title}</p> : null}
      <p className="text-sm text-slate-700">{text}</p>
      <Link to={to || `/auth?next=${encodeURIComponent(here)}`} className={btn.primary}>{cta}</Link>
    </div>
  );
}

export function Skeleton({ h = 120 }) {
  return <div className="w-full animate-pulse rounded-xl bg-slate-100" style={{ height: h }} />;
}

// GET `${API_URL}${path}` (JSON). auth: send the Auth0 token when signed in. skip: don't fetch.
// RUN7_WEB: every call sends the token when signed in (per-user API limits, not the office address), identical calls
// share one request (fetcher.js), and a 429 waits for Retry-After and tries again; if it is still limited the state
// carries `error.status === 429` and the hook tries once more by itself after the wait. `retry()` reloads.
export function useGet(path, opts = {}) {
  return RUN7_WEB ? useGetShared(path, opts) : useGetOld(path, opts);
}

function useGetShared(path, { auth = true, skip = false } = {}) {
  const { isAuthenticated, isLoading, getAccessTokenSilently } = useAuth0();
  const [state, setState] = useState({ loading: !skip });
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    if (skip || !path) {
      setState({ skipped: true });
      return undefined;
    }
    if (isLoading) return undefined;
    let live = true;
    let timer = null;
    setState((s) => (s.data && s.path === path ? { ...s, loading: true } : { loading: true, path }));
    (async () => {
      let token = "";
      if (auth && isAuthenticated) {
        try {
          token = await getAccessTokenSilently();
        } catch {
          token = "";
        }
      }
      return getJSON(API_URL, path, { token, fresh: nonce > 0 });
    })().then(
      (data) => live && setState({ data, path }),
      (error) => {
        if (!live) return;
        setState({ error, path });
        if (error?.status === 429 && nonce < 2) timer = setTimeout(() => live && setNonce((n) => n + 1), (error.retryAfter || 5) * 1000);
      },
    );
    return () => {
      live = false;
      if (timer) clearTimeout(timer);
    };
  }, [path, auth, skip, isAuthenticated, isLoading, getAccessTokenSilently, nonce]);
  return { ...state, retry: () => setNonce((n) => n + 1) };
}

// A failed load, in words that never read as data: busy (429, retrying by itself) or couldn't load, with a Retry.
export function LoadError({ r, className = "" }) {
  if (!r?.error) return null;
  const busy = r.error.status === 429;
  return (
    <div role="status" className={`flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700 ${className}`}>
      <span>{errorText(r.error)}</span>
      {r.retry && !busy ? <button type="button" onClick={r.retry} className="font-semibold text-pink-800 underline underline-offset-2">Try again</button> : null}
    </div>
  );
}

function useGetOld(path, { auth = false, skip = false } = {}) {
  const { isAuthenticated, isLoading, getAccessTokenSilently } = useAuth0();
  const [state, setState] = useState({ loading: !skip });
  useEffect(() => {
    if (skip || !path) {
      setState({ skipped: true });
      return undefined;
    }
    if (auth && isLoading) return undefined;
    let live = true;
    setState({ loading: true });
    (async () => {
      const headers = { Accept: "application/json" };
      if (auth && isAuthenticated) {
        try {
          headers.Authorization = `Bearer ${await getAccessTokenSilently()}`;
        } catch {
          /* signed-out answer */
        }
      }
      const r = await fetch(`${API_URL}${path}`, { headers });
      // A 404 with a JSON body is an answer (e.g. coverage "found: false"), not a failure.
      if (r.status === 404) {
        const body = await r.json().catch(() => null);
        if (body && typeof body === "object") return body;
      }
      if (!r.ok) {
        const e = new Error(`HTTP ${r.status}`);
        e.status = r.status;
        throw e;
      }
      return r.json();
    })().then(
      (data) => live && setState({ data }),
      (error) => live && setState({ error }),
    );
    return () => {
      live = false;
    };
  }, [path, auth, skip, isAuthenticated, isLoading, getAccessTokenSilently]);
  return state;
}

// Offer / trigger labels for a few pushes from the deployed push tagger (POST /web/tools/tag). One at a time, at most
// `max`; a push the model can't answer (warming, busy, off) simply has no tag rows.
// RUN7_WEB: one POST /web/tools/tag/batch for the whole list (up to 48, so filters and the CSV see every card), with
// the token when signed in, and answers kept per text for the visit; an API without the batch route (404) falls back
// to the one-at-a-time calls.
export function useTags(pushes, max = 6) {
  return RUN7_WEB ? useTagsBatch(pushes, Math.max(max, 48)) : useTagsOne(pushes, max);
}

const tagMemo = new Map();
let batchMissing = false;
const tagOf = (j) => (j?.labels ? { ...j.labels, offer_text: (j.spans || []).find((s) => s?.label === "discount")?.text || "" } : null);

function useTagsBatch(pushes, max) {
  const { isAuthenticated, getAccessTokenSilently } = useAuth0();
  const [tags, setTags] = useState({});
  const list = (pushes || []).slice(0, max);
  const key = list.map((p) => p.id).join(",");
  useEffect(() => {
    let live = true;
    const text = (p) => String(p.text || "").slice(0, 300);
    const known = {};
    const todo = [];
    for (const p of list) {
      const hit = tagMemo.get(text(p));
      if (hit) known[p.id] = hit;
      else todo.push(p);
    }
    setTags(known);
    if (!todo.length) return undefined;
    (async () => {
      if (!batchMissing) {
        const headers = { "Content-Type": "application/json" };
        if (isAuthenticated) {
          try {
            headers.Authorization = `Bearer ${await getAccessTokenSilently()}`;
          } catch {
            /* address limit */
          }
        }
        try {
          const r = await fetch(`${API_URL}/web/tools/tag/batch`, {
            method: "POST",
            headers,
            body: JSON.stringify({ items: todo.map((p) => ({ id: String(p.id), title: "", body: text(p) })) }),
          });
          if (r.status === 404) batchMissing = true;
          else if (r.ok) {
            const j = await r.json();
            const got = {};
            for (const p of todo) {
              const t = tagOf(j?.results?.[String(p.id)]);
              if (t) {
                tagMemo.set(text(p), t);
                got[p.id] = t;
              }
            }
            if (tagMemo.size > 2000) tagMemo.clear();
            if (live) setTags((cur) => ({ ...cur, ...got }));
            return;
          } else return;
        } catch {
          return;
        }
      }
      for (const p of todo.slice(0, 12)) {
        if (!live) return;
        try {
          const r = await fetch(`${API_URL}/web/tools/tag`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title: "", body: text(p) }),
          });
          if (!r.ok) continue;
          const t = tagOf(await r.json());
          if (t) tagMemo.set(text(p), t);
          if (live && t) setTags((cur) => ({ ...cur, [p.id]: t }));
        } catch {
          /* no tags */
        }
      }
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, isAuthenticated]);
  return tags;
}

function useTagsOne(pushes, max = 6) {
  const [tags, setTags] = useState({});
  const key = (pushes || []).slice(0, max).map((p) => p.id).join(",");
  useEffect(() => {
    let live = true;
    (async () => {
      for (const p of (pushes || []).slice(0, max)) {
        if (!live) return;
        try {
          const r = await fetch(`${API_URL}/web/tools/tag`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title: "", body: String(p.text || "").slice(0, 300) }),
          });
          if (!r.ok) continue;
          const j = await r.json();
          // The offer's own words: the first discount span the model marked (exact push text, not a summary).
          const words = (j?.spans || []).find((s) => s?.label === "discount")?.text || "";
          if (live && j?.labels) setTags((t) => ({ ...t, [p.id]: { ...j.labels, offer_text: words } }));
        } catch {
          /* no tags */
        }
      }
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return tags;
}
