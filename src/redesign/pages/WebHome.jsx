// Redesign screen 6: website home (artboard WebHome) at "/" when REDESIGN is on (signed in: the dashboard).
// - Hero with a live product preview: an industry's sending vs usual (/web/explore/overview), a rising term
//   (/web/explore/trending?tab=trending) and the newest notifications (/web/recent-notifications). Live, so labelled
//   "Live preview", never illustrative numbers.
// - Datastream panel (dark slate-900, Inter extrabold): a radial 24-hour clock drawn from the live hourly shape
//   (/web/explore/when, all industries, last 8 weeks; night hours in gold) and only the approved 2026-review figures:
//   1 in 6 (23:00 to 07:00), 1.9x, 1.2x, 4.6/day (queue post "2026 in four numbers", Kieran re-approved 8 Dec).
// - Three feature columns and the "Is your rival tracked?" band.
// - Web push as a channel (WEBPUSH_CHANNEL): the preview labels its app pushes "App push" and adds the newest web
//   push in a browser frame (/web/webpush/latest, shopping first, else any industry); none yet = "Web push: being added".
import React from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

import WebShell, { RivalLookup } from "../WebShell.jsx";
import { BrandMark, Label, Spark, useGet } from "../ui.jsx";
import { growthText, hourCurve, latestIndex, signed, timeOf, vsUsual, webInIndustry, freshFirst } from "../lib.js";
import { btn } from "../../components/ui/tokens";
import { cleanPushes } from "../../utils/starred";
import { RUN9_WEB, WEBPUSH_CHANNEL } from "../../flags.js";
import { siteOf } from "../webpush.js";

const REVIEW = [
  { v: "1.9\u00d7", t: "more pushes used \ud83d\udc40 than a year before" },
  { v: "1.2\u00d7", t: "Black Friday against a normal day, every app industry" },
  { v: "4.6/day", t: "from the typical news app" },
];

function Clock({ curve }) {
  const mx = Math.max(...curve, 0.0001);
  const C = 190;
  const seg = curve.map((v, h) => {
    const a0 = (h / 24) * 2 * Math.PI - Math.PI / 2 + 0.02;
    const a1 = ((h + 1) / 24) * 2 * Math.PI - Math.PI / 2 - 0.02;
    const r0 = 80, r1 = 80 + (v / mx) * 95;
    const p = (r, a) => `${(C + r * Math.cos(a)).toFixed(1)} ${(C + r * Math.sin(a)).toFixed(1)}`;
    const night = h >= 23 || h < 7;
    return { h, d: `M${p(r0, a0)} L${p(r1, a0)} A${r1.toFixed(1)} ${r1.toFixed(1)} 0 0 1 ${p(r1, a1)} L${p(r0, a1)} A${r0} ${r0} 0 0 0 ${p(r0, a0)} Z`, night };
  });
  return (
    <svg viewBox="0 0 380 380" className="mx-auto w-full max-w-[380px]" role="img" aria-label="Share of app pushes by hour of day, last 8 weeks. Night hours, 23:00 to 07:00, in gold.">
      {seg.map((s) => <path key={s.h} d={s.d} fill={s.night ? "#FDC12A" : "#94A3B8"} />)}
      <text x={C} y={C - 6} textAnchor="middle" fill="#FFFFFF" fontSize="40" fontWeight="800">1 in 6</text>
      <text x={C} y={C + 22} textAnchor="middle" fill="#CBD5E1" fontSize="13">arrive 23:00 to 07:00</text>
      {[0, 12].map((h) => {
        const a = (h / 24) * 2 * Math.PI - Math.PI / 2;
        return <text key={h} x={C + 66 * Math.cos(a)} y={C + 66 * Math.sin(a) + 4} textAnchor="middle" fill="#CBD5E1" fontSize="11">{String(h).padStart(2, "0")}</text>;
      })}
    </svg>
  );
}

// The newest web push for the preview: shopping & beauty first, any industry when shopping has none this week.
function useWebPreview() {
  const shop = useGet(WEBPUSH_CHANNEL ? "/web/webpush/latest?limit=1&industry=retail" : "", { skip: !WEBPUSH_CHANNEL });
  const shopRows = shop.data?.industry === "retail" ? webInIndustry(cleanPushes(shop.data.results || []), "retail") : [];
  // Persona run 9 (R9-6): the preview sits under Shopping & beauty, so no other industry's site fills it (RUN9_WEB).
  const needAll = WEBPUSH_CHANNEL && !RUN9_WEB && !!shop.data && !shopRows.length;
  const any = useGet(needAll ? "/web/webpush/latest?limit=1&industry=all" : "", { skip: !needAll });
  const anyRows = any.data?.industry === "all" ? cleanPushes(any.data.results || []) : [];
  return { row: shopRows[0] || anyRows[0] || null, loading: shop.loading || any.loading };
}

function WebRow({ n }) {
  const site = siteOf(n);
  return (
    <div className="overflow-hidden rounded-xl border border-slate-300 bg-slate-50">
      <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-200/70 px-2.5 py-1" aria-hidden="true">
        <span className="flex gap-1"><i className="h-1.5 w-1.5 rounded-full bg-slate-400" /><i className="h-1.5 w-1.5 rounded-full bg-slate-400" /><i className="h-1.5 w-1.5 rounded-full bg-slate-400" /></span>
        <span className="min-w-0 flex-1 truncate rounded bg-white px-2 text-[11px] text-slate-600">{site}</span>
      </div>
      <div className="flex items-start gap-2.5 p-3">
        <BrandMark src={n.icon} name={site} size={26} />
        <div className="min-w-0 flex-1">
          <p className="flex justify-between gap-2 text-[13px]"><b className="truncate text-slate-900">{site}</b><span className="tabular-nums text-slate-500">{timeOf(n.sent_at || n.posted)}</span></p>
          <p className="line-clamp-2 text-sm text-slate-800">{n.text}</p>
        </div>
      </div>
    </div>
  );
}

function Preview() {
  const ov = useGet("/web/explore/overview?sector=retail");
  // Persona run 9 (R9-19): the last 14 days (ends at the data date), not the last full week ("merry christmas" on 2 Jan).
  const tr = useGet(`/web/explore/trending?tab=trending${RUN9_WEB ? "&window=day" : ""}`);
  const rec = useGet("/web/recent-notifications?limit=3&market=retail");
  const m = (ov.data?.markets || []).find((x) => x.key === "retail");
  const last = latestIndex(m?.weekly_index);
  const ch = last ? vsUsual(last.index) : null;
  const t = freshFirst(tr.data?.items || [])[0];
  const notes = rec.data?.market === "retail" ? cleanPushes(rec.data.notifications || []) : [];
  const webp = useWebPreview();
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-[0_24px_80px_-30px_rgba(15,23,42,0.25)] sm:p-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 p-4">
          <p className="text-[13px] text-slate-600">Shopping & beauty sending vs usual</p>
          <div className="mt-1 flex items-end justify-between gap-2">
            <p className="text-3xl font-bold tabular-nums text-slate-950">{ch == null ? "\u2013" : signed(ch)}</p>
            <Spark values={(m?.weekly_index || []).map((w) => w.index)} w={100} h={36} />
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 p-4">
          <p className="truncate text-[13px] text-slate-600">Trending {t ? `\u00b7 \u201c${t.term}\u201d` : ""}</p>
          <div className="mt-1 flex items-end justify-between gap-2">
            <p className="text-3xl font-bold tabular-nums text-slate-950">{t ? growthText(t) : "\u2013"}</p>
            <Spark values={t?.spark} w={100} h={36} />
          </div>
        </div>
      </div>
      {WEBPUSH_CHANNEL ? <p className="mt-3 text-[12px] font-semibold text-slate-600">App push {"\u00b7"} lock screen</p> : null}
      <ul className={WEBPUSH_CHANNEL ? "mt-1.5 space-y-2" : "mt-3 space-y-2"}>
        {(WEBPUSH_CHANNEL ? notes.slice(0, 2) : notes).map((n) => (
          <li key={n.id} className="flex items-start gap-2.5 rounded-xl bg-slate-100 p-3">
            <BrandMark src={n.icon} name={n.brand} size={26} />
            <div className="min-w-0 flex-1">
              <p className="flex justify-between gap-2 text-[13px]"><b className="truncate text-slate-900">{n.brand}</b><span className="tabular-nums text-slate-500">{timeOf(n.posted)}</span></p>
              <p className="line-clamp-2 text-sm text-slate-800">{n.text}</p>
            </div>
          </li>
        ))}
      </ul>
      {WEBPUSH_CHANNEL ? (
        <>
          <p className="mt-3 text-[12px] font-semibold text-slate-600">Web push {"\u00b7"} browser</p>
          <div className="mt-1.5">
            {webp.row ? <WebRow n={webp.row} /> : webp.loading ? <div className="h-[86px] rounded-xl bg-slate-100" aria-hidden="true" /> : <p className="rounded-xl border border-dashed border-slate-300 px-3 py-2 text-sm text-slate-700">Web push: being added.</p>}
          </div>
        </>
      ) : null}
      <p className="mt-3 text-[12px] text-slate-500">Live preview from today{"\u2019"}s data.</p>
    </div>
  );
}

const FEATURES = [
  { n: "1", h: "Watch your rivals", p: "Pick your brands. See their timing, offers and tone, and get what changed every Monday." },
  { n: "2", h: "Benchmark your industry", p: "How often your industry sends, when, and with what offers, so you know what normal looks like." },
  { n: "3", h: "Spot trends early", p: "Words, emoji and campaign tactics as they start spreading across brands." },
];

export default function WebHome() {
  const { isAuthenticated, isLoading } = useAuth0();
  const when = useGet("/web/explore/when");
  if (!isLoading && isAuthenticated) return <Navigate to="/dashboard" replace />;
  const curve = when.data?.live?.heat ? hourCurve(when.data.live.heat) : null;
  return (
    <WebShell meta={{ title: "NotiFlow: see every push your competitors send", path: "/" }}>
      <section className="mx-auto grid max-w-[1200px] items-center gap-10 px-4 pb-14 pt-8 sm:px-6 lg:grid-cols-[1.05fr_1fr]">
        <div>
          <p className="text-[13px] font-bold uppercase tracking-wider text-pink-800">Push and email intelligence</p>
          <h1 className="mt-3 text-[2.4rem] font-extrabold leading-[1.1] tracking-tight text-slate-950 sm:text-6xl">See every push your competitors send.</h1>
          <p className="mt-5 max-w-xl text-lg text-slate-700">Timing, offers, tone and trends from real {WEBPUSH_CHANNEL ? "app push, web push" : "app"} and email messages across your industry. Watch your rivals and get what changed every Monday.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/auth?next=%2Fdashboard" className={btn.primary}>Start free</Link>
            <Link to="/brands" className={btn.secondary}>Look up a brand</Link>
          </div>
          <p className="mt-3 text-sm text-slate-600">Free to explore. Watchlist from {"\u20ac"}99 a month.</p>
        </div>
        <Preview />
      </section>

      <section className="mx-auto max-w-[1200px] px-4 sm:px-6" aria-labelledby="ds">
        <div className="grid items-center gap-8 rounded-3xl bg-slate-900 p-6 text-white sm:p-10 lg:grid-cols-[1fr_1fr]">
          <div>
            <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-pink-200">NotiFlow Datastream {"\u00b7"} 2026</p>
            <h2 id="ds" className="mt-3 text-4xl font-extrabold tracking-tight sm:text-5xl">The 24 hours of app push</h2>
            <p className="mt-4 max-w-md text-slate-200">Share of app pushes by hour sent. One in six arrives between 11pm and 7am.</p>
            <ul className="mt-6 grid gap-4 sm:grid-cols-3">
              {REVIEW.map((s) => (
                <li key={s.v} className="border-t-2 border-pink-500 pt-3">
                  <p className="text-2xl font-extrabold tabular-nums">{s.v}</p>
                  <p className="mt-1 text-[13px] text-slate-300">{s.t}</p>
                </li>
              ))}
            </ul>
            <Link to="/insights" className="mt-6 inline-flex min-h-[44px] items-center font-semibold text-pink-200 hover:text-white">Read the stories {"\u2192"}</Link>
          </div>
          <div>{curve ? <Clock curve={curve} /> : <div className="mx-auto aspect-square w-full max-w-[380px] rounded-full bg-white/5" aria-hidden="true" />}</div>
          <p className="text-[12px] text-slate-400 lg:col-span-2">Headline figures from NotiFlow{"\u2019"}s 2026 review. Hour shape: live, all industries, last 8 weeks.</p>
        </div>
      </section>

      <section id="product" className="mx-auto grid max-w-[1200px] gap-6 px-4 py-14 sm:px-6 md:grid-cols-3" aria-label="What NotiFlow does">
        {FEATURES.map((f) => (
          <div key={f.n}>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-pink-100 font-bold text-pink-800">{f.n}</span>
            <h3 className="mt-3 text-lg font-semibold text-slate-900">{f.h}</h3>
            <p className="mt-1 text-slate-700">{f.p}</p>
          </div>
        ))}
      </section>

      <div className="px-4 sm:px-6"><RivalLookup /></div>
      <p className="mx-auto mt-4 max-w-[1200px] px-4 text-[12px] text-slate-500 sm:px-6"><Label kind="Observed" /> NotiFlow shows what brands send: timing, wording and offers.</p>
    </WebShell>
  );
}
