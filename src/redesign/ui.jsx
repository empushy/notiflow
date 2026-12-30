// Redesign building blocks, in the live theme (tokens.js: pink-700 actions, pink-500 data marks, pink-100 fills,
// slate text, card.base). No new palette, no new fonts.
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

import { API_URL } from "../flags.js";
import { btn } from "../components/ui/tokens";
import { DAYS, HEAT_RAMP, STATUS_TONE, heatLevels, sparkPath, tagRows, timeOf } from "./lib.js";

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
  return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${tone}`}>{kind}</span>;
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
export function HighlightBars({ rows, highlight = -1, height = 96, unit = "", label = "" }) {
  const vals = (rows || []).map((r) => (Number.isFinite(r.value) ? r.value : 0));
  const mx = Math.max(1, ...vals);
  const hi = highlight < 0 ? rows.length - 1 : highlight;
  return (
    <figure aria-label={label}>
      <div className="flex items-end gap-1.5" style={{ height }}>
        {rows.map((r, i) => (
          <div key={r.label} className="flex flex-1 flex-col items-center justify-end" title={`${r.label}: ${r.text ?? r.value}${unit}`}>
            <div className={`w-full rounded-t ${i === hi ? "bg-pink-700" : "bg-slate-300"}`} style={{ height: `${Math.max(3, (vals[i] / mx) * (height - 4))}px` }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1.5 text-[11px] tabular-nums text-slate-500">
        {rows.map((r, i) => (
          <span key={r.label} className={`flex-1 text-center ${i === hi ? "font-semibold text-pink-800" : ""}`}>{r.short ?? r.label}</span>
        ))}
      </div>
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
export function PushCard({ n, tags }) {
  const t = tags ? tagRows(tags) : null;
  return (
    <article className={`${cardCls} !p-4 flex flex-col gap-3`}>
      <div className="rounded-xl bg-slate-100 p-3">
        <div className="flex items-start gap-2.5">
          <BrandMark src={n.icon} name={n.brand} size={28} />
          <div className="min-w-0 flex-1">
            <p className="flex items-baseline justify-between gap-2 text-[13px]">
              <b className="truncate font-semibold text-slate-900">{n.brand}</b>
              <span className="flex-none tabular-nums text-slate-500">{timeOf(n.posted)}</span>
            </p>
            <p className="mt-0.5 line-clamp-3 text-sm text-slate-800">{n.text}</p>
          </div>
        </div>
      </div>
      {t ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px]">
          <dt className="text-slate-500">Trigger</dt><dd className="font-medium text-slate-800">{t.trigger}</dd>
          <dt className="text-slate-500">Offer</dt><dd className="font-medium text-slate-800">{t.offer}</dd>
          <dt className="sr-only">Source</dt><dd className="col-span-2"><Label kind="Inferred" /></dd>
        </dl>
      ) : null}
    </article>
  );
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
export function useGet(path, { auth = false, skip = false } = {}) {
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
export function useTags(pushes, max = 6) {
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
          if (live && j?.labels) setTags((t) => ({ ...t, [p.id]: j.labels }));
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
