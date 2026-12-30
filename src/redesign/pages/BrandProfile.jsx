// Redesign screen 2b: Brand profile (artboard DashBrand), one template for any brand at /brands/<slug>.
// Live sources only:
// - Header: /web/coverage/brand?slug= (name, industry, channels, tracked since, how sure we are) + /web/explore/brands?key=
//   (icon). Switch brand: the server typeahead. "Others in <industry>": /web/cohort/similar (similar brands we track).
// - Signed in: /web/explore/brand (the brand's figures next to its industry's average brand) -> 4 stat cards, "What
//   stands out" (Observed, built from those figures), tone vs peers as ratios (1.0× = same as peers); /web/explore/pace
//   -> 8 weeks against its usual week. Followed brands: /web/notifications/starred -> recent notifications.
// - Industry timing: /web/explore/when?sector= heatmap + its 24-hour curve, with the brand's busiest hour marked.
// Not shown until the API serves them (API gaps): the brand's own hour × weekday grid, a 52-week offers calendar and an
// AI summary.
import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth0 } from "@auth0/auth0-react";

import Shell, { useIndustry } from "../Shell.jsx";
import { BrandMark, Card, Chip, Heatmap, HighlightBars, Label, Locked, PushCard, Skeleton, useGet, useTags } from "../ui.jsx";
import { hourBand, hourCurve, hourText, mainTone, pct, shortDate, signed, statusWord, sureWord } from "../lib.js";
import { fetchBrandPushes } from "../../utils/starred";
import { useStarred } from "../../components/watch/useStarred";
import StarButton from "../../components/watch/StarButton";
import { btn } from "../../components/ui/tokens";

const TABS = ["Overview", "Timing", "Offers", "Tone & triggers", "Notifications"];

function Switcher() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const nav = useNavigate();
  const hits = useGet(q.trim().length >= 2 ? `/web/explore/brands?q=${encodeURIComponent(q.trim())}` : "", { auth: true, skip: q.trim().length < 2 });
  return (
    <div className="relative">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 hover:border-slate-400">
        Switch brand {"\u25be"}
      </button>
      {open ? (
        <div className="absolute left-0 z-20 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
          <label className="block">
            <span className="sr-only">Find a brand</span>
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a brand" className="w-full rounded-lg border-slate-300 text-sm focus:border-pink-700 focus:ring-pink-700" />
          </label>
          <ul className="mt-2 max-h-64 overflow-auto">
            {(hits.data?.brands || []).map((b) => (
              <li key={b.key}>
                <button type="button" onClick={() => { setOpen(false); setQ(""); nav(`/brands/${b.key}`); }} className="flex min-h-[40px] w-full items-center gap-2 rounded-lg px-2 text-left text-sm hover:bg-slate-50">
                  <BrandMark src={b.icon} name={b.name} size={22} /> {b.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function Stat({ label, value, note }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_6px_24px_rgba(15,23,42,0.06)]">
      <p className="text-sm text-slate-600">{label}</p>
      <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight text-slate-950">{value}</p>
      {note ? <p className="mt-1 text-[13px] text-slate-600">{note}</p> : null}
    </div>
  );
}

const vsPeers = (b, m) => {
  if (b == null || m == null) return "";
  const d = Math.round((b - m) * 100);
  return d === 0 ? "same as its industry" : `${Math.abs(d)} pts ${d > 0 ? "above" : "below"} its industry`;
};

// Tone vs peers: each family's share for the brand over its industry's average brand, as a ratio around 1.0×.
function ToneVsPeers({ F, M, families }) {
  const keys = Object.keys(F.tone || {}).filter((k) => Number.isFinite(F.tone[k]) && Number.isFinite(M.tone?.[k]) && M.tone[k] > 0);
  if (!keys.length) return <p className="text-sm text-slate-600">Tone figures for this brand are still building.</p>;
  const rows = keys.map((k) => ({ k, label: (families.find((f) => f.key === k) || {}).label || k, x: F.tone[k] / M.tone[k] })).sort((a, b) => b.x - a.x);
  const max = Math.max(2, ...rows.map((r) => r.x));
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => {
        const right = r.x >= 1;
        const w = Math.min(50, (Math.abs(Math.log2(r.x)) / Math.log2(max)) * 50);
        return (
          <li key={r.k} className="grid grid-cols-[8rem_1fr_3.5rem] items-center gap-3 text-sm">
            <span className="truncate text-slate-700">{r.label}</span>
            <span className="relative h-4 rounded bg-slate-100" aria-hidden="true">
              <span className="absolute inset-y-0 left-1/2 w-px bg-slate-400" />
              <span className={`absolute inset-y-0 rounded ${right ? "bg-pink-500" : "bg-slate-400"}`} style={right ? { left: "50%", width: `${w}%` } : { right: "50%", width: `${w}%` }} />
            </span>
            <span className="text-right font-semibold tabular-nums text-slate-900">{r.x.toFixed(1)}{"\u00d7"}</span>
          </li>
        );
      })}
    </ul>
  );
}

function Curve({ heat, peak }) {
  const c = hourCurve(heat);
  const mx = Math.max(...c, 0.0001);
  const W = 480, H = 90;
  const pts = c.map((v, h) => `${((h / 23) * W).toFixed(1)},${(H - 4 - (v / mx) * (H - 12)).toFixed(1)}`).join(" ");
  return (
    <figure aria-label="Share of pushes by hour of day">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-24 w-full" preserveAspectRatio="none" aria-hidden="true">
        <polyline points={pts} fill="none" stroke="#64748B" strokeWidth="2" strokeDasharray="5 4" />
        {Number.isFinite(peak) ? <line x1={(peak / 23) * W} x2={(peak / 23) * W} y1="0" y2={H} stroke="#D10B57" strokeWidth="2.5" /> : null}
      </svg>
      <figcaption className="mt-1 flex flex-wrap gap-x-4 text-[12px] text-slate-600">
        <span><span className="mr-1 inline-block w-4 border-t-2 border-dashed border-slate-500 align-middle" />Industry average</span>
        {Number.isFinite(peak) ? <span><span className="mr-1 inline-block h-3 w-0.5 bg-pink-700 align-middle" />This brand{"\u2019"}s busiest hour</span> : null}
      </figcaption>
    </figure>
  );
}

function Recent({ name, followed }) {
  const { getAccessTokenSilently } = useAuth0();
  const [rows, setRows] = useState(null);
  useEffect(() => {
    let live = true;
    if (!followed) return undefined;
    fetchBrandPushes(() => getAccessTokenSilently(), name, 4).then((r) => live && setRows(r), () => live && setRows([]));
    return () => {
      live = false;
    };
  }, [name, followed, getAccessTokenSilently]);
  const tags = useTags(rows || [], 4);
  if (!followed) return <p className="text-sm text-slate-700">Follow this brand (the star above) to see its latest notifications word for word here.</p>;
  if (!rows) return <Skeleton h={160} />;
  if (!rows.length) return <p className="text-sm text-slate-600">No notifications from this brand in the last few days.</p>;
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{rows.map((n) => <PushCard key={n.id} n={{ ...n, brand: n.brand || name }} tags={tags[n.id]} />)}</div>;
}

function SignedInPanels({ slug, name, families, when, industryLabel }) {
  const fig = useGet(`/web/explore/brand?brand=${encodeURIComponent(slug)}`, { auth: true });
  const pace = useGet(`/web/explore/pace?brand=${encodeURIComponent(name)}`, { auth: true });
  const starred = useStarred();
  const followed = (starred.brands || []).some((b) => b.toLowerCase() === name.toLowerCase());
  if (fig.loading) return <Skeleton h={300} />;
  const F = fig.data?.figures || {};
  const M = fig.data?.market?.figures || {};
  const peers = fig.data?.market?.label ? `the average ${fig.data.market.label.toLowerCase()} brand` : "its industry";
  const weeks = (pace.data?.weeks || []).slice(-8).filter((w) => Number.isFinite(w.pct));
  const change = Number.isFinite(pace.data?.pace?.pct) ? pace.data.pace.pct : null;
  const live = when.data?.live;
  const stand = [];
  if (!F.withheld) {
    if (F.offer != null && M.offer != null) stand.push(`Names a price, % off or code in ${pct(F.offer)} of its pushes, against ${pct(M.offer)} for ${peers}.`);
    if (Number.isFinite(F.peak_hour)) stand.push(`Busiest hour ${hourBand(F.peak_hour)}${live?.busiest ? `; its industry peaks at ${hourText(live.busiest.hour)}` : ""}.`);
    const t = mainTone(F.tone, families);
    if (t) stand.push(`Leading tone: ${t.toLowerCase()}.`);
  }
  return (
    <>
      <Card className="mb-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">What stands out · last 8 weeks</h2>
          <Label kind="Observed" />
        </div>
        {stand.length ? (
          <ul className="list-disc space-y-1 pl-5 text-[15px] text-slate-800">{stand.map((s) => <li key={s}>{s}</li>)}</ul>
        ) : (
          <p className="text-sm text-slate-600">This brand sent too little in the last 8 weeks for its own figures; its industry{"\u2019"}s are below.</p>
        )}
      </Card>
      <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Sending vs usual" value={change == null ? "\u2013" : signed(change)} note={<Chip status={statusWord(change, { isNew: pace.data?.status === "new" })} />} />
        <Stat label="Pushes with an offer" value={F.withheld ? "\u2013" : pct(F.offer)} note={F.withheld ? "" : vsPeers(F.offer, M.offer)} />
        <Stat label="Pushes with an emoji" value={F.withheld ? "\u2013" : pct(F.emoji)} note={F.withheld ? "" : vsPeers(F.emoji, M.emoji)} />
        <Stat label="Sent overnight" value={F.withheld ? "\u2013" : pct(F.quiet_share)} note={F.withheld ? "" : vsPeers(F.quiet_share, M.quiet_share)} />
      </div>
      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <Card title="8 weeks against its usual week" action={<Label kind="Observed" />}>
          {weeks.length ? (
            <HighlightBars label={`${name}: each week against its usual week`} rows={weeks.map((w) => ({ label: w.week, short: shortDate(w.week).split(" ")[0], value: Math.max(0, 100 + w.pct), text: signed(w.pct) }))} />
          ) : <p className="text-sm text-slate-600">Weekly figures start after three full weeks of history.</p>}
        </Card>
        <Card title={`Tone vs ${industryLabel.toLowerCase() || "industry"} peers`} action={<Label kind="Inferred" />}>
          {F.withheld ? <p className="text-sm text-slate-600">Tone figures for this brand are still building.</p> : <ToneVsPeers F={F} M={M} families={families} />}
          <p className="mt-3 text-[12px] text-slate-500">1.0{"\u00d7"} = the same share as its industry{"\u2019"}s average brand. Read by NotiFlow{"\u2019"}s tone model.</p>
        </Card>
      </div>
      <Card title="Recent notifications" action={<StarButton brand={name} />}>
        <Recent name={name} followed={followed} />
      </Card>
    </>
  );
}

export default function BrandProfile() {
  const { slug = "" } = useParams();
  const industry = useIndustry();
  const { isAuthenticated, isLoading } = useAuth0();
  const cov = useGet(`/web/coverage/brand?slug=${encodeURIComponent(slug)}`);
  const icon = useGet(`/web/explore/brands?key=${encodeURIComponent(slug)}`);
  const sim = useGet(`/web/cohort/similar?q=${encodeURIComponent(slug)}`);
  const meta = useGet("/web/explore/meta");
  const b = cov.data?.brand;
  const mk = b?.market?.key || "";
  const when = useGet(mk ? `/web/explore/when?sector=${mk}` : "", { skip: !mk });
  const name = b?.name || slug;
  const indLabel = b?.market?.label || "";
  const sure = sureWord(b?.history);
  const chans = (b?.channels || []).map((c) => (c.channel === "mobile_push" ? "Mobile" : c.channel === "web_push" ? "Web" : c.label)).join(" · ");
  const ico = icon.data?.brands?.[0]?.icon;
  const live = when.data?.live;

  if (cov.loading) return <Shell title="Brand" industry={industry}><Skeleton h={400} /></Shell>;
  if (cov.error)
    return (
      <Shell title="Brand" industry={industry} meta={{ title: "Brand", noindex: true }}>
        <Card><p className="text-slate-800">This brand couldn{"\u2019"}t be loaded just now. Please try again in a few minutes.</p></Card>
      </Shell>
    );
  if (!cov.data?.found || !b)
    return (
      <Shell title="Brand not tracked yet" subtitle={`We don\u2019t track \u201c${slug}\u201d yet.`} industry={industry} meta={{ title: "Brand", noindex: true }}>
        <Card>
          <p className="text-slate-800">We{"\u2019"}ll show similar brands we do track.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {(sim.data?.members || []).slice(0, 8).map((m) => (
              <Link key={m.key} to={`/brands/${m.key}`} className="inline-flex min-h-[40px] items-center rounded-full border border-slate-200 px-3 text-sm font-semibold hover:border-pink-700">{m.name}</Link>
            ))}
          </div>
          <Link to={`/coverage?q=${encodeURIComponent(slug)}`} className={`${btn.cta} mt-3`}>Request this brand {"\u2192"}</Link>
        </Card>
      </Shell>
    );

  return (
    <Shell
      title={name}
      industry={industry}
      meta={{ title: `${name} notifications`, path: `/brands/${slug}` }}
      subtitle={[indLabel, chans, b.since_label ? `Tracked since ${b.since_label}` : "", sure ? `How sure we are: ${sure}` : ""].filter(Boolean).join(" \u00b7 ")}
      filters={<Switcher />}
      actions={
        <>
          <Link to={`/explore/compare?brands=${encodeURIComponent(slug)}`} className={btn.secondary}>+ Compare</Link>
          <Link to={`/watch/${slug}`} className={btn.primary}>Watch {name}</Link>
        </>
      }
    >
      <nav className="-mt-3 mb-4 text-sm text-slate-600" aria-label="Breadcrumb">
        <Link to="/brands" className={btn.link}>Brands</Link> <span aria-hidden="true">/</span> {indLabel} <span aria-hidden="true">/</span> <span className="text-slate-900">{name}</span>
      </nav>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <BrandMark src={ico} name={name} size={44} />
        {(sim.data?.members || []).length ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-slate-600">Others in {indLabel.toLowerCase() || "this industry"}:</span>
            {sim.data.members.slice(0, 5).map((m) => (
              <Link key={m.key} to={`/brands/${m.key}`} className="inline-flex min-h-[36px] items-center rounded-full border border-slate-200 bg-white px-3 font-semibold text-slate-800 hover:border-pink-700">{m.name}</Link>
            ))}
          </div>
        ) : null}
      </div>
      <div className="mb-5 flex gap-1 overflow-x-auto border-b border-slate-200" role="tablist" aria-label="Brand views">
        {TABS.map((t, i) => (
          <span key={t} role="tab" aria-selected={i === 0} className={`inline-flex min-h-[44px] items-center whitespace-nowrap border-b-[3px] px-3 text-sm font-semibold ${i === 0 ? "border-pink-700 text-pink-800" : "border-transparent text-slate-500"}`}>{t}</span>
        ))}
      </div>

      {isLoading ? <Skeleton h={300} /> : isAuthenticated ? (
        <SignedInPanels slug={slug} name={name} families={meta.data?.families || []} when={when} industryLabel={indLabel} />
      ) : (
        <div className="mb-4">
          <Locked title={`${name} against its industry`} text={`Sign in free to see ${name}\u2019s week against its usual, offer and emoji share next to its industry, and its tone against peers.`} />
        </div>
      )}

      <Card className="mt-4" title={`When ${indLabel.toLowerCase() || "its industry"} sends`} action={<Label kind="Observed" />}>
        {when.loading ? <Skeleton h={170} /> : live?.heat ? (
          <div className="grid gap-6 lg:grid-cols-2">
            <Heatmap heat={live.heat} label={`${indLabel}: share of pushes by hour and weekday`} />
            <div>
              <Curve heat={live.heat} />
              {live.busiest ? <p className="mt-2 text-sm text-slate-700">Industry busiest: <b>{hourBand(live.busiest.hour)}</b></p> : null}
            </div>
          </div>
        ) : <p className="text-sm text-slate-600">Timing for this industry is still building.</p>}
      </Card>
    </Shell>
  );
}
