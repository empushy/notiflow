// Redesign screen 4: Trends (artboard DashTrends), /trends. Live source: /web/explore/trending (tab=trending: rising,
// peaking, fading and seasonal terms with growth against their usual share and an 8-week line; tab=new: the novelty
// list). Filters are the API's own (industry, country, period, channel). The "Never seen before" strip shows only
// when the novelty build is validated (noveltyReady: the API stops marking it draft); until then it is hidden, and so
// is the New segment.
// 12 months per card (/web/redesign/trends/series, one call for the cards shown): a term whose history supports it
// gets its last 52 weeks; any other keeps its 8-week line, labelled as such.
// Mentions v3 (MENTIONS_V3): a "Named in notifications" block with the validated fine types the API serves
// (/web/explore/mentions groups t3:<type>, e.g. Holiday, Clothing & apparel), Inferred; hidden when there are none.
import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import Shell, { useIndustry } from "../Shell.jsx";
import { Card, Chip, Label, LoadError, Locked, Skeleton, Spark, useGet } from "../ui.jsx";
import { filterOptions, growthText, noveltyReady, shortDate } from "../lib.js";
import { MENTIONS, MENTIONS_R4, MENTIONS_V3, RUN7_WEB, WEBPUSH_CHANNEL } from "../../flags.js";
import InferredChip from "../../components/explore/InferredChip.jsx";
import { entityHref, inferredGroups, mentionsView } from "../../utils/trending.js";
import { btn } from "../../components/ui/tokens";
import { CHANNEL_NAME } from "../webpush.js";

const SEGMENTS = [
  { key: "all", label: "All", test: () => true },
  { key: "rising", label: "Rising", test: (t) => t.status === "rising" || t.status === "breaking_out" },
  { key: "new", label: "New", test: (t) => t.status === "new", novelty: true },
  { key: "peaked", label: "Peaked", test: (t) => t.status === "peaking" || t.status === "fading" },
  { key: "seasonal", label: "Seasonal", test: (t) => t.status === "seasonal" },
];
const CHIP = { rising: "Rising", breaking_out: "Rising", peaking: "Peaked", fading: "Peaked", seasonal: "Seasonal", new: "New" };

function Select({ label, value, onChange, options }) {
  return (
    <label className="flex flex-col gap-1 text-[12px] font-semibold text-slate-600">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="min-h-[40px] rounded-lg border-slate-200 text-sm font-medium text-slate-900 focus:border-pink-700 focus:ring-pink-700">
        {options.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
      </select>
    </label>
  );
}

function TrendCard({ t, sectors, year }) {
  const tags = (t.sectors || []).slice(0, 3).map((k) => sectors.find((s) => s.key === k)?.label || k);
  return (
    <Link to={`/explore/trending/${encodeURIComponent(t.term_id)}`} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_6px_24px_rgba(15,23,42,0.06)] hover:border-pink-300">
      <div className="flex items-start justify-between gap-2">
        <p className="text-lg font-semibold text-slate-950">{t.term}</p>
        <Chip status={CHIP[t.status] || "Steady"} />
      </div>
      <p className="mt-1 text-sm"><b className="tabular-nums text-green-800">{growthText(t)}</b> <span className="text-slate-600">vs its usual share</span></p>
      {year?.supports ? (
        <>
          <Spark values={year.weeks.map((w) => w.index)} w={260} h={56} className="mt-3 w-full" label={`${t.term}, last 12 months`} />
          <p className="mt-1 flex justify-between text-[11px] text-slate-500"><span>{shortDate(year.weeks[0]?.week)}</span><span>12 months</span><span>{shortDate(year.weeks[year.weeks.length - 1]?.week)}</span></p>
        </>
      ) : (
        <>
          <Spark values={t.spark} w={260} h={56} className="mt-3 w-full" label={`${t.term}, last ${t.spark?.length || 8} weeks`} />
          <p className="mt-1 text-right text-[11px] text-slate-500">{t.spark?.length || 8} weeks</p>
        </>
      )}
      <div className="mt-auto flex flex-wrap gap-1.5 pt-3">
        {tags.map((x) => <span key={x} className="rounded-full bg-slate-100 px-2 py-0.5 text-[12px] font-medium text-slate-700">{x}</span>)}
        {WEBPUSH_CHANNEL ? ["mobile", "web", "email"].filter((c) => (t.channels || []).includes(c)).map((c) => <span key={c} className="rounded-full border border-slate-300 px-2 py-0.5 text-[12px] font-medium text-slate-700">{CHANNEL_NAME[c]}</span>) : null}
      </div>
    </Link>
  );
}

function MentionsBlock({ q }) {
  const on = MENTIONS && MENTIONS_V3;
  const r = useGet(on ? `/web/explore/mentions${q ? `?${q}` : ""}` : "", { skip: !on });
  const groups = on && r.data ? inferredGroups(mentionsView(r.data, true, MENTIONS_R4), 6) : [];
  if (!groups.length) return null;
  return (
    <Card className="mb-5" title="Named in notifications" labelledBy="named-h" action={<InferredChip />}>
      <div data-mentions-v3 className="grid gap-4 sm:grid-cols-2">
        {groups.map((g) => (
          <div key={g.key}>
            <h3 className="text-[12px] font-bold uppercase tracking-wider text-slate-600">{g.label}</h3>
            {MENTIONS_R4 && g.care ? <p className="mt-1 text-[12px] text-amber-900" data-care>{g.care}</p> : null}
            <ul className="mt-2 flex flex-wrap gap-2">
              {g.rows.map((e) => (
                <li key={e.entity_id}>
                  <Link to={entityHref(e.entity_id)} className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-slate-200 px-3 text-sm font-semibold text-slate-800 hover:border-pink-300 hover:text-pink-800">
                    {e.label}
                    {e.status_label && e.status !== "steady" ? <span className="text-[12px] font-medium text-slate-500">{e.status_label}</span> : null}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[12px] text-slate-500">
        Names brands use most this week, by type. <Link to="/explore/mentions" className="font-semibold text-pink-800 hover:underline">Every mention</Link>
      </p>
    </Card>
  );
}

export default function Trends() {
  const industry = useIndustry();
  const [params, setParams] = useSearchParams();
  const f = {
    sector: params.get("sector") || "all",
    market: params.get("market") || "all",
    window: params.get("window") || "week",
    channel: params.get("channel") || "all",
  };
  const [seg, setSeg] = useState(params.get("seg") || "all");
  const set = (k, v) => {
    const next = new URLSearchParams(params);
    if (!v || v === "all" || (k === "window" && v === "week")) next.delete(k);
    else next.set(k, v);
    setParams(next, { replace: true });
  };
  const q = new URLSearchParams(Object.entries(f).filter(([k, v]) => v !== "all" && !(k === "window" && v === "week"))).toString();
  const tr = useGet(`/web/explore/trending?tab=trending${q ? `&${q}` : ""}`);
  const nov = useGet(`/web/explore/trending?tab=new${q ? `&${q}` : ""}`);
  const showNovel = noveltyReady(nov.data);
  // Run 7 (bug 2): the filter lists come from the last good answer, so a failed or locked view never empties the
  // selects (they snapped back while the URL kept ?market=FR). Only countries the build has are offered.
  const [lastFilters, setLastFilters] = useState(null);
  useEffect(() => {
    if (tr.data?.filters) setLastFilters(tr.data.filters);
  }, [tr.data]);
  const filters = (RUN7_WEB ? tr.data?.filters || lastFilters : tr.data?.filters) || {};
  const opts = RUN7_WEB ? filterOptions(filters, f) : null;
  const sectors = filters.sectors || [];
  const locked = RUN7_WEB && (tr.error?.status === 401 || tr.error?.status === 403);
  const segments = SEGMENTS.filter((s) => !s.novelty || showNovel);
  const items = useMemo(() => {
    const all = [...(showNovel ? nov.data.items : []), ...(tr.data?.items || [])];
    const s = segments.find((x) => x.key === seg) || segments[0];
    return all.filter(s.test);
  }, [tr.data, nov.data, showNovel, seg, segments]);
  const period = tr.data?.period;
  const ids = items.slice(0, 24).map((t) => t.term_id).filter(Boolean).join(",");
  const ser = useGet(ids ? `/web/redesign/trends/series?ids=${encodeURIComponent(ids)}` : "", { skip: !ids });
  const series = ser.data?.series || {};

  return (
    <Shell
      title="Trends"
      subtitle={`Words and phrases spreading across brand notifications${period ? ` · ${shortDate(period.start)} to ${shortDate(period.end)}` : ""}`}
      industry={industry}
      meta={{ title: "Trends", path: "/trends" }}
      actions={<Link to="/explore/trending" className={btn.secondary}>Past weeks</Link>}
    >
      <Card className="mb-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {opts ? (
            <>
              <Select label="Industry" value={f.sector} onChange={(v) => set("sector", v)} options={opts.sector} />
              <Select label="Country" value={f.market} onChange={(v) => set("market", v)} options={opts.market} />
              <Select label="Period" value={f.window} onChange={(v) => set("window", v)} options={opts.window} />
              <Select label="Channel" value={f.channel} onChange={(v) => set("channel", v)} options={WEBPUSH_CHANNEL ? opts.channel.map((o) => ({ ...o, label: CHANNEL_NAME[o.key] || o.label })) : opts.channel} />
            </>
          ) : (
            <>
              <Select label="Industry" value={f.sector} onChange={(v) => set("sector", v)} options={[{ key: "all", label: "All industries" }, ...sectors]} />
              <Select label="Country" value={f.market} onChange={(v) => set("market", v)} options={[{ key: "all", label: "All countries" }, ...(filters.markets || [])]} />
              <Select label="Period" value={f.window} onChange={(v) => set("window", v)} options={(filters.windows || [{ key: "week" }]).map((w) => ({ key: w.key, label: w.key === "week" ? "Last week" : "Last 14 days" }))} />
              <Select label="Channel" value={f.channel} onChange={(v) => set("channel", v)} options={(filters.channels || ["all"]).map((c) => ({ key: c, label: (WEBPUSH_CHANNEL ? CHANNEL_NAME : { all: "All channels", mobile: "Mobile push", web: "Web push", email: "Email" })[c] || c }))} />
            </>
          )}
        </div>
        <div className="mt-4 inline-flex flex-wrap rounded-xl border border-slate-200 bg-slate-50 p-1" role="group" aria-label="Show">
          {segments.map((s) => (
            <button key={s.key} type="button" aria-pressed={seg === s.key} onClick={() => setSeg(s.key)}
              className={`min-h-[40px] rounded-lg px-4 text-sm font-semibold ${seg === s.key ? "bg-white text-pink-800 shadow-sm" : "text-slate-700 hover:text-slate-950"}`}>
              {s.label}
            </button>
          ))}
        </div>
      </Card>

      {showNovel ? (
        <section aria-labelledby="novel" className="mb-5 rounded-2xl bg-slate-900 p-5 text-white">
          <div className="flex items-center justify-between gap-2">
            <h2 id="novel" className="text-[12px] font-bold uppercase tracking-wider text-pink-200">Never seen before</h2>
            <Label kind="Observed" />
          </div>
          <ul className="mt-3 flex gap-3 overflow-x-auto">
            {nov.data.items.slice(0, 6).map((t) => (
              <li key={t.term_id} className="min-w-[180px] rounded-xl bg-white/10 p-3">
                <Link to={`/explore/trending/${encodeURIComponent(t.term_id)}`} className="font-semibold text-white hover:underline">{t.term}</Link>
                <p className="mt-1 text-[12px] text-slate-200">First seen {shortDate(t.first_seen)}{t.sectors?.[0] ? ` · ${sectors.find((s) => s.key === t.sectors[0])?.label || t.sectors[0]}` : ""}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {locked ? (
        <Locked title="Filter Trends with a free account" text="Signed out, Trends shows this week across every industry and country. Sign in free to filter by country, period and channel." />
      ) : RUN7_WEB && tr.error ? (
        <LoadError r={tr} />
      ) : tr.loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} h={220} />)}</div>
      ) : items.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((t) => <TrendCard key={t.term_id} t={t} sectors={sectors} year={series[t.term_id]} />)}
        </div>
      ) : (
        <Card><p className="text-slate-700">{tr.data?.empty_line || "Nothing is spreading across enough brands in this view yet."}</p></Card>
      )}
      {locked ? null : <div className="mt-5"><MentionsBlock q={q} /></div>}
      <p className="mt-4 text-[12px] text-slate-500">Growth is a term{"\u2019"}s share of notifications against its usual share. Shares only, never counts.</p>
    </Shell>
  );
}
