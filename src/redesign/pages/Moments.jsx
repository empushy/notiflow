// Redesign: Moments (API gap 16), /moments and /moments/<key>. Seasonal moments (Valentine's, Easter, Halloween,
// Black Friday, Cyber Monday, Christmas, Boxing Day) from past years: how each industry shifts its sending, its offers
// and its words around the day. Source: /web/redesign/moments (+ /<key>), built from past years of pushes, each brand
// counted once, the middle of the years that pass the rules. Shares, multiples and confidence words only.
import React from "react";
import { Link, useParams } from "react-router-dom";

import { STRONGYES_WEB } from "../../flags.js";
import Shell, { useIndustry } from "../Shell.jsx";
import { Card, Eyebrow, Label, MomentCurve, PairBars, Skeleton, useGet } from "../ui.jsx";
import { daysUntil, liftText, momentRow, pct, shortDate } from "../lib.js";
import { btn } from "../../components/ui/tokens";

const SURE_TONE = { high: "text-green-800 bg-green-50 border-green-200", medium: "text-amber-900 bg-amber-50 border-amber-200", low: "text-slate-700 bg-slate-100 border-slate-200" };

function Sure({ word }) {
  if (!word) return null;
  return <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${SURE_TONE[word] || SURE_TONE.low}`}>How sure: {word}</span>;
}

// Each industry's sending on the moment against its usual day, as bars around a 1.0 centre line (diverging).
function LiftBars({ rows, current }) {
  const span = Math.max(0.5, ...rows.map((r) => Math.abs((r.lift || 1) - 1)));
  return (
    <ul className="space-y-1.5" aria-label="Sending on the moment against a usual day, by industry">
      {rows.map((r) => {
        const d = (r.lift || 1) - 1;
        const w = (Math.abs(d) / span) * 50;
        return (
          <li key={r.key} className={`grid grid-cols-[8.5rem_1fr_3.5rem] items-center gap-2 text-[13px] ${r.key === current ? "font-semibold" : ""}`} title={`${r.label}: ${liftText(r.lift)}`}>
            <span className="truncate text-slate-700">{r.label}</span>
            <span className="relative h-3 rounded bg-slate-100">
              <span className="absolute inset-y-0 left-1/2 w-px bg-slate-400" />
              <span className={`absolute inset-y-0 rounded ${d >= 0 ? "bg-pink-500" : "bg-slate-500"}`} style={d >= 0 ? { left: "50%", width: `${w}%` } : { right: "50%", width: `${w}%` }} />
            </span>
            <span className="text-right tabular-nums text-slate-900">{liftText(r.lift)}</span>
          </li>
        );
      })}
    </ul>
  );
}

function MomentCard({ m, industryKey }) {
  const row = momentRow(m, industryKey);
  const d = daysUntil(m.next_date);
  return (
    <Link to={`/moments/${m.key}?industry=${industryKey}`} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_6px_24px_rgba(15,23,42,0.06)] hover:border-pink-300">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-pink-800">{shortDate(m.next_date)}{Number.isFinite(d) && d >= 0 ? ` \u00b7 in ${d} days` : ""}</p>
        <Sure word={row?.sure} />
      </div>
      <h2 className="mt-1 text-xl font-semibold text-slate-950">{m.name}</h2>
      {row ? (
        <>
          <p className="mt-3 text-4xl font-extrabold tabular-nums tracking-tight text-slate-950">{liftText(row.lift)}</p>
          <p className="text-[13px] text-slate-600">{row.label}: {row.lift >= 1 ? "its usual day" : "against a usual day"}</p>
          {row.offers?.moment != null ? (
            <div className="mt-3"><PairBars now={row.offers.moment} before={row.offers.usual} nowLabel="Offers, the day" beforeLabel="A usual day" /></div>
          ) : null}
        </>
      ) : null}
      <p className="mt-3 text-[14px] text-slate-700">{m.summary}</p>
      <p className="mt-auto pt-3 text-[12px] text-slate-500">Years: {(m.years || []).join(", ")}</p>
    </Link>
  );
}

function List({ industry }) {
  const r = useGet("/web/redesign/moments");
  const list = r.data?.moments || [];
  if (r.loading) return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} h={260} />)}</div>;
  if (!list.length) return <Card><p className="text-slate-700">Moments are still being built. <Link to="/tools/calendar" className={btn.link}>Open the retail calendar</Link></p></Card>;
  const next = [...list].sort((a, b) => (daysUntil(a.next_date) ?? 999) - (daysUntil(b.next_date) ?? 999))[0];
  return (
    <>
      <section className="mb-5 rounded-2xl bg-slate-900 p-6 text-white" aria-labelledby="next">
        <p className="text-[12px] font-bold uppercase tracking-wider text-pink-200">Next moment</p>
        <h2 id="next" className="mt-2 text-3xl font-extrabold tracking-tight">{next.name}, {shortDate(next.next_date)}</h2>
        <p className="mt-2 max-w-2xl text-slate-200">{next.summary}</p>
        <Link to={`/moments/${next.key}?industry=${industry.key}`} className="mt-4 inline-flex min-h-[44px] items-center rounded-lg bg-white px-4 text-sm font-semibold text-slate-900 hover:bg-pink-50">See every industry {"\u2192"}</Link>
      </section>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((m) => <MomentCard key={m.key} m={m} industryKey={industry.key} />)}
      </div>
      <p className="mt-4 text-[12px] text-slate-500">{r.data?.method}</p>
    </>
  );
}

function Detail({ k, industry }) {
  const r = useGet(`/web/redesign/moments/${encodeURIComponent(k)}`);
  const m = r.data && !r.data.error ? r.data : null;
  const [pick, setPick] = React.useState("");
  if (r.loading) return <Skeleton h={320} />;
  if (!m) return <Card><p className="text-slate-700">We don{"\u2019"}t have enough past years for this moment yet. <Link to="/moments" className={btn.link}>All moments</Link></p></Card>;
  const rows = m.industries || [];
  const cur = rows.find((x) => x.key === (pick || industry.key)) || rows[0];
  const lifts = rows.filter((x) => x.sending).map((x) => ({ key: x.key, label: x.label, lift: x.sending.lift })).sort((a, b) => b.lift - a.lift);
  return (
    <>
      <div className="mb-5 flex flex-wrap gap-1.5" role="group" aria-label="Industry">
        {rows.map((x) => (
          <button key={x.key} type="button" aria-pressed={x.key === cur.key} onClick={() => setPick(x.key)}
            className={`min-h-[36px] rounded-full border px-3 text-[13px] font-semibold ${x.key === cur.key ? "border-pink-700 bg-pink-50 text-pink-800" : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"}`}>
            {x.label}
          </button>
        ))}
      </div>
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <p className="text-sm text-slate-600">Sending on the day</p>
          <p className="mt-1 text-3xl font-bold tabular-nums text-slate-950">{liftText(cur.sending?.lift)}</p>
          <p className="text-[12px] text-slate-500">{cur.sending?.range ? `Past years: ${liftText(cur.sending.range[0])} to ${liftText(cur.sending.range[1])}` : "against a usual day"}</p>
        </Card>
        <Card>
          <p className="text-sm text-slate-600">Pushes with an offer</p>
          <p className="mt-1 text-3xl font-bold tabular-nums text-slate-950">{pct(cur.offers?.moment)}</p>
          <p className="text-[12px] text-slate-500">{cur.offers ? `${pct(cur.offers.usual)} on a usual day` : "Too few brands to say"}</p>
        </Card>
        <Card>
          <p className="text-sm text-slate-600">Pushes naming {m.name}</p>
          <p className="mt-1 text-3xl font-bold tabular-nums text-slate-950">{pct(cur.naming?.share)}</p>
          <p className="text-[12px] text-slate-500">{Number.isFinite(cur.naming?.starts_days_before) ? `Brands start about ${cur.naming.starts_days_before} days before` : "of pushes in its window"}</p>
        </Card>
        <Card>
          <p className="text-sm text-slate-600">How sure we are</p>
          <p className="mt-1 text-3xl font-bold capitalize text-slate-950">{cur.sure}</p>
          <p className="text-[12px] text-slate-500">Years: {(cur.years || []).join(", ")}</p>
        </Card>
      </div>
      <div className="mb-4 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Card title={`${cur.label}: sending around ${m.name}`} action={<Label kind="Observed" />}>
          <MomentCurve points={cur.sending?.curve} label={`${cur.label}: sending each day around ${m.name}, against a usual day`} />
        </Card>
        <Card title="Every industry on the day" action={<Label kind="Observed" />}>
          <LiftBars rows={lifts} current={cur.key} />
          <p className="mt-3 text-[12px] text-slate-500">Centre line: a usual day. Never a count, only each industry against its own usual day.</p>
        </Card>
      </div>
      {cur.words?.length ? (
        <Card className="mb-4" title={`Words ${cur.label.toLowerCase()} leans on`} action={<Label kind="Observed" />}>
          <ul className="flex flex-wrap gap-2">
            {cur.words.map((w) => (
              <li key={w.word} className="rounded-full border border-pink-200 bg-pink-50 px-3 py-1 text-sm text-pink-900">
                <b className="font-semibold">{w.word}</b> <span className="tabular-nums text-pink-800">{w.lift.toFixed(1)}{"\u00d7"}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[12px] text-slate-500">How much more often each word appears around {m.name} than on usual days, across past years.</p>
        </Card>
      ) : null}
      <p className="text-[12px] text-slate-500">{m.method}</p>
    </>
  );
}

export default function Moments() {
  const { key } = useParams();
  const industry = useIndustry();
  // Mom-test (run 7): "Moments" read as jargon; STRONGYES_WEB calls them the year's key dates.
  const all = STRONGYES_WEB ? "Key dates" : "Moments";
  const title = key ? key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : all;
  return (
    <Shell
      title={key ? title.replace("Valentines", "Valentine\u2019s Day") : all}
      subtitle={key ? "How each industry shifts sending, offers and words around the day, from past years" : STRONGYES_WEB ? "The year\u2019s key dates (Black Friday, Christmas, Valentine\u2019s Day...) from past years: how much brands send, their offers and their words, by industry" : "Seasonal moments from past years: sending, offers and words, by industry"}
      industry={industry}
      meta={{ title: key ? `${title} notifications` : STRONGYES_WEB ? "Key dates" : "Seasonal moments", path: key ? `/moments/${key}` : "/moments" }}
      actions={key ? <Link to="/moments" className={btn.secondary}>{STRONGYES_WEB ? "All key dates" : "All moments"}</Link> : <Link to="/tools/calendar" className={btn.secondary}>Retail calendar</Link>}
    >
      <div className="mb-4 flex items-center gap-2"><Eyebrow>Past years</Eyebrow><Label kind="Observed" /></div>
      {key ? <Detail k={key} industry={industry} /> : <List industry={industry} />}
    </Shell>
  );
}
